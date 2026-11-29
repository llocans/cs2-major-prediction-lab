import type { MapId } from '../../data/schemas/common.ts'
import type { HistoryMap } from '../../data/schemas/match-history.ts'
import type { MapStrength, ModelParams } from '../../data/schemas/model.ts'
import type { RosterEntry } from '../../data/schemas/teams-registry.ts'
import { mapRd } from './map-strength.ts'
import { priorRating } from './prior.ts'
import { winProbability } from './probability.ts'

export type RatingBuild = NonNullable<ModelParams['ratingBuild']>

/**
 * The day a team's lineup as of `date` was complete: the latest join date of the players on it
 * then. Stand-ins and coaches do not count (a stand-in enters through a modifier). Undefined when
 * the roster has no dated players.
 */
export function lineupSince(roster: readonly RosterEntry[], date: string): string | undefined {
  const joined = roster
    .filter((e) => e.role === 'player' && e.from <= date && (e.to === undefined || e.to > date))
    .map((e) => e.from)
    .sort()
  return joined.at(-1)
}

/** Days from `from` to `to` (ISO dates). */
const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000

/**
 * How much one map result counts: recency (halves every `halfLifeDays` before `asOf`), online
 * against LAN, and maps from before the current lineup. 0 drops it. Maps vs opponents ranked
 * worse than `maxOpponentRank` (or unranked, when a cutoff is set) count 0.
 */
export function mapWeight(
  row: HistoryMap,
  asOf: string,
  build: RatingBuild,
  sinceLineup: string | undefined,
): number {
  if (build.maxOpponentRank !== undefined) {
    const rank = row.opponentVrs?.rank
    if (rank === undefined || rank > build.maxOpponentRank) return 0
  }
  let weight = 1
  if (build.halfLifeDays !== undefined) weight *= 0.5 ** (days(row.date, asOf) / build.halfLifeDays)
  if (!row.lan) weight *= build.onlineWeight
  if (sinceLineup !== undefined && row.date < sinceLineup) weight *= build.oldLineupWeight
  return weight
}

export interface HistoryStrength {
  maps: Record<MapId, MapStrength>
  /** Number of maps behind the offsets (weights are scaled to average 1, so the maps counted). */
  weight: number
  /** Maps counted (weight above 0). */
  counted: number
}

/**
 * Map offsets from a team's per-map history (docs/model.md, "Rating build"). Each map counts
 * score − expected: expected from the opponent's VRS points when `opponentStrength` is on, else
 * the team's own weighted win rate over all maps. A map's offset is its mean residual minus the
 * team's overall mean residual, turned into rating points, shrunk toward 0 with `shrinkMaps`
 * pseudo-maps (weights scaled to average 1, so it sees the real number of maps) and capped at
 * ±maxOffset. Only rows dated on or before `asOf` count. A map the team
 * never played in a large enough sample is treated as its ban (as with the flat map stats).
 */
