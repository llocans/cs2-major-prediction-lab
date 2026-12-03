import type { MapId, MatchFormat } from '../data/schemas/common.ts'
import type { ModelParams, Modifier, Ratings, TeamRating } from '../data/schemas/model.ts'
import type { TeamVetoStats } from '../data/schemas/team-stats.ts'
import { buildMatchModel } from './match-model.ts'
import { seriesWinChance, type VetoRules } from './series.ts'

/**
 * Where a match prediction comes from: the model's chance for teamA rebuilt in layers, each adding
 * one part of the model to the one before (docs/model.md, "Why the model differs from the market").
 * The last layer is the full model and equals the snapshot's chance.
 */
export const GAP_LAYERS = ['rating', 'results', 'maps', 'news'] as const
export type GapLayer = (typeof GAP_LAYERS)[number]

/** Chance for teamA after each layer, cumulative. */
export type GapChances = Record<GapLayer, number>

export interface GapInputs {
  /** The ratings the prediction was made from (the snapshot's `ratingsAsOf`). */
  ratings: Ratings
  /** Each team's rating before the event's first result (only `rating` is read). */
  preEvent: Readonly<Record<string, Pick<TeamRating, 'rating'>>>
  modifiers: readonly Modifier[]
  params: ModelParams
  mapPool: readonly MapId[]
  veto: VetoRules
  /** The day the prediction was made: decides which modifiers were active. */
  today: string
  vetoStats?: Readonly<Record<string, TeamVetoStats>>
}

/** Every map offset set to 0 (rd and sample size kept): the team is equally strong on every map. */
function flatMaps(rating: TeamRating): TeamRating {
  const maps = Object.fromEntries(
    Object.entries(rating.maps).map(([map, strength]) => [map, { ...strength, offset: 0 }]),
  )
  return { ...rating, maps }
}

function withTeams(
  ratings: Ratings,
  change: (teamId: string, rating: TeamRating) => TeamRating,
): Ratings {
  const teams = Object.fromEntries(
    Object.entries(ratings.teams).map(([id, rating]) => [id, change(id, rating)]),
  )
  return { ...ratings, teams }
}

/**
 * The model's chance for `teamA` (the higher seed, as in the snapshot) after each layer:
 * - rating: the pre-event rating only (VRS, form, cold start), all maps equal, no modifiers;
 * - results: plus this event's results (the rating at prediction time);
 * - maps: plus the map offsets, so the veto and the maps it leads to count;
 * - news: plus the active modifiers. This is the full model.
 * Uncertainty (rd) is the one at prediction time in every layer, so only the means change.
 */
export function gapChances(
  teamA: string,
  teamB: string,
  format: MatchFormat,
  inputs: GapInputs,
): GapChances {
  const { ratings, preEvent, modifiers, params, mapPool, veto, today, vetoStats } = inputs
  for (const team of [teamA, teamB]) {
    if (!preEvent[team]) throw new Error(`No pre-event rating for team "${team}"`)
  }
  const chance = (r: Ratings, mods: readonly Modifier[]) =>
    seriesWinChance(
      teamA,
      teamB,
      format,
      buildMatchModel(r, mods, params, mapPool, today, vetoStats),
      veto,
    )
  const flat = withTeams(ratings, (_id, rating) => flatMaps(rating))
  const preFlat = withTeams(flat, (id, rating) => ({
    ...rating,
    rating: preEvent[id]?.rating ?? rating.rating,
  }))
  return {
    rating: chance(preFlat, []),
    results: chance(flat, []),
    maps: chance(ratings, []),
    news: chance(ratings, modifiers),
  }
}

/** Parts smaller than this (probability units) are not shown as a reason. */
export const MIN_REASON = 0.03

export interface GapTerm {
  part: GapLayer
  /** Points this part adds to the pick's gap over the market (negative: works against it). */
  value: number
}

/**
 * The gap between model and market for the picked side, split into its four parts. They add up to
 * the gap exactly: the pre-event rating against the market, then what results, maps and news each
 * add on top.
 */
export function gapTerms(chances: GapChances, pickIsA: boolean, marketPick: number): GapTerm[] {
  const p = (layer: GapLayer) => (pickIsA ? chances[layer] : 1 - chances[layer])
  return [
    { part: 'rating', value: p('rating') - marketPick },
    { part: 'results', value: p('results') - p('rating') },
    { part: 'maps', value: p('maps') - p('results') },
    { part: 'news', value: p('news') - p('maps') },
  ]
}

/**
 * The reasons worth showing: parts that add at least `MIN_REASON` toward the pick, strongest
 * first, and parts that take at least as much away, largest first. The strongest part that adds
 * anything is always shown (it is `pickReason`), even when every part is under `MIN_REASON`.
 */
export function reasonTags(terms: readonly GapTerm[]): { pros: GapTerm[]; cons: GapTerm[] } {
  const tolerance = 1e-9
  const toward = terms.filter((t) => t.value > 0).sort((a, b) => b.value - a.value)
  const big = toward.filter((t) => t.value >= MIN_REASON - tolerance)
  return {
    pros: big.length > 0 ? big : toward.slice(0, 1),
    cons: terms.filter((t) => t.value <= -MIN_REASON + tolerance).sort((a, b) => a.value - b.value),
  }
}

/**
 * The part that made a pick: the one that adds the most to its gap over the market. Undefined when
 * no part adds anything (no gap toward the pick).
 */
export function pickReason(
  chances: GapChances,
  pickIsA: boolean,
  marketPick: number,
): GapLayer | undefined {
  const [strongest] = [...gapTerms(chances, pickIsA, marketPick)].sort((a, b) => b.value - a.value)
  return strongest && strongest.value > 0 ? strongest.part : undefined
}
