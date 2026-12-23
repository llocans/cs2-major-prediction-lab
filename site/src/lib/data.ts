/**
 * Loads the repo's data files and validates them with the same Zod schemas the scripts use. The
 * site never writes data. Light files (configs, announced events, teams, results) are bundled for
 * every event; each event's heavy files (snapshots, odds, slips, gap parts) load only when that
 * event is opened (`loadEvent`).
 */

import highlightsList from 'virtual:event-highlights'
import localOddsByEvent from 'virtual:local-market-odds'
import teamData from 'virtual:team-data'
import modifiersJson from '../../../data/model/modifiers.json'
import paramsJson from '../../../data/model/params.json'
import ratingsJson from '../../../data/ratings/current.json'
import {
  AnnouncedEvent,
  Benchmarks,
  BookmakerOdds,
  type DrawRound,
  EventConfig,
  EventDraw,
  EventGapParts,
  EventResults,
  EventSlips,
  EventTeams,
  LocalMarketOdds,
  ModelParams,
  Modifiers,
  Ratings,
  Snapshot,
  type Stage,
  TeamForm,
  TeamMapStats,
  TeamRegistry,
  TeamVetoStats,
  teamLogoPaths,
} from '../../../data/schemas/index.ts'
import { SyncStatus } from '../../../data/schemas/sync.ts'
import registryJson from '../../../data/teams/registry.json'
import { dateInZone } from '../../../engine/event-status.ts'
import { DEFAULT_RATING_SET, ratingSetOf, stageVersions } from '../../../engine/model-version.ts'
import { mergeRatingChain, ratingSetChain } from '../../../engine/ratings/rating-chain.ts'
import { buildWindow, habitsWindow, statsWindowKey } from '../../../engine/stats-window.ts'
import type { EventHighlights } from './event-highlights.ts'
import { announcedSummary, type EventSummary, fullSummary } from './event-summary.ts'
import { parseAsOf, resultsAsOf, snapshotsAsOf, todayAsOf } from './preview.ts'

export type { EventSummary } from './event-summary.ts'

// Preview states (lib/preview.ts): unset in a normal build, so the fixtures are never bundled.
const FIXTURES = import.meta.env.VITE_PREVIEW_FIXTURES === '1'
const asOf = parseAsOf(import.meta.env.VITE_PREVIEW_AS_OF)

const configs = {
  ...import.meta.glob('../../../data/events/*/config.json', { eager: true, import: 'default' }),
  ...(FIXTURES
    ? import.meta.glob('../../fixtures/events/*/config.json', { eager: true, import: 'default' })
    : {}),
}
const announcedFiles = {
  ...import.meta.glob('../../../data/events/*/announced.json', { eager: true, import: 'default' }),
  ...(FIXTURES
    ? import.meta.glob('../../fixtures/events/*/announced.json', { eager: true, import: 'default' })
    : {}),
}
const teamsFiles = {
  ...import.meta.glob('../../../data/events/*/teams.json', { eager: true, import: 'default' }),
  ...(FIXTURES
    ? import.meta.glob('../../fixtures/events/*/teams.json', { eager: true, import: 'default' })
    : {}),
}
const resultsFiles = {
  ...import.meta.glob('../../../data/events/*/results.json', { eager: true, import: 'default' }),
  ...(FIXTURES
    ? import.meta.glob('../../fixtures/events/*/results.json', { eager: true, import: 'default' })
    : {}),
}
const snapshotFiles = {
  ...import.meta.glob('../../../data/events/*/snapshots/*.json', { import: 'default' }),
  ...(FIXTURES
    ? import.meta.glob('../../fixtures/events/*/snapshots/*.json', { import: 'default' })
    : {}),
}
const alongsideFiles = import.meta.glob('../../../data/events/*/snapshots/alongside/*/*.json', {
  import: 'default',
})
const benchmarkFiles = import.meta.glob('../../../data/events/*/benchmarks.json', {
  import: 'default',
})
const bookmakerFiles = {
  ...import.meta.glob('../../../data/events/*/bookmaker-odds.json', { import: 'default' }),
  ...(FIXTURES
    ? import.meta.glob('../../fixtures/events/*/bookmaker-odds.json', { import: 'default' })
    : {}),
}
const slipsFiles = {
  ...import.meta.glob('../../../data/events/*/slips.json', { import: 'default' }),
  ...(FIXTURES
    ? import.meta.glob('../../fixtures/events/*/slips.json', { import: 'default' })
    : {}),
}
const gapPartsFiles = import.meta.glob('../../../data/events/*/gap-parts.json', {
  import: 'default',
})
const drawFiles = import.meta.glob('../../../data/events/*/draw.json', {
  eager: true,
  import: 'default',
})
// Written by the poller on every run; local only (gitignored), so it is absent in a static build.
const syncFiles = import.meta.glob('../../../.cache/sync-status.json', {
  eager: true,
  import: 'default',
})
/** Team forms per event; PGL Singapore 2026's were saved before events had their own folder. */
const formFiles = import.meta.glob(
  ['../../../data/teams/form/*.json', '../../../data/events/*/form/*.json'],
  { eager: true, import: 'default' },
)
/** HLTV stats of every data window (scripts/lib/stats-window.ts); each file names its window. */
const mapFiles = import.meta.glob(
  ['../../../data/teams/maps/*.json', '../../../data/teams/stats/*/maps/*.json'],
  { eager: true, import: 'default' },
)
const vetoFiles = import.meta.glob(
  ['../../../data/teams/vetoes/*.json', '../../../data/teams/stats/*/vetoes/*.json'],
  { eager: true, import: 'default' },
)
const archivedParamsFiles = import.meta.glob('../../../data/model/archive/*.json', {
  eager: true,
  import: 'default',
})
const ratingSetFiles = import.meta.glob('../../../data/ratings/sets/*/current.json', {
  eager: true,
  import: 'default',
})

