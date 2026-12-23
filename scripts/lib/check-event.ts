/**
 * One check of an event against its sources (docs/event-blueprint.md): seeds a draft once Valve's
 * list is out, reads dates, teams, lineups and round 1 from Liquipedia and the fives that earned the
 * ratings from Valve's newest list, applies the lineup rules and writes check.json. A source that
 * fails is reported and its last known state stays. The network comes in as `Sources`, so tests and
 * rehearsals run this same code on made-up pages.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, globSync } from 'node:fs'
import { dirname } from 'node:path'
import {
  EventCheck,
  type EventConfig,
  EventConfig as EventConfigSchema,
  EventTeams,
  Modifiers,
  TeamRegistry,
} from '../../data/schemas/index.ts'
import { lineupChange } from '../../engine/lineup-rules.ts'
import { pairRound } from '../../engine/swiss/pairing.ts'
import { stageSeeds } from '../../engine/swiss/stage-seeds.ts'
import { eventSpan } from './event-calendar.ts'
import { eventDir } from './event-dir.ts'
import { hasPlaceholderSeeds } from './event-seeding.ts'
import { readJson, repoPath, writeJson } from './files.ts'
import { syncLineupModifiers } from './lineup-modifiers.ts'
import {
  eventPageDates,
  eventPageTeams,
  ratedFives,
  standInsFor,
  teamByPageName,
} from './lineups.ts'
import { getPage, type WikiPage } from './liquipedia.ts'
import { readStagePage } from './liquipedia-results.ts'
import { loadParams } from './model-versions.ts'
import { convertOptions } from './poll-stage.ts'
import { loadRatings } from './ratings-store.ts'
import { ROSTER_SINCE, rosterFrom, sameRoster } from './rosters.ts'
import { globalStandings, type StandingRow, standingsDates, vrsFile } from './vrs.ts'

export interface Sources {
  page(title: string): Promise<WikiPage>
  /** Dates ("YYYY_MM_DD") of Valve's published lists, oldest first. */
  standingsDates(): string[]
  standings(date: string): StandingRow[]
  details(date: string, row: StandingRow): string
  /** Seeds the event from one of Valve's lists. */
  seed(eventId: string, date: string): void
}

/** The real sources: Liquipedia's API and Valve's repository. */
export const liveSources = (now: Date): Sources => ({
  page: patientPages(),
  standingsDates: () => {
    const year = now.getUTCFullYear()
    const before = standingsDates(String(year - 1))
    try {
      return [...before, ...standingsDates(String(year))]
    } catch (error) {
      // Early January, before the year's first list. Any other failure is one, never an older list.
      if (now.getUTCMonth() === 0 && String(error).includes('HTTP 404')) return before
      throw error
    }
  },
  standings: globalStandings,
  details: (date, row) => vrsFile(`live/${date.slice(0, 4)}/${row.details}`),
  seed: (eventId, date) => {
    const done = spawnSync(process.execPath, [repoPath('scripts/seed-event.ts'), eventId, date], {
      encoding: 'utf8',
    })
    if (done.status !== 0) throw new Error(done.stderr || done.stdout)
  },
})

/** Longest time one check spends on Liquipedia (the job and the poll loop stop it later). */
const PAGES_MS = 8 * 60_000

/** Liquipedia pages until it throttles us or time runs out; the rest then fail at once. */
function patientPages(): Sources['page'] {
  const stopAt = Date.now() + PAGES_MS
  let refused: string | undefined
  return async (title) => {
    if (refused) throw new Error(`not asked: ${refused}`)
    if (Date.now() > stopAt) throw new Error('not asked: the check ran out of time')
    try {
      return await getPage(title)
    } catch (error) {
      if (/Liquipedia (429|503)/.test(String(error))) refused = 'Liquipedia is throttling us'
      throw error
    }
  }
}

/** Days Valve's list may be late before it counts as a problem. */
const LIST_LATE_DAYS = 3

export interface CheckOutcome {
  report: EventCheck
  /** What changed in the data, in plain words (for the changelog and the commit). */
  changes: string[]
}

