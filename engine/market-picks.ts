import type { BookmakerOdds } from '../data/schemas/bookmaker-odds.ts'
import type { MatchFormat } from '../data/schemas/common.ts'
import type { MarketRule } from '../data/schemas/event-config.ts'
import type { EventGapParts } from '../data/schemas/gap-parts.ts'
import type { MatchResult } from '../data/schemas/results.ts'
import type { Confidence, Snapshot } from '../data/schemas/snapshot.ts'
import { LITTLE_DATA_NOTE } from './explain.ts'
import { GAP_LAYERS, type GapChances, type GapLayer, pickReason } from './gap-parts.ts'

/**
 * The model's picks against one bookmaker's prices: back a side when the model gives it at least
 * the stage's `minEdge` more than the margin-free market does. A fixed rule per stage (event
 * config `marketRule`), so the record is not hand-picked and a later change cannot rewrite it.
 * Benchmark only: the model never reads market odds.
 */

/** Margin-free chance that A wins from two decimal odds (each implied probability scaled to sum 1). */
export function marginFree(oddsA: number, oddsB: number): number {
  if (!(oddsA > 1 && oddsB > 1))
    throw new Error(`Decimal odds must be above 1 (got ${oddsA}, ${oddsB})`)
  const a = 1 / oddsA
  const b = 1 / oddsB
  return a / (a + b)
}

/**
 * Why a match has no pick: no odds logged, the edge is under the rule's `minEdge`, or (when the rule
 * says so) the model flags little tier-1 data for a team (it then pulls toward 50%, its known blind
 * spot), or the match was forfeited (a bet on it is not scored).
 */
export type SkipReason = 'no-odds' | 'small-edge' | 'little-data' | 'forfeit'

export interface MarketMatch {
  teamA: string
  teamB: string
  format: MatchFormat
  confidence: Confidence
  reason: string
  /** The model's chance for teamA, from the snapshot saved before the round. */
  modelA: number
  /** The market's margin-free chance for teamA, if odds were logged. */
  marketA?: number
  /** The side the model rates above the market, and by how much (probability units). */
  edge?: { team: string; value: number }
  pick?: string
  skip?: SkipReason
  /** Winner and score from the winner's side: rounds for one map, maps for a series. */
  result?: { winner: string; score: string }
  /** The model's chance for teamA layer by layer (`engine/gap-parts.ts`), when it was split. */
  parts?: GapChances
  /** The part that adds the most to the pick's gap (`pickReason`), when the prediction was split. */
  pickReason?: GapLayer
  /** Set once a picked match is played. */
  pickWon?: boolean
  /**
   * Profit from 1 unit on the pick at the market's margin-free odds (1 / market chance): odds − 1
   * when it won, −1 when it lost. Set once a picked match is played. Real odds pay a little less.
   */
  units?: number
}

export interface Tally {
  picks: number
  won: number
  lost: number
  pending: number
  /** Sum of `units` over played picks. */
  units: number
}

export interface MarketRound extends Tally {
  round: number
  /** The latest day the round's odds were read. */
  readOn?: string
  sources: string[]
  matches: MarketMatch[]
}

export interface MarketStage extends Tally {
  stageId: string
  rule: MarketRule
  rounds: MarketRound[]
  /** Picks by their main reason (the part that adds the most to the gap); picks whose prediction was not split are left out. */
  byReason: Array<{ reason: GapLayer } & Tally>
}

type OddsEntry = BookmakerOdds['entries'][number]
type GapEntry = EventGapParts['entries'][number]

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

/**
 * One price per match: every entry of `preferred` (odds read before the round), plus the
 * `fallback` entries (closing lines) for matches `preferred` does not have. The Market odds page
 * and the stage scoring use the same prices.
 */
export function displayOdds<
  T extends { stageId: string; round?: number; teamA: string; teamB: string },
>(preferred: readonly T[], fallback: readonly T[]): T[] {
  const key = (o: T) => `${o.stageId}|${o.round}|${pairKey(o.teamA, o.teamB)}`
  const have = new Set(preferred.map(key))
  return [...preferred, ...fallback.filter((o) => o.round !== undefined && !have.has(key(o)))]
}

/** A result's score from the winner's side: rounds for one map, maps for a series. */
export function seriesScore(result: MatchResult): string {
  if (result.forfeit) return 'W-FF'
  const winnerIsA = result.winner === result.teamA
  const given = result.forfeitedMaps ?? []
  if (result.format === 'bo1' || (result.maps.length === 1 && given.length === 0)) {
    const [map] = result.maps
    if (!map) return ''
    return winnerIsA ? `${map.scoreA}-${map.scoreB}` : `${map.scoreB}-${map.scoreA}`
  }
  const winsA =
    result.maps.filter((m) => m.scoreA > m.scoreB).length +
    given.filter((m) => m.winner === result.teamA).length
  const winsB = result.maps.length + given.length - winsA
  return winnerIsA ? `${winsA}-${winsB}` : `${winsB}-${winsA}`
}

