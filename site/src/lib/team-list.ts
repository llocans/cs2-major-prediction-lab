/**
 * Every rated team as the Teams page lists it, from the data the site bundles (`data.ts`): rank and
 * move, last results, best and worst map, latest event and next match.
 */
import {
  currentEventId,
  eventSummaries,
  highlights,
  latestForms,
  lightEvent,
  mapStats,
  officialRatings,
  ratingHistory,
  registry,
  teamName,
  teamShortName,
} from './data.ts'
import { shortDate } from './format.ts'
import { type LatestEvent, latestEvent } from './team-history.ts'
import {
  bestAndWorst,
  type MapStrength,
  mapStrengths,
  matchLabel,
  moveBaseline,
  rankByRating,
  type TeamResult,
  teamResults,
} from './teams.ts'

export interface TeamRow {
  teamId: string
  name: string
  short: string
  rank: number
  rating: number
  /** Places gained (positive) since `movesSince`; undefined without history. */
  move: number | undefined
  vrsRank: number | undefined
  /** The last five matches at events we follow, oldest first. */
  form: TeamResult[]
  maps: { best: MapStrength; worst: MapStrength } | undefined
  latest: LatestEvent | undefined
  /** Its next match at a live event: "Quarterfinal vs Spirit next". */
  next: string | undefined
}

/** Full events with their status, newest start first. */
export const followedEvents = eventSummaries.flatMap((summary) => {
  const light = lightEvent(summary.id)
  return light ? [{ ...light, status: summary.status, summary }] : []
})

/** The latest event that has started (else the current one): names, map pool and moves are its. */
export const latestStarted =
  followedEvents.find((e) => e.status !== 'upcoming' && !e.config.backtest) ??
  followedEvents.find((e) => e.config.id === currentEventId)

const baseline = latestStarted
  ? moveBaseline(ratingHistory, latestStarted.summary.start)
  : undefined

/** "29 Nov": the day the moves are counted from. */
export const movesSince = baseline && shortDate(baseline.asOf)
export const moveStart = baseline

/** A team as the latest event it played names it (Liquipedia's names outside an event). */
const eventOf = (teamId: string) =>
  followedEvents.find((e) => e.teams.participants.some((p) => p.teamId === teamId))
const registered = (teamId: string) => registry.teams.find((t) => t.id === teamId)

export function displayName(teamId: string): string {
  const event = eventOf(teamId)
  return event ? teamName(event, teamId) : (registered(teamId)?.name ?? teamId)
}

export function shortName(teamId: string): string {
  const event = eventOf(teamId)
  if (event) return teamShortName(event, teamId)
  return registered(teamId)?.shortName?.name ?? displayName(teamId)
}

const ratings = Object.fromEntries(
  Object.entries(officialRatings.teams)
    .filter(([id]) => registry.teams.some((t) => t.id === id))
    .map(([id, r]) => [id, r.rating]),
)
const ranks = rankByRating(ratings)
const ranksBefore = baseline
  ? rankByRating(
      Object.fromEntries(Object.entries(baseline.ratings).filter(([id]) => id in ratings)),
    )
  : undefined

/** "Quarterfinal vs Spirit next", from a live event's latest snapshot. */
function nextMatch(teamId: string, latest: LatestEvent | undefined): string | undefined {
  if (!latest?.playingNow) return undefined
  const snapshot = highlights.get(latest.eventId)?.latest
  const match = snapshot?.nextMatches.find((m) => m.teamA === teamId || m.teamB === teamId)
  const light = lightEvent(latest.eventId)
  if (!snapshot || !match || !light) return undefined
  const opponent = shortName(match.teamA === teamId ? match.teamB : match.teamA)
  const { config, results } = light
  const label = matchLabel(config, results.matches, snapshot.stageId, snapshot.beforeRound, teamId)
  return `${label} vs ${opponent} next`
}

export const teamRows: TeamRow[] = [...ranks.entries()].map(([teamId, rank]) => {
  const latest = latestEvent(teamId, followedEvents)
  const before = ranksBefore?.get(teamId)
  return {
    teamId,
    name: displayName(teamId),
    short: shortName(teamId),
    rank,
    rating: ratings[teamId] ?? 0,
    move: before === undefined ? undefined : before - rank,
    vrsRank: latestForms.get(teamId)?.vrs.rank,
    form: teamResults(teamId, followedEvents).slice(-5),
    maps: bestAndWorst(
      mapStrengths(
        latestStarted?.config.mapPool ?? [],
        officialRatings.teams[teamId]?.maps,
        mapStats.get(teamId)?.maps,
      ),
    ),
    latest,
    next: nextMatch(teamId, latest),
  }
})

/** Every name a team may be searched by: as shown, Liquipedia's full name and its aliases. */
function namesOf({ teamId, name, short }: TeamRow): string[] {
  const team = registered(teamId)
  return [name, short, teamId, team?.name, ...(team?.aliases.map((a) => a.name) ?? [])].filter(
    (n): n is string => n !== undefined,
  )
}

export const TEAM_FILTERS = ['all', 'top10', 'playing'] as const
export type TeamFilter = (typeof TEAM_FILTERS)[number]

/** The list after the filter button and the search box, best rated first. */
export function filterTeams(query: URLSearchParams): { filter: TeamFilter; rows: TeamRow[] } {
  const filter = TEAM_FILTERS.find((f) => f === query.get('show')) ?? 'all'
  const search = (query.get('q') ?? '').trim().toLowerCase()
  const rows = teamRows.filter(
    (row) =>
      (filter !== 'top10' || row.rank <= 10) &&
      (filter !== 'playing' || row.latest?.playingNow === true) &&
      (search === '' || namesOf(row).some((n) => n.toLowerCase().includes(search))),
  )
  return { filter, rows }
}

/** The address of a team's panel, keeping the list's filter and search. */
export function teamHref(teamId: string | undefined, query: URLSearchParams): string {
  const search = query.toString()
  return `#/teams${teamId ? `/${teamId}` : ''}${search ? `?${search}` : ''}`
}
