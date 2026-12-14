/**
 * What the Teams page and a team's panel show (canvas `Teams`, `TeamFuria`): the rank among every
 * rated team and its move, the last results at events we follow, the best and worst map, the rating
 * over an event and the team's road through it. Pure: the caller passes the files.
 */
import type {
  EventConfig,
  EventResults,
  MatchFormat,
  MatchResult,
  Snapshot,
} from '../../../data/schemas/index.ts'
import { playoffRoundName } from './format.ts'

/** The official ratings as saved after a result (data/ratings, one history file each). */
export interface RatingSnapshot {
  asOf: string
  /** Result ids this file applied that the one before it had not. */
  added: string[]
  ratings: Record<string, number>
}

/** Every rated team's place, 1 first; equal ratings by id, so the order never jumps. */
export function rankByRating(ratings: Record<string, number>): Map<string, number> {
  const order = Object.entries(ratings).sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
  return new Map(order.map(([teamId], i) => [teamId, i + 1]))
}

/**
 * The ratings moves are counted from: the last ones saved before the event started, else the first
 * ones we saved. `history` is oldest first.
 */
export function moveBaseline(
  history: readonly RatingSnapshot[],
  eventStart: string,
): RatingSnapshot | undefined {
  return history.filter((s) => s.asOf.slice(0, 10) < eventStart).at(-1) ?? history[0]
}

/** A team's rating at the baseline and after each later result of its own. */
export function ratingSeries(
  history: readonly RatingSnapshot[],
  baseline: RatingSnapshot | undefined,
  teamId: string,
  matchIds: ReadonlySet<string>,
): Array<{ rating: number; matchId?: string }> {
  const start = baseline?.ratings[teamId]
  if (!baseline || start === undefined) return []
  const after = history
    .filter((s) => s.asOf > baseline.asOf)
    .flatMap((s) => {
      const own = s.added.filter((id) => matchIds.has(id)).at(-1)
      const rating = s.ratings[teamId]
      return own && rating !== undefined ? [{ rating, matchId: own }] : []
    })
  return [{ rating: start }, ...after]
}

/**
 * One rating scale for every team's graph: the lowest and highest rating we ever saved, rounded out
 * to hundreds, so a bar's height means the same in every panel.
 */
export function ratingScale(history: readonly RatingSnapshot[]): {
  floor: number
  ceiling: number
} {
  const all = history.flatMap((s) => Object.values(s.ratings))
  if (all.length === 0) return { floor: 0, ceiling: 100 }
  const floor = Math.floor(Math.min(...all) / 100) * 100
  return { floor, ceiling: Math.max(floor + 100, Math.ceil(Math.max(...all) / 100) * 100) }
}

export interface TeamEventFiles {
  config: EventConfig
  results: EventResults
}

export interface TeamResult {
  eventId: string
  matchId: string
  opponent: string
  won: boolean
  playedAt?: string
}

/** A team's matches at the events we follow, oldest first. */
export function teamResults(teamId: string, events: readonly TeamEventFiles[]): TeamResult[] {
  const start = (e: TeamEventFiles) => e.config.stages[0]?.start ?? ''
  return [...events]
    .sort((a, b) => start(a).localeCompare(start(b)))
    .flatMap(({ config, results }) =>
      orderedMatches(config, results.matches, teamId).map((m) => ({
        eventId: config.id,
        matchId: m.id,
        opponent: m.teamA === teamId ? m.teamB : m.teamA,
        won: m.winner === teamId,
        ...(m.playedAt && { playedAt: m.playedAt }),
      })),
    )
}

/** A team's results of one event in the order played: by stage, then round. */
function orderedMatches(
  config: EventConfig,
  matches: readonly MatchResult[],
  teamId: string,
): MatchResult[] {
  const stage = (id: string) => config.stages.findIndex((s) => s.id === id)
  return matches
    .filter((m) => m.teamA === teamId || m.teamB === teamId)
    .sort((a, b) => stage(a.stageId) - stage(b.stageId) || a.round - b.round)
}

export interface MapStrength {
  map: string
  name: string
  /** Rating points above (or below) the team's own average on this map. */
  offset: number | undefined
  /** Maps won and lost in the notes' window. */
  record: { won: number; lost: number } | undefined
}