export function historyMapStrengths(
  rows: readonly HistoryMap[],
  team: { vrsPoints: number },
  asOf: string,
  sinceLineup: string | undefined,
  pool: readonly MapId[],
  params: ModelParams,
): HistoryStrength {
  const build = params.ratingBuild
  if (!build) throw new Error(`model ${params.version} has no ratingBuild`)
  const rated = (points: number) => priorRating({ vrsPoints: points, tier1Series: 1e9 }, params)
  const own = rated(team.vrsPoints).rating
  const counted = rows
    .filter((row) => row.date <= asOf)
    .map((row) => ({ row, w: mapWeight(row, asOf, build, sinceLineup) }))
    .filter(({ w }) => w > 0)
  // Weights set how much each map counts against the others, not how many maps there were: they
  // are scaled to average 1, so the shrinkage and rd see the real number of maps (as with v0.2).
  const rawTotal = counted.reduce((sum, c) => sum + c.w, 0)
  if (rawTotal > 0) {
    const scale = counted.length / rawTotal
    for (const c of counted) c.w *= scale
  }
  const total = counted.length
  const won = counted.reduce((sum, c) => sum + c.w * (c.row.won > c.row.lost ? 1 : 0), 0)
  const average = total > 0 ? won / total : 0.5
  const expected = (row: HistoryMap) =>
    build.opponentStrength
      ? winProbability(
          own - rated(row.opponentVrs?.points ?? build.unrankedPoints).rating,
          0,
          params.scale,
        )
      : average
  const residual = (row: HistoryMap) =>
    ((row.won > row.lost ? 1 : 0) - expected(row)) *
    (build.roundMargin ? roundMargin(row, params) : 1)

  const sums = new Map<MapId, { w: number; r: number }>()
  let overall = 0
  for (const { row, w } of counted) {
    const r = residual(row)
    overall += w * r
    const sum = sums.get(row.map) ?? { w: 0, r: 0 }
    sums.set(row.map, { w: sum.w + w, r: sum.r + w * r })
  }
  const overallMean = total > 0 ? overall / total : 0
  // Rating points per unit of win probability near 50% (the slope of the logistic curve).
  const pointsPerProbability = (4 * params.scale) / Math.log(10)
  const { shrinkMaps, maxOffset, newMapRd } = params.maps

  const maps: Record<MapId, MapStrength> = {}
  for (const [map, sum] of sums) {
    const raw =
      (sum.r / sum.w - overallMean) * pointsPerProbability * (sum.w / (sum.w + shrinkMaps))
    const offset = Math.max(-maxOffset, Math.min(maxOffset, raw))
    // A played map never reads as n = 0 (the mark of a map with no data or an unplayed ban).
    const n = Math.max(1, Math.round(sum.w))
    maps[map] = { offset: Math.round(offset * 10) / 10, rd: round1(mapRd(sum.w, params)), n }
  }
  if (counted.length >= params.maps.unplayedMinMaps) {
    for (const map of pool) {
      if (!maps[map]) maps[map] = { offset: -params.maps.unplayedPenalty, rd: newMapRd, n: 0 }
    }
  }
  return { maps, weight: total, counted: counted.length }
}

/** How much a map's round score adds to its weight, as in a rating update (1 = average margin). */
export function roundMargin(row: HistoryMap, params: ModelParams): number {
  const diff = Math.min(Math.abs(row.won - row.lost), 13)
  return 1 + params.update.roundDiffWeight * (diff / 13 - 0.5)
}

/**
 * Form since the VRS standings date: the rating change the team's maps after `since` (the
 * standings date itself may already be in the VRS points) up to `asOf` (inclusive) would have made, in date order, each against the opponent's VRS prior (an opponent
 * missing from the standings counts as `unrankedPoints`): `formK` × (result − expected), × the
 * round margin when `roundMargin` is on. 0 without `formK`.
 */
export function formDelta(
  rows: readonly HistoryMap[],
  team: { vrsPoints: number },
  since: string,
  asOf: string,
  params: ModelParams,
): number {
  const build = params.ratingBuild
  if (!build?.formK) return 0
  const rated = (points: number) =>
    priorRating({ vrsPoints: points, tier1Series: 1e9 }, params).rating
  const start = rated(team.vrsPoints)
  let rating = start
  const maps = rows
    .filter((row) => row.date > since && row.date <= asOf)
    .sort((a, b) => a.date.localeCompare(b.date))
  for (const row of maps) {
    const opponent = rated(row.opponentVrs?.points ?? build.unrankedPoints)
    const expected = winProbability(rating - opponent, 0, params.scale)
    const score = row.won > row.lost ? 1 : 0
    const margin = build.roundMargin ? roundMargin(row, params) : 1
    rating += build.formK * (score - expected) * margin
  }
  return rating - start
}

/** The cold-start penalty for a team with `tier1Series` series (0 when it is not cold-start). */
export function coldStartPenalty(tier1Series: number, params: ModelParams): number {
  const penalty = params.ratingBuild?.coldStartPenalty ?? 0
  return tier1Series < params.prior.coldStartSeries ? penalty : 0
}

const round1 = (value: number) => Math.round(value * 10) / 10