/** The latest model params (data/model/params.json). */
export const params = ModelParams.parse(paramsJson)
/** Every model version: the latest and the archived ones a stage still runs on or scores alongside. */
export const allParams = [
  params,
  ...Object.values(archivedParamsFiles).map((raw) => ModelParams.parse(raw)),
]

/** The params of the model version a stage runs on (its `model.version`, else the latest). */
export function stageParams(stage: Stage): ModelParams {
  return stageVersions(stage, params, allParams).main
}
export const modifiers = Modifiers.parse(modifiersJson).modifiers
/** The default rating set (data/ratings/current.json) and every named set, by set name. */
const ratingSets = new Map<string, Ratings>([
  [DEFAULT_RATING_SET, Ratings.parse(ratingsJson)],
  ...Object.entries(ratingSetFiles).map(
    ([path, raw]) => [path.split('/').at(-2) ?? path, Ratings.parse(raw)] as const,
  ),
])
/** The ratings a model version reads (its rating set). */
export function ratingsFor(version: ModelParams): Ratings {
  const found = ratingSets.get(ratingSetOf(version))
  if (!found) throw new Error(`No ratings for rating set ${ratingSetOf(version)}`)
  return found
}
/** The ratings of the model version a stage runs on. */
export function stageRatings(stage: Stage): Ratings {
  return ratingsFor(stageParams(stage))
}
export const registry = TeamRegistry.parse(registryJson)
/** Team files by data window, then team ID. */
function byWindow<T extends { teamId: string; window: { from: string; to: string } }>(
  files: readonly T[],
): Map<string, Map<string, T>> {
  const windows = new Map<string, Map<string, T>>()
  for (const file of files) {
    const key = statsWindowKey(file.window)
    const teams = windows.get(key) ?? new Map<string, T>()
    windows.set(key, teams.set(file.teamId, file))
  }
  return windows
}
const vetoWindows = byWindow(Object.values(vetoFiles).map((raw) => TeamVetoStats.parse(raw)))
/** Teams' pick and ban shares by team ID, from the data window a model version uses. */
export function vetoStatsFor(version: ModelParams): Record<string, TeamVetoStats> {
  return Object.fromEntries(vetoWindows.get(statsWindowKey(habitsWindow(version))) ?? [])
}

const mapWindows = byWindow(Object.values(mapFiles).map((raw) => TeamMapStats.parse(raw)))
/** Teams' map records by team ID: the latest model version's window, else the team's newest. */
export const mapStats: ReadonlyMap<string, TeamMapStats> = new Map(
  [
    ...[...mapWindows].sort(([x], [y]) => x.localeCompare(y)).map(([, teams]) => teams),
    mapWindows.get(statsWindowKey(buildWindow(params))) ?? new Map<string, TeamMapStats>(),
  ].flatMap((teams) => [...teams]),
)
/**
 * The ratings the Teams page ranks by: the latest model version's, and for a team not at its event
 * the last rating it had before (`ratingStart.carryFrom`).
 */
export const officialRatings = mergeRatingChain(
  ratingSetChain(params, allParams).map((set) => {
    const found = ratingSets.get(set)
    if (!found) throw new Error(`No ratings for rating set ${set}`)
    return found
  }),
)
/** Those ratings after every result, oldest first, and the facts from the team notes. */
export const {
  history: ratingHistory,
  notes: teamNotesById,
  replayedUntil: ratingsReplayedUntil,
} = teamData