/** Each map of the pool, the team's best first; maps without any data last. */
export function mapStrengths(
  pool: ReadonlyArray<{ id: string; name: string }>,
  offsets: Readonly<Record<string, { offset: number; n: number } | undefined>> | undefined,
  records: Readonly<Record<string, { won: number; played: number } | undefined>> | undefined,
): MapStrength[] {
  return pool
    .map(({ id, name }) => {
      const rated = offsets?.[id]
      const record = records?.[id]
      return {
        map: id,
        name,
        offset: rated && rated.n > 0 ? rated.offset : undefined,
        record: record && { won: record.won, lost: record.played - record.won },
      }
    })
    .sort((a, b) => (b.offset ?? -Infinity) - (a.offset ?? -Infinity))
}

/** The best and worst rated map, when at least two maps have data. */
export function bestAndWorst(
  maps: readonly MapStrength[],
): { best: MapStrength; worst: MapStrength } | undefined {
  const rated = maps.filter((m) => m.offset !== undefined)
  const [best, worst] = [rated[0], rated.at(-1)]
  return best && worst && rated.length > 1 ? { best, worst } : undefined
}

export interface RoadMatch {
  key: string
  /** "Stage 3 · R1", "Quarterfinal", "3rd place". */
  label: string
  opponent: string
  format: MatchFormat
  /** The team's chance before the match, from the round's official snapshot. */
  p: number | undefined
  /** Set once played. `score`: maps won and lost, or the rounds of a Bo1's map. */
  result?: { won: boolean; score: string }
  /** When an unplayed match starts, if logged. */
  startsAt?: string
}

/** "Stage 3 · R1" in a Swiss stage; "Quarterfinal", "Semifinal", "Final" or "3rd place" after. */
export function matchLabel(
  config: EventConfig,
  results: readonly MatchResult[],
  stageId: string,
  round: number,
  teamId: string,
): string {
  const stage = config.stages.find((s) => s.id === stageId)
  if (!stage) return `Round ${round}`
  if (stage.type === 'swiss') return `${stage.name} · R${round}`
  const rounds = Math.log2(stage.bracket.length * 2)
  if (round !== rounds) return playoffRoundName(round, rounds).replace(/s$/, '')
  // The last round: the third-place match is the one for a team that lost the round before.
  const lostBefore = results.some(
    (m) =>
      m.stageId === stageId &&
      m.round === rounds - 1 &&
      (m.teamA === teamId || m.teamB === teamId) &&
      m.winner !== teamId,
  )
  return stage.thirdPlaceDecider && lostBefore ? '3rd place' : 'Final'
}

function score(match: MatchResult, teamId: string): string {
  const own = match.teamA === teamId
  const sides = match.maps.map((m) =>
    own ? ([m.scoreA, m.scoreB] as const) : ([m.scoreB, m.scoreA] as const),
  )
  const [only] = sides
  if (match.format === 'bo1' && only) return `${only[0]}-${only[1]}`
  return `${sides.filter(([a, b]) => a > b).length}-${sides.filter(([a, b]) => b > a).length}`
}

export interface UpcomingMatch {
  stageId: string
  round: number
  teamA: string
  teamB: string
  format: MatchFormat
  pA: number
  startsAt?: string
}

/**
 * A team's road through one event: every match it played, each with the chance we gave it before,
 * then the matches still to play (`upcoming`).
 */
export function teamRoad(
  teamId: string,
  config: EventConfig,
  results: readonly MatchResult[],
  snapshots: readonly Snapshot[],
  upcoming: readonly UpcomingMatch[] = [],
): RoadMatch[] {
  const chance = (teamA: string, pA: number) => (teamA === teamId ? pA : 1 - pA)
  const played = orderedMatches(config, results, teamId).map((m): RoadMatch => {
    const opponent = m.teamA === teamId ? m.teamB : m.teamA
    const predicted = snapshots
      .find((s) => s.stageId === m.stageId && s.beforeRound === m.round)
      ?.matches.find(
        (p) =>
          (p.teamA === teamId && p.teamB === opponent) ||
          (p.teamB === teamId && p.teamA === opponent),
      )
    return {
      key: m.id,
      label: matchLabel(config, results, m.stageId, m.round, teamId),
      opponent,
      format: m.format,
      p: predicted && chance(predicted.teamA, predicted.pA),
      result: { won: m.winner === teamId, score: score(m, teamId) },
    }
  })
  const next = upcoming
    .filter((m) => m.teamA === teamId || m.teamB === teamId)
    .map(
      (m): RoadMatch => ({
        key: `next-${m.stageId}-${m.round}`,
        label: matchLabel(config, results, m.stageId, m.round, teamId),
        opponent: m.teamA === teamId ? m.teamB : m.teamA,
        format: m.format,
        p: chance(m.teamA, m.pA),
        ...(m.startsAt && { startsAt: m.startsAt }),
      }),
    )
  return [...played, ...next]
}
