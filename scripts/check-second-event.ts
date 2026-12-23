/**
 * End-to-end check that setting up and running a second event leaves a finished event alone, on
 * made-up data in a throwaway copy of the repo (lib/temp-copy.ts): a made-up event whose stage ids,
 * teams and round 1 pairs repeat the finished one's.
 * 1. Building its ratings with the finished event's model versions must not touch that event's files.
 * 2. Its results must not be taken for the finished event's results (match ids).
 * 3. Team stats from another data window live in their own folder: both events keep working, and a
 *    file in the wrong folder is refused loudly.
 * Usage: node scripts/check-second-event.ts   (exit code 1 if any check fails)
 */
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, globSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import {
  EventConfig,
  EventResults,
  EventTeams,
  ModelParams,
  Ratings,
  TeamMatchHistory,
  type TeamRating,
  TeamRegistry,
  TeamVetoStats,
} from '../data/schemas/index.ts'
import { catchUpRatings } from '../engine/ratings/catch-up.ts'
import { loadPlayoffContext, loadStageContext } from './lib/event-context.ts'
import { readJson, repoPath, writeJson } from './lib/files.ts'
import { readStagePage } from './lib/liquipedia-results.ts'
import { logResults } from './lib/log-results.ts'
import { loadParams } from './lib/model-versions.ts'
import { applySwissPage, convertOptions } from './lib/poll-stage.ts'
import { type StatsKind, statsFolder } from './lib/stats-window.ts'
import { enterTempCopy } from './lib/temp-copy.ts'
import { validateAllData } from './lib/validate-data.ts'

enterTempCopy(import.meta.filename, [], 'cs2-second-event-')

const FINISHED = 'pgl-major-singapore-2026'
const SECOND = 'made-up-event-2027'
/** The finished event's own version, whatever params.json has moved on to. */
const FINISHED_VERSION = '0.4.0'
const OWN = '99.0.0'

let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${what}`)
  if (!ok) failures++
}
/** The error an action throws, or undefined. */
const errorOf = (action: () => unknown): string | undefined => {
  try {
    action()
    return undefined
  } catch (error) {
    return String(error)
  }
}
const build = (...args: string[]) =>
  spawnSync(process.execPath, [repoPath('scripts/build-ratings.ts'), SECOND, ...args], {
    encoding: 'utf8',
  })

const finishedDir = repoPath('data/events', FINISHED)
const secondDir = repoPath('data/events', SECOND)
const finishedConfig = readJson(`${finishedDir}/config.json`, EventConfig)
const finishedResults = readJson(`${finishedDir}/results.json`, EventResults).matches
const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)

// Every rating and event file of the finished event as committed; read again after each step.
// (data/ratings/owners.json is shared: the second event adds its own set there.)
const files = (pattern: string) =>
  new Map(
    globSync(pattern, { cwd: repoPath() })
      .sort()
      .map((file) => [file, readFileSync(repoPath(file), 'utf8')]),
  )
const before = new Map([
  ...files('data/ratings/{current,history/*,sets/**/*}.json'),
  ...files(`data/events/${FINISHED}/**/*.json`),
  ...files('data/teams/form/*.json'),
])
/** Files of the finished event that changed; puts them back, so each step starts clean. */
function damaged(): string[] {
  const changed: string[] = []
  for (const [file, text] of before) {
    if (readFileSync(repoPath(file), 'utf8') === text) continue
    changed.push(file)
    writeFileSync(repoPath(file), text)
  }
  return changed
}

/** The second event's config, every stage on `version`. */
function writeSecond(version: string): EventConfig {
  const { stageTagPrefix: _tag, marketOdds: _odds, pickem: _pickem, ...rest } = finishedConfig
  const [stage1] = finishedConfig.stages
  const playoffs = finishedConfig.stages.find((s) => s.type === 'single-elimination')
  if (stage1?.type !== 'swiss' || !playoffs) throw new Error('unexpected finished event')
  const shared = { model: { version }, liquipediaPage: 'made-up page' }
  const config: EventConfig = {
    ...rest,
    id: SECOND,
    name: 'Made-up event',
    stages: [
      {
        ...stage1,
        ...shared,
        start: '2027-01-17',
        end: '2027-01-21',
        format: { default: 'bo3', decider: 'bo3' },
        rounds: stage1.rounds.map((r) => ({ ...r, date: '2027-01-17' })),
        advanceTo: playoffs.id,
      },
      { ...playoffs, ...shared, start: '2027-01-22', end: '2027-01-24' },
    ],
  }
  // Not part of a new event's config: only the finished event keeps its old, unprefixed ids.
  delete (config as Partial<Record<string, unknown>>).matchIdPrefix
  writeJson(`${secondDir}/config.json`, EventConfig, config)
  return config
}

const teams = readJson(`${finishedDir}/teams.json`, EventTeams)
const stage1Id = finishedConfig.stages[0]?.id ?? ''
writeJson(`${secondDir}/teams.json`, EventTeams, {
  ...teams,
  eventId: SECOND,
  participants: teams.participants
    .filter((p) => p.entryStage === stage1Id)
    .map(({ advancedSeeds: _seeds, logo: _logo, ...p }) => p),
})
const noResults = { schemaVersion: 1 as const, eventId: SECOND, matches: [] }
writeJson(`${secondDir}/results.json`, EventResults, noResults)
cpSync(repoPath('data/teams/form'), `${secondDir}/form`, { recursive: true })

// 1. Ratings: the finished event's model versions belong to it, whatever the options.
const played = loadParams(FINISHED_VERSION)
writeSecond(played.version)
for (const [label, ...options] of [
  [`version ${played.version}`],
  [`version ${played.version}, --force`, '--force'],
  ['version 0.2.0 (default set), --model', '--model', '0.2.0'],
] as const) {
  const run = build(...options)
  const changed = damaged()
  check(
    changed.length === 0,
    `building the second event on ${label} leaves the finished event's ratings alone${changed.length > 0 ? ` (rewrote ${changed.join(', ')})` : ''}`,
  )
  check(run.status !== 0, `... and is refused${run.status === 0 ? ' (it ran)' : ''}`)
}