/** The same score with `team`'s side first: "1-2", or "FF-W" for the team that forfeited. */
export function scoreFor(result: MatchResult, team: string): string {
  const score = seriesScore(result)
  return result.winner === team ? score : score.split('-').reverse().join('-')
}

function tally(matches: readonly MarketMatch[]): Tally {
  const picked = matches.filter((m) => m.pick !== undefined)
  return {
    picks: picked.length,
    won: picked.filter((m) => m.pickWon === true).length,
    lost: picked.filter((m) => m.pickWon === false).length,
    pending: picked.filter((m) => m.pickWon === undefined).length,
    units: picked.reduce((sum, m) => sum + (m.units ?? 0), 0),
  }
}

/** Every round of a stage that has logged odds, oldest first, with the stage totals. */
export function stageMarketPicks(
  stageId: string,
  rule: MarketRule,
  snapshots: readonly Snapshot[],
  odds: readonly OddsEntry[],
  results: readonly MatchResult[],
  /** Split predictions (`gap-parts.json`), to name each pick's main reason. */
  gapParts: readonly GapEntry[] = [],
): MarketStage {
  const stageOdds = odds.filter((o) => o.stageId === stageId)
  const rounds = snapshots
    .filter((s) => s.stageId === stageId && stageOdds.some((o) => o.round === s.beforeRound))
    .sort((a, b) => a.beforeRound - b.beforeRound)
    .map((snapshot): MarketRound => {
      const round = snapshot.beforeRound
      const roundOdds = stageOdds.filter((o) => o.round === round)
      const matches = snapshot.matches.map((prediction): MarketMatch => {
        const key = pairKey(prediction.teamA, prediction.teamB)
        const entry = roundOdds.find((o) => pairKey(o.teamA, o.teamB) === key)
        const result = results.find(
          (r) => r.stageId === stageId && r.round === round && pairKey(r.teamA, r.teamB) === key,
        )
        const split = gapParts.find(
          (g) =>
            g.stageId === stageId &&
            g.round === round &&
            g.modelVersion === snapshot.modelVersion &&
            g.teamA === prediction.teamA &&
            g.teamB === prediction.teamB,
        )
        const littleData = prediction.reason.includes(LITTLE_DATA_NOTE)
        const match: MarketMatch = {
          teamA: prediction.teamA,
          teamB: prediction.teamB,
          format: prediction.format,
          // Snapshots saved before 2026-11-24 could say medium for a little-data match; read them
          // with today's rule (explain.ts) so the page never shows a skipped match as confident.
          confidence: littleData ? 'low' : prediction.confidence,
          reason: prediction.reason,
          modelA: prediction.pA,
          ...(split ? { parts: split.chances } : {}),
          ...(result ? { result: { winner: result.winner, score: seriesScore(result) } } : {}),
        }
        if (!entry) return { ...match, skip: 'no-odds' }
        const marketA = entry.teamA === prediction.teamA ? entry.pA : 1 - entry.pA
        const edgeA = prediction.pA - marketA
        const edge = {
          team: edgeA >= 0 ? prediction.teamA : prediction.teamB,
          value: Math.abs(edgeA),
        }
        const priced = { ...match, marketA, edge }
        if (result?.forfeit) return { ...priced, skip: 'forfeit' }
        // A small tolerance so an edge that prints as 5.0 pp counts as 5 pp.
        if (edge.value < rule.minEdge - 1e-9) return { ...priced, skip: 'small-edge' }
        if (littleData && rule.skipLittleData) return { ...priced, skip: 'little-data' }
        const pickIsA = edge.team === prediction.teamA
        const marketPick = pickIsA ? marketA : 1 - marketA
        const reason = split && pickReason(split.chances, pickIsA, marketPick)
        const picked = { ...priced, pick: edge.team, ...(reason ? { pickReason: reason } : {}) }
        if (!result) return picked
        const pickWon = result.winner === edge.team
        return {
          ...picked,
          pickWon,
          units: pickWon ? 1 / marketPick - 1 : -1,
        }
      })
      const readOn = roundOdds
        .map((o) => o.source.retrievedAt)
        .sort()
        .at(-1)
      return {
        round,
        ...(readOn ? { readOn } : {}),
        sources: [...new Set(roundOdds.map((o) => o.source.name))],
        matches,
        ...tally(matches),
      }
    })
  const all = rounds.flatMap((r) => r.matches)
  const byReason = GAP_LAYERS.map((reason) => ({
    reason,
    ...tally(all.filter((m) => m.pickReason === reason)),
  })).filter((t) => t.picks > 0)
  return { stageId, rule, rounds, ...tally(all), byReason }
}
