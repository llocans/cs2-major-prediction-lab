import { existsSync, globSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import {
  AnnouncedEvent,
  Benchmarks,
  BookmakerOdds,
  EventConfig,
  EventResults,
  EventTeams,
  LOGO_DIR,
  Ratings,
  schemaForPath,
  TeamRegistry,
  teamLogoPaths,
} from '../../data/schemas/index.ts'
import { matchIdPrefix } from '../../engine/match-id.ts'
import { DataError, readJson, repoPath, repoRoot, toRepoRelative } from './files.ts'
import { loadEventRatingSets } from './model-versions.ts'
import { loadRatingSetOwners, ownerProblem } from './rating-set-owners.ts'
import { ratingSetPaths } from './ratings-store.ts'
import { statsFolderProblems } from './stats-window.ts'

/** Validates every data file and cross-file references. Returns the problems found (empty = valid). */
export function validateAllData(): { checked: number; problems: string[] } {
  const problems: string[] = []
  let checked = 0

  for (const relativePath of globSync('data/**/*.json', { cwd: repoRoot })) {
    const schema = schemaForPath(relativePath)
    if (!schema) {
      problems.push(`${relativePath}: no schema registered in data/schemas/index.ts`)
      continue
    }
    try {
      readJson(repoPath(relativePath), schema)
      checked++
    } catch (error) {
      if (!(error instanceof DataError)) throw error
      problems.push(error.message)
    }
  }

  try {
    const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
    const known = new Set(registry.teams.map((team) => team.id))
    problems.push(...checkLogoFiles(registry))
    for (const teamsFile of globSync('data/events/*/teams.json', { cwd: repoRoot })) {
      for (const participant of readJson(repoPath(teamsFile), EventTeams).participants) {
        if (!known.has(participant.teamId)) {
          problems.push(`${teamsFile}: unknown teamId "${participant.teamId}"`)
        }
      }
    }
  } catch (error) {
    if (!(error instanceof DataError)) throw error
    problems.push(error.message)
  }

  for (const configFile of globSync('data/events/*/config.json', { cwd: repoRoot })) {
    try {
      problems.push(...checkMarketRules(configFile))
      problems.push(...checkRatingSets(configFile))
    } catch (error) {
      if (!(error instanceof DataError)) throw error
      problems.push(error.message)
    }
  }

  try {
    problems.push(...checkEventFolders())
    problems.push(...checkMatchIds())
    problems.push(...statsFolderProblems())
  } catch (error) {
    if (!(error instanceof DataError)) throw error
    problems.push(error.message)
  }

  return { checked, problems }
}

/**
 * Each event folder holds a full config or an announced event, never both, named by its id; a
 * banner named in `look.banner` exists in site/public/art/; an announced team's id is in the
 * registry.
 */
export function checkEventFolders(root: string = repoRoot): string[] {
  const problems: string[] = []
  const configs = globSync('data/events/*/config.json', { cwd: root })
  const announcedFiles = globSync('data/events/*/announced.json', { cwd: root })
  const known = new Set(
    readJson(join(root, 'data/teams/registry.json'), TeamRegistry).teams.map((team) => team.id),
  )
  const checkLook = (file: string, id: string, banner: string | undefined) => {
    if (id !== basename(dirname(file))) {
      problems.push(`${file}: id "${id}" does not match its folder`)
    }
    if (banner && !existsSync(join(root, 'site/public/art', banner))) {
      problems.push(`${file}: banner site/public/art/${banner} is missing`)
    }
  }
  for (const folder of globSync('data/events/*/', { cwd: root })) {
    const dir = folder.replace(/\/$/, '')
    if (
      !existsSync(join(root, dir, 'config.json')) &&
      !existsSync(join(root, dir, 'announced.json'))
    ) {
      problems.push(`${dir}: neither config.json nor announced.json`)
    }
  }
  for (const file of configs) {
    const config = readJson(join(root, file), EventConfig)
    checkLook(file, config.id, config.look.banner)
  }
  for (const file of announcedFiles) {
    const event = readJson(join(root, file), AnnouncedEvent)
    checkLook(file, event.id, event.look.banner)
    if (existsSync(join(root, dirname(file), 'config.json'))) {
      problems.push(
        `${file}: the folder also has config.json; delete announced.json once the full config exists`,
      )
    }
    for (const team of event.teams) {
      if (team.teamId && !known.has(team.teamId)) {
        problems.push(
          `${file}: unknown teamId "${team.teamId}" (leave it out for a team not rated yet)`,
        )
      }
    }
  }
  return problems
}

/**
 * No two events share a match ID prefix (a config copied from PGL Singapore must drop its ""),
 * every result carries its event's, and no ID is used twice, in any event.
 */
function checkMatchIds(): string[] {
  const problems: string[] = []
  const prefixes = new Map<string, string>()
  for (const file of globSync('data/events/*/config.json', { cwd: repoRoot }).sort()) {
    const prefix = matchIdPrefix(readJson(repoPath(file), EventConfig))
    const other = prefixes.get(prefix)
    if (other) {
      problems.push(
        `${file}: match ID prefix "${prefix}" is also ${other}'s (leave matchIdPrefix out)`,
      )
    }
    prefixes.set(prefix, file)
  }
  const seen = new Map<string, string>()
  for (const file of globSync('data/events/*/results.json', { cwd: repoRoot }).sort()) {
    const configFile = repoPath(dirname(file), 'config.json')
    const prefix = matchIdPrefix(readJson(configFile, EventConfig))
    for (const { id } of readJson(repoPath(file), EventResults).matches) {
      if (!id.startsWith(prefix)) problems.push(`${file}: ${id} does not start with "${prefix}"`)
      const other = seen.get(id)
      if (other) problems.push(`${file}: ${id} is already a result in ${other}`)
      seen.set(id, file)
    }
  }
  return problems
}

/**
 * Every rating set the event's model versions use belongs to it and has its ratings, and a named set
 * has applied only results that exist (scripts/lib/ratings-store.ts). Model config errors are
 * reported, not thrown.
 */
function checkRatingSets(configFile: string): string[] {
  const config = readJson(repoPath(configFile), EventConfig)
  const results = readJson(repoPath(dirname(configFile), 'results.json'), EventResults).matches
  const ids = new Set(results.map((m) => m.id))
  const problems: string[] = []
  let sets: Map<string, unknown>
  try {
    sets = loadEventRatingSets(config)
  } catch (error) {
    return [`${configFile}: ${String(error)}`]
  }
  const owners = loadRatingSetOwners()
  for (const set of sets.keys()) {
    const problem = ownerProblem(owners, set, config.id)
    if (problem) {
      problems.push(`${configFile}: ${problem}`)
      continue
    }
    const paths = ratingSetPaths(set)
    if (!existsSync(paths.current)) {
      problems.push(`${configFile}: rating set ${set} has no ${toRepoRelative(paths.current)}`)
      continue
    }
    if (paths.prior && !existsSync(paths.prior)) {
      problems.push(`${configFile}: rating set ${set} has no ${toRepoRelative(paths.prior)}`)
    }
    const unknown = (readJson(paths.current, Ratings).applied ?? []).filter((id) => !ids.has(id))
    if (unknown.length > 0) {
      problems.push(`rating set ${set}: applied results not in results.json: ${unknown.join(', ')}`)
    }
  }
  return problems
}

/**
 * Every stage with logged market odds has its own `marketRule`, so its value-pick record never
 * falls back to a rule that could change later (engine/market-picks.ts).
 */
function checkMarketRules(configFile: string): string[] {
  const config = readJson(repoPath(configFile), EventConfig)
  const dir = dirname(configFile)
  const stagesWithOdds = new Set<string>()
  const oddsFile = repoPath(dir, 'bookmaker-odds.json')
  if (existsSync(oddsFile)) {
    for (const e of readJson(oddsFile, BookmakerOdds).entries) stagesWithOdds.add(e.stageId)
  }
  const benchmarksFile = repoPath(dir, 'benchmarks.json')
  if (existsSync(benchmarksFile)) {
    for (const e of readJson(benchmarksFile, Benchmarks).entries) stagesWithOdds.add(e.stageId)
  }
  return config.stages
    .filter((stage) => stagesWithOdds.has(stage.id) && !stage.marketRule)
    .map((stage) => `${configFile}: ${stage.id} has market odds but no marketRule`)
}

/**
 * Each logo in the registry and in events' teams.json has its files in site/public/, and every file
 * there belongs to one of them.
 */
function checkLogoFiles(registry: TeamRegistry): string[] {
  const problems: string[] = []
  const expected = new Set<string>()
  const expect = (where: string, teamId: string, paths: Record<string, string> | undefined) => {
    for (const path of Object.values(paths ?? {})) {
      expected.add(path)
      if (!existsSync(repoPath('site/public', path))) {
        problems.push(`${where}: ${teamId} logo file site/public/${path} is missing`)
      }
    }
  }
  for (const team of registry.teams) {
    expect('data/teams/registry.json', team.id, teamLogoPaths(team.id, team.logo))
  }
  for (const teamsFile of globSync('data/events/*/teams.json', { cwd: repoRoot })) {
    const teams = readJson(repoPath(teamsFile), EventTeams)
    for (const p of teams.participants) {
      expect(teamsFile, p.teamId, teamLogoPaths(p.teamId, p.logo, teams.eventId))
    }
  }
  for (const path of globSync(`${LOGO_DIR}/**/*.png`, { cwd: repoPath('site/public') })) {
    if (!expected.has(path)) {
      problems.push(`site/public/${path}: no team or event uses this logo`)
    }
  }
  return problems
}