// 2. Results: round 1 pairs the same teams in the same stage id and round as the finished event.
const playedR1 = finishedResults.filter((m) => m.stageId === stage1Id && m.round === 1)
const liquipedia = (id: string) => registry.teams.find((t) => t.id === id)?.liquipedia ?? id
const map = (slot: number) =>
  `|map${slot}={{Map|map=${finishedConfig.mapPool[slot]?.name}|finished=true|t1t=6|t1ct=7|t2t=3|t2ct=2}}`
const pageOf = (matches: readonly { teamA: string; teamB: string }[]) =>
  `{{Matchlist|id=r1|matchsection=Round 1\n${matches
    .map(
      (m, i) =>
        `|M${i + 1}={{Match|opponent1={{TeamOpponent|${liquipedia(m.teamA)}}}|opponent2={{TeamOpponent|${liquipedia(m.teamB)}}}|finished=true\n${map(1)}\n${map(2)}\n|map3={{Map|map=|finished=}}\n}}`,
    )
    .join('\n')}\n}}`
const pageText = pageOf(playedR1)
const source = { name: 'made-up stage page', retrievedAt: '2027-01-17' }
const secondResults = (config: EventConfig) =>
  readStagePage(pageText, convertOptions(config, registry, stage1Id, source)).results
const incoming = secondResults(writeSecond(played.version))
const finishedIds = new Set(finishedResults.map((m) => m.id))
check(incoming.length === 8, 'the second event has 8 made-up round 1 results')
const clashes = incoming.filter((m) => finishedIds.has(m.id))
check(
  clashes.length === 0,
  `no result id repeats one of the finished event's${clashes[0] ? ` (${clashes.length} of 8 do, e.g. ${clashes[0].id})` : ''}`,
)
const carried = readJson(repoPath('data/ratings/sets/0.4/current.json'), Ratings)
const after = catchUpRatings(carried, incoming, played, [], '2027-01-17T12:00:00.000Z')
const applied = (after.applied?.length ?? 0) - (carried.applied?.length ?? 0)
check(applied === 8, `ratings that carry over apply all 8 new results (applied ${applied})`)