export async function checkEvent(
  eventId: string,
  now: Date,
  read: Sources = liveSources(now),
): Promise<CheckOutcome> {
  const dir = eventDir(eventId)
  const today = now.toISOString().slice(0, 10)
  const config = readJson(`${dir}/config.json`, EventConfigSchema)
  const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
  const span = eventSpan(config.stages)
  const before = existsSync(`${dir}/check.json`)
    ? readJson(`${dir}/check.json`, EventCheck)
    : undefined
  const sources: EventCheck['sources'] = []
  const problems: string[] = []
  const notes: string[] = []
  const changes: string[] = []
  const attempt = async <T>(name: string, run: () => T | Promise<T>): Promise<T | undefined> => {
    try {
      const value = await run()
      sources.push({ name })
      return value
    } catch (error) {
      sources.push({ name, error: String(error).slice(0, 200) })
      return undefined
    }
  }

  // Valve's lists: the seeds once the named list is out, and the newest one for who played.
  const dates = await attempt("Valve's lists", () => read.standingsDates())
  let teams = readJson(`${dir}/teams.json`, EventTeams)
  if (hasPlaceholderSeeds(teams)) {
    const list = config.seedingList?.date
    if (list && dates?.includes(list.replaceAll('-', '_'))) {
      const seeded = await attempt(`Seeds from Valve's list of ${list}`, () => {
        read.seed(eventId, list.replaceAll('-', '_'))
        return true
      })
      if (seeded) {
        teams = readJson(`${dir}/teams.json`, EventTeams)
        changes.push(`seeds from Valve's list of ${list}`)
      }
    } else if (list && today >= list) {
      const late = (Date.parse(today) - Date.parse(list)) / 86_400_000
      const missing = `Valve's list of ${list} that seeds the event is not published yet`
      if (late > LIST_LATE_DAYS) problems.push(missing)
      else notes.push(missing)
    } else {
      notes.push(`seeds are stand-ins${list ? ` until Valve's list of ${list}` : ''}`)
    }
  }
  const newest = dates?.at(-1)
  const rows = newest
    ? await attempt(`Valve's list of ${newest.replaceAll('_', '-')}`, () => read.standings(newest))
    : undefined

  const pageTitle = config.stages[0]?.liquipediaPage
  const eventTitle = config.eventPage ?? pageTitle
  if (!eventTitle) throw new Error(`${eventId}: no Liquipedia page in its config`)
  const eventPage = await attempt(`Liquipedia: ${eventTitle}`, () => read.page(eventTitle))
  const pageTeams = new Map<string, string[]>()
  if (eventPage) {
    const found = eventPageDates(eventPage.text)
    for (const which of ['start', 'end'] as const) {
      if (found[which] && found[which] !== span[which]) {
        problems.push(`the event page says ${which} ${found[which]}, our config ${span[which]}`)
      }
    }
    const resolve = teamByPageName(registry)
    const listed = eventPageTeams(eventPage.text)
    const ours = new Set(teams.participants.map((p) => p.teamId))
    for (const team of listed) {
      const id = resolve(team.name)
      if (id && ours.has(id)) pageTeams.set(id, team.players)
      else problems.push(`the event page lists ${team.name}, which is not in our field`)
    }
    if (listed.length === 0) problems.push('the event page lists no teams')
    else {
      for (const id of ours) {
        if (!pageTeams.has(id)) problems.push(`${id} is not on the event page any more`)
      }
    }
  }

  // Lineups.
  const rated = ratedUntil(config, span.start)
  const lineups: EventCheck['lineups'] = []
  for (const { teamId } of teams.participants) {
    const team = registry.teams.find((t) => t.id === teamId)
    if (!team) {
      problems.push(`${teamId} is not in the registry`)
      continue
    }
    const last = before?.lineups.find((l) => l.teamId === teamId)
    const title = team.liquipediaPage ?? team.name
    const page = await attempt(`Liquipedia: ${title}`, () => read.page(title))
    const roster = page ? rosterFrom(page, ROSTER_SINCE) : []
    if (page && roster.length === 0) problems.push(`${teamId}: no squad found on "${title}"`)
    if (roster.length > 0 && !sameRoster(roster, team.roster)) {
      team.roster = roster
      changes.push(`roster of ${team.name}`)
    }
    const squad = team.roster.filter((e) => e.role !== 'coach' && (!e.to || e.to > today))
    const named = pageTeams.get(teamId) ?? []
    // The event page beats the team page: a released player may still play the event.
    const fresh = eventPage !== undefined || !last
    const borrowed = page ? standInsFor(page.text, eventTitle) : (last?.standIns ?? [])
    const names = (role: string) => squad.filter((e) => e.role === role).map((e) => e.player)
    const [regulars, onTrial] = [names('player'), names('stand-in')]
    // No names on the event page: the squad, its trial players if it is short, and this event's stand-ins.
    const fromTeamPage = [...regulars, ...(regulars.length < 5 ? onTrial : []), ...borrowed]
    const players = named.length > 0 ? named : fresh ? fromTeamPage : last.players
    const standIns = [...borrowed, ...onTrial]
    // A team can have several rosters on the list; one put together later has no matches that count.
    const listed = rows?.filter((r) => r.name === team.vrsName) ?? []
    if (rows && listed.length === 0) notes.push(`${team.name} is not on Valve's newest list`)
    const found =
      newest && listed.length > 0
        ? await attempt(`Valve: ${team.name}`, () =>
            listed
              .map((row) => ratedFives(read.details(newest, row), rated(teamId)))
              .find((some) => some.length > 0),
          )
        : undefined
    const fives = found ?? last?.rated ?? []
    const change = lineupChange(fives, { players, standIns })
    if (!change) {
      notes.push(`${team.name}: lineup not known, no adjustment`)
      continue
    }
    if (change.open > 0) {
      notes.push(`${team.name}: ${change.open} place${change.open === 1 ? '' : 's'} open`)
    }
    lineups.push({
      teamId,
      players: [...players],
      rated: fives,
      ...change,
      readOn: fresh ? today : last.readOn,
      source: fresh ? pageSource(named.length > 0 ? eventPage : page, title, today) : last.source,
    })
  }

  if (eventPage && pageTitle && !hasPlaceholderSeeds(teams)) {
    problems.push(...(await roundOneProblems(pageTitle)))
  }
  if (!config.marketOdds)
    notes.push('no market odds id yet (the poller finds it with the first odds)')

  const modifiersPath = repoPath('data/model/modifiers.json')
  const { modifiers } = readJson(modifiersPath, Modifiers)
  const synced = syncLineupModifiers(modifiers, eventId, lineups, span, today, (teamId) =>
    afterOtherEvents(eventId, teamId, span, today),
  )
  if (JSON.stringify(synced) !== JSON.stringify(modifiers)) {
    writeJson(modifiersPath, Modifiers, { schemaVersion: 1, modifiers: synced })
    changes.push('lineup adjustments')
  }
  if (changes.some((change) => change.startsWith('roster of'))) {
    writeJson(repoPath('data/teams/registry.json'), TeamRegistry, registry)
  }
  const report: EventCheck = {
    schemaVersion: 1,
    eventId,
    checkedAt: now.toISOString(),
    sources,
    lineups,
    problems,
    notes,
  }
  writeJson(`${dir}/check.json`, EventCheck, report)
  return { report, changes }

  /** Round 1 on the stage page against the pairs our seeds give. */
  async function roundOneProblems(title: string): Promise<string[]> {
    const stage = config.stages[0]
    if (stage?.type !== 'swiss') return []
    const page =
      title === eventTitle
        ? eventPage
        : await attempt(`Liquipedia: ${title}`, () => read.page(title))
    if (!page) return []
    try {
      const convert = convertOptions(config, registry, stage.id, pageSource(page, title, today))
      const data = readStagePage(page.text, convert)
      const listed = [
        ...(data.announced.get(1) ?? []),
        ...data.results.filter((r) => r.round === 1),
      ]
      const key = (p: { teamA: string; teamB: string }) => [p.teamA, p.teamB].sort().join(' v ')
      const ours = new Set(
        pairRound(1, stageSeeds(teams.participants, stage.id), [], stage).map(key),
      )
      return listed
        .filter((p) => !ours.has(key(p)))
        .map((p) => `round 1 on the page has ${key(p)}, our seeds do not`)
    } catch (error) {
      return [`round 1 could not be read: ${String(error).slice(0, 200)}`]
    }
  }
}

/**
 * Up to which day a team's matches earned the rating it starts with: the end of the set it carries
 * on from, else (a team on the ranking prior) the day before the event.
 */
function ratedUntil(config: EventConfig, start: string): (teamId: string) => string {
  const params = loadParams(config.stages[0]?.model?.version)
  const from = params.ratingStart?.carryFrom
  const carried = from ? loadRatings(from) : undefined
  const eve = new Date(Date.parse(start) - 86_400_000).toISOString().slice(0, 10)
  return (teamId) => (carried?.teams[teamId] ? carried.asOf.slice(0, 10) : eve)
}

/**
 * The first day this event's adjustment for a team may count: today, or the day after another event
 * the team plays before this one starts (its own adjustment counts until then).
 */
export function afterOtherEvents(
  eventId: string,
  teamId: string,
  span: { start: string; end: string },
  today: string,
): string {
  let from = today
  for (const file of globSync('data/{events,drafts}/*/config.json', { cwd: repoPath() })) {
    const other = readJson(repoPath(file), EventConfigSchema)
    const { start, end } = eventSpan(other.stages)
    if (other.id === eventId || other.backtest || end < from || start >= span.start) continue
    const field = readJson(repoPath(dirname(file), 'teams.json'), EventTeams).participants
    if (!field.some((p) => p.teamId === teamId)) continue
    const next = new Date(Date.parse(end) + 86_400_000).toISOString().slice(0, 10)
    from = [next, span.start].sort()[0] ?? next
  }
  return from
}

function pageSource(page: WikiPage | undefined, title: string, today: string) {
  const name = page?.title ?? title
  return {
    name: `Liquipedia: ${name}${page ? ` (rev ${page.revid})` : ''}`,
    url: `https://liquipedia.net/counterstrike/${name.replaceAll(' ', '_')}`,
    retrievedAt: today,
    license: 'CC-BY-SA 3.0',
  }
}