/** Short name for a team as Valve's VRS tables write it, falling back to that name. */
export function shortFromVrs(event: { teams: EventTeams } | undefined, vrsName: string): string {
  const team = registry.teams.find(
    (t) => t.vrsName === vrsName || t.name === vrsName || t.aliases.some((a) => a.name === vrsName),
  )
  if (!team) return vrsName
  return event ? teamShortName(event, team.id) : (team.shortName?.name ?? team.name)
}

/** Status of the automatic result fetching on this machine, if the poller has run here. */
export const syncStatus = (() => {
  const raw = Object.values(syncFiles)[0]
  if (raw === undefined) return undefined
  const parsed = SyncStatus.safeParse(raw)
  return parsed.success ? parsed.data : undefined
})()

/** PGL Singapore 2026 (scripts/lib/team-form.ts). */
const FIRST_EVENT = 'pgl-major-singapore-2026'
const allForms = Object.entries(formFiles).map(([path, raw]) => ({
  eventId: /\/events\/([^/]+)\/form\//.exec(path)?.[1] ?? FIRST_EVENT,
  form: TeamForm.parse(raw),
}))
/** A team's results and Valve rank as they stood before an event. */
export function eventForm(eventId: string, teamId: string): TeamForm | undefined {
  return allForms.find((f) => f.eventId === eventId && f.form.teamId === teamId)?.form
}
/** The newest form of every team, from any event. */
export const latestForms: ReadonlyMap<string, TeamForm> = new Map(
  allForms
    .map(({ form }) => form)
    .sort((x, y) => x.asOf.localeCompare(y.asOf))
    .map((form) => [form.teamId, form]),
)

/** The day of Valve's newest list we hold: ranks from an older one cannot stand next to its. */
const newestList = allForms.reduce((day, { form }) => (form.asOf > day ? form.asOf : day), '')
/** A team's rank on that list; undefined when its last form is from an older one. */
export function currentVrsRank(teamId: string): number | undefined {
  const form = latestForms.get(teamId)
  return form?.asOf === newestList ? form.vrs.rank : undefined
}

export interface EventData {
  config: EventConfig
  teams: EventTeams
  results: EventResults
  /** Predictions saved before each round (never edited). */
  snapshots: Snapshot[]
  /** The same, from older model versions scored alongside a stage's own (never edited). */
  alongsideSnapshots: Snapshot[]
  /** Market implied probabilities, if any were logged. */
  benchmarks: Benchmarks['entries']
  /** One bookmaker's margin-free prices per round, for the Market odds page. */
  bookmakerOdds: BookmakerOdds['entries']
  /** Swiss draws as announced on the stage page (round 2 on), from the poller. */
  draw: DrawRound[]
  /** Bet slips built from each round's value picks (frozen batches). */
  slips: EventSlips['batches']
  /** Saved predictions split into their parts (rating, results, maps, news). */
  gapParts: EventGapParts['entries']
  /** The bookmaker's own decimal odds: the dev server on this Mac only, empty in a built site. */
  realOdds: LocalMarketOdds['entries']
}

const eventDir = (path: string) => path.split('/').at(-2) ?? ''
/** The event folder of a snapshot (`<event>/snapshots/x.json`) or alongside snapshot. */
const snapshotEvent = (path: string) => path.split('/').at(path.includes('/alongside/') ? -5 : -3)
const fileOf = <T>(files: Record<string, T>, id: string) =>
  Object.entries(files).find(([p]) => eventDir(p) === id)?.[1]

/** The light part of a full event: bundled for every event. */
const fullEvents = Object.entries(configs).map(([path, raw]) => {
  const id = eventDir(path)
  const config = EventConfig.parse(raw)
  const results = EventResults.parse(fileOf(resultsFiles, id))
  return {
    config,
    teams: EventTeams.parse(fileOf(teamsFiles, id)),
    results: { ...results, matches: resultsAsOf(config, results.matches, asOf) },
    draw: (() => {
      const draw = fileOf(drawFiles, id)
      return draw ? EventDraw.parse(draw).rounds : []
    })(),
    realOdds: (() => {
      const realOdds = localOddsByEvent[id]
      return realOdds ? LocalMarketOdds.parse(realOdds).entries : []
    })(),
  }
})
const announcedEvents = Object.values(announcedFiles).map((raw) => AnnouncedEvent.parse(raw))

const visitorZone = Intl.DateTimeFormat().resolvedOptions().timeZone

/** Today in a full event's time zone (YYYY-MM-DD); the preview cut's day when one is set. */
export function eventToday(config: EventConfig): string {
  return todayAsOf(config, asOf) ?? dateInZone(new Date(), config.timezone)
}