const refused = errorOf(() => logResults(SECOND, stage1Id, incoming, 'check'))
const logged = readJson(`${secondDir}/results.json`, EventResults).matches.length
const changedByLog = damaged()
check(
  refused !== undefined && logged === 0 && changedByLog.length === 0,
  `logging on the finished event's ratings is refused before anything is written${refused === undefined ? ` (it ran, rewrote ${changedByLog.join(', ') || 'nothing'})` : ''}`,
)
writeJson(`${secondDir}/results.json`, EventResults, noResults)
check(validateAllData().problems.length > 0, 'validation reports the shared rating set')

// The right way: a model version with its own rating set.
writeJson(repoPath('data/model/archive', `${OWN}.json`), ModelParams, {
  ...played,
  version: OWN,
  ratingSet: 'made-up',
  ratingStart: { carryFrom: '0.4' },
})
const ownConfig = writeSecond(OWN)
const ownBuild = build()
check(ownBuild.status === 0, `a rating set of its own is built ${ownBuild.stderr.slice(0, 300)}`)
const ownError = errorOf(() => {
  const outcome = logResults(SECOND, stage1Id, secondResults(ownConfig), 'check')
  check(outcome.logged.length === 8, 'its 8 results are logged')
})
const priorPath = repoPath('data/ratings/sets/made-up/prior.json')
const prior = readJson(priorPath, Ratings).teams
/** What a carried team keeps: everything but the sources, which gain a line. */
const kept = (team: TeamRating | undefined) => JSON.stringify([team?.rating, team?.rd, team?.maps])
const known = Object.keys(prior).filter((id) => carried.teams[id])
check(
  known.length > 0 && known.every((id) => kept(prior[id]) === kept(carried.teams[id])),
  `${known.length} teams start from their last rating (ratingStart.carryFrom)`,
)
check(ownError === undefined, `logging on its own ratings works ${ownError ?? ''}`)
const own = readJson(repoPath('data/ratings/sets/made-up/current.json'), Ratings)
check(own.applied?.length === 8, 'its own rating set applied all 8')
const changedByOwn = damaged()
check(changedByOwn.length === 0, `the finished event's files are unchanged ${changedByOwn}`)
const { problems } = validateAllData()
check(problems.length === 0, `both events validate ${problems.join('; ')}`)

// Building again once results exist: a missing team is carried over too, and --force gives the same.
const builtPrior = readJson(priorPath, Ratings)
const { [known[0] ?? '']: _missing, ...others } = builtPrior.teams
writeJson(priorPath, Ratings, { ...builtPrior, teams: others })
check(build('--force').status !== 0, '--force is refused once a prediction is saved')
for (const args of [[], ['--force']]) {
  if (args.length > 0) rmSync(`${secondDir}/snapshots`, { recursive: true, force: true })
  const again = build(...args)
  const teams = readJson(priorPath, Ratings).teams
  const now = readJson(repoPath('data/ratings/sets/made-up/current.json'), Ratings)
  check(
    again.status === 0 &&
      known.every((id) => kept(teams[id]) === kept(carried.teams[id])) &&
      now.applied?.length === 8,
    `building again${args[0] ? ` with ${args[0]}` : ' with a team missing'} keeps the carried ratings and the 8 results`,
  )
}

// Wrong seeds must never cost a result: round 1 with two opponents swapped, only 3 matches listed.
writeJson(`${secondDir}/results.json`, EventResults, noResults)
rmSync(`${secondDir}/snapshots`, { recursive: true, force: true })
build('--force')
const [one, two, three] = playedR1
if (!one || !two || !three) throw new Error('no round 1')
const swapped = [{ ...one, teamB: two.teamB }, { ...two, teamB: one.teamB }, three]
const convert = convertOptions(ownConfig, registry, stage1Id, source)
const poll = () => applySwissPage(SECOND, stage1Id, pageOf(swapped), convert, 'check')
const mismatchError = errorOf(() => {
  const outcome = poll()
  check(
    outcome.logged.length === 3 && outcome.wrongSeeds,
    `round 1 that does not match our seeds is reported, its results logged (${outcome.logged.length} of 3)`,
  )
  check(poll().skipped.length === 3, 'and the next check knows them')
})
check(mismatchError === undefined, `the poller goes on with wrong seeds ${mismatchError ?? ''}`)

writeJson(`${secondDir}/config.json`, EventConfig, { ...ownConfig, matchIdPrefix: '' })
check(
  validateAllData().problems.some((problem) => problem.includes('match ID prefix')),
  "validation reports a match id prefix copied from the finished event's config",
)
writeSecond(OWN)

// 3. Another data window: newer stats go to a folder of their own, so the finished event keeps
//    simulating on its own files and a version made for the newer window reads the new ones.
const [playoffStage] = finishedConfig.stages.filter((s) => s.type === 'single-elimination')
const lastSwiss = finishedConfig.stages.filter((s) => s.type === 'swiss').at(-1)
const loadFinished = () => {
  loadPlayoffContext(FINISHED, playoffStage?.id ?? '')
  loadStageContext(FINISHED, lastSwiss?.id ?? '')
}
const statsBefore = files('data/teams/{maps,vetoes,matches}/*.json')
const newer = { from: '2026-10-10', to: '2027-01-10' }
const inFolder = (kind: StatsKind, teamId: string) =>
  repoPath(statsFolder(kind, newer), `${teamId}.json`)
const entrants = teams.participants.filter((p) => p.entryStage === stage1Id).map((p) => p.teamId)
for (const teamId of entrants) {
  const vetoPath = repoPath('data/teams/vetoes', `${teamId}.json`)
  const historyPath = repoPath('data/teams/matches', `${teamId}.json`)
  if (!existsSync(vetoPath) || !existsSync(historyPath)) continue
  writeJson(inFolder('vetoes', teamId), TeamVetoStats, {
    ...readJson(vetoPath, TeamVetoStats),
    window: newer,
  })
  writeJson(inFolder('matches', teamId), TeamMatchHistory, {
    ...readJson(historyPath, TeamMatchHistory),
    window: newer,
    maps: [],
  })
}
if (!played.ratingBuild || !played.veto.habits) throw new Error('unexpected finished version')
// A carried rating reads no history, so this version starts every team from the prior.
const newVersion = {
  ...played,
  version: OWN,
  ratingSet: 'made-up',
  ratingBuild: { ...played.ratingBuild, window: newer },
  veto: { ...played.veto, habits: { ...played.veto.habits, window: newer } },
}
writeJson(repoPath('data/model/archive', `${OWN}.json`), ModelParams, newVersion)
rmSync(`${secondDir}/snapshots`, { recursive: true, force: true })
const windowBuild = build('--force')
check(windowBuild.status === 0, `ratings build from the newer window ${windowBuild.stderr}`)
check(
  Object.values(readJson(priorPath, Ratings).teams).every((t) =>
    Object.values(t.maps).every((m) => m.n === 0),
  ),
  'and read its files, not the finished event’s (made empty here: no map samples)',
)
const newError = errorOf(() => loadStageContext(SECOND, stage1Id))
check(newError === undefined, `the second event simulates on the newer window ${newError ?? ''}`)
const finishedError = errorOf(loadFinished)
check(finishedError === undefined, `the finished event still simulates ${finishedError ?? ''}`)
const statsAfter = files('data/teams/{maps,vetoes,matches}/*.json')
check(
  statsAfter.size === statsBefore.size &&
    [...statsBefore].every(([file, text]) => statsAfter.get(file) === text),
  "the finished event's team stats are unchanged",
)
const clean = validateAllData().problems
check(clean.length === 0, `everything validates with two windows ${clean.join('; ')}`)

// A file in the wrong window's folder is refused, and so is a version whose window nobody read.
const wrongPath = repoPath('data/teams/vetoes/furia.json')
const veto = readJson(wrongPath, TeamVetoStats)
writeJson(wrongPath, TeamVetoStats, { ...veto, window: newer })
check(
  errorOf(loadFinished)?.includes('but its folder is for') === true,
  'newer shares put in the finished event’s folder stop with an error',
)
writeJson(wrongPath, TeamVetoStats, veto)
writeJson(repoPath('data/model/archive', `${OWN}.json`), ModelParams, {
  ...newVersion,
  ratingBuild: { ...newVersion.ratingBuild, window: { from: '2027-02-01', to: '2027-05-01' } },
})
const unread = build('--force')
check(
  unread.status !== 0 && unread.stderr.includes('has none'),
  'a version whose window has not been read yet stops the build with an error',
)

console.log(failures === 0 ? '\nAll second event checks passed.' : `\n${failures} check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