/** Every event we follow, full and announced, newest start first. */
export const eventSummaries: EventSummary[] = [
  ...fullEvents.map((event) => fullSummary(event, eventToday(event.config))),
  ...announcedEvents.map((event) =>
    announcedSummary(event, dateInZone(new Date(), event.timezone ?? visitorZone)),
  ),
].sort((a, b) => b.start.localeCompare(a.start))

/** Announced events by id: their teams, stages and qualifiers for the upcoming-event page. */
export const announced: ReadonlyMap<string, AnnouncedEvent> = new Map(
  announcedEvents.map((event) => [event.id, event]),
)

const loaded = new Map<string, Promise<EventData>>()

/** A full event with its heavy files, fetched once when the event is first opened. */
export function loadEvent(id: string): Promise<EventData> {
  const cached = loaded.get(id)
  if (cached) return cached
  const promise = buildEvent(id)
  loaded.set(id, promise)
  return promise
}

async function buildEvent(id: string): Promise<EventData> {
  const light = fullEvents.find((event) => event.config.id === id)
  if (!light) throw new Error(`No full event "${id}" in data/events`)
  const load = async (files: Record<string, () => Promise<unknown>>) => {
    const loader = fileOf(files, id)
    return loader ? loader() : undefined
  }
  const loadAll = (files: Record<string, () => Promise<unknown>>) =>
    Promise.all(
      Object.entries(files)
        .filter(([p]) => snapshotEvent(p) === id)
        .map(([, loader]) => loader()),
    )
  const [snapshots, alongside, benchmarks, bookmakerOdds, slips, gapParts] = await Promise.all([
    loadAll(snapshotFiles),
    loadAll(alongsideFiles),
    load(benchmarkFiles),
    load(bookmakerFiles),
    load(slipsFiles),
    load(gapPartsFiles),
  ])
  return {
    ...light,
    snapshots: snapshotsAsOf(
      light.config,
      snapshots.map((raw) => Snapshot.parse(raw)),
      asOf,
    ),
    alongsideSnapshots: snapshotsAsOf(
      light.config,
      alongside.map((raw) => Snapshot.parse(raw)),
      asOf,
    ),
    benchmarks: benchmarks ? Benchmarks.parse(benchmarks).entries : [],
    bookmakerOdds: bookmakerOdds ? BookmakerOdds.parse(bookmakerOdds).entries : [],
    slips: slips ? EventSlips.parse(slips).batches : [],
    gapParts: gapParts ? EventGapParts.parse(gapParts).entries : [],
  }
}

/**
 * The event old links (`#/stage/x`, `#/playoffs`) and the nav's event tabs point to until the
 * header's event switcher exists: the live one, else the latest full event by start.
 */
export const currentEventId: string = (() => {
  const full = eventSummaries.filter((event) => event.kind === 'full')
  const pick = full.find((event) => event.status === 'live') ?? full[0]
  if (!pick) throw new Error('No events in data/events')
  return pick.id
})()

/** A full event's config, without loading its heavy files (e.g. for its stage tabs). */
export function eventConfig(id: string): EventConfig | undefined {
  return fullEvents.find((event) => event.config.id === id)?.config
}

/** Per full event: the model's record and its latest snapshot's outlook, worked out at build time. */
export const highlights: ReadonlyMap<string, EventHighlights> = new Map(
  highlightsList.map((h) => [h.eventId, h]),
)

/** A full event's light files (config, teams, results), without its snapshots. */
export function lightEvent(
  id: string,
): { config: EventConfig; teams: EventTeams; results: EventResults } | undefined {
  return fullEvents.find((event) => event.config.id === id)
}

export function teamName(event: { teams: EventTeams }, teamId: string): string {
  return (
    event.teams.participants.find((p) => p.teamId === teamId)?.displayName ??
    registry.teams.find((t) => t.id === teamId)?.name ??
    teamId
  )
}

/** Short name for tight spots and running text (e.g. "NIP"): the event's own, else Liquipedia's. */
export function teamShortName(event: { teams: EventTeams }, teamId: string): string {
  const participant = event.teams.participants.find((p) => p.teamId === teamId)
  return (
    participant?.shortName ??
    registry.teams.find((t) => t.id === teamId)?.shortName?.name ??
    teamName(event, teamId)
  )
}

/**
 * The team's logo files (served from site/public/): the event's own logo for a team renamed for it
 * (e.g. GOSH for BC.Game) when that event's teams are given, else the team's own logo from the
 * registry.
 */
export function teamLogo(
  teamId: string,
  teams?: EventTeams,
): { light: string; dark?: string } | undefined {
  const atEvent = teams?.participants.find((p) => p.teamId === teamId)?.logo
  if (atEvent && teams) return teamLogoPaths(teamId, atEvent, teams.eventId)
  return teamLogoPaths(teamId, registry.teams.find((t) => t.id === teamId)?.logo)
}
