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

/**
 * The part that made a pick: the layer from which on the picked side's chance stays at least
 * `minEdge` above the market. Earlier layers are the model's base view; a later one is the
 * extra reason. Undefined when even the full model does not clear the edge (no pick).
 */
export function pickReason(
  chances: GapChances,
  pickIsA: boolean,
  marketPick: number,
  minEdge: number,
): GapLayer | undefined {
  const clears = (layer: GapLayer) => {
    const p = pickIsA ? chances[layer] : 1 - chances[layer]
    // The same tolerance as the pick rule (market-picks.ts).
    return p - marketPick >= minEdge - 1e-9
  }
  let reason: GapLayer | undefined
  for (const layer of GAP_LAYERS) {
    if (!clears(layer)) reason = undefined
    else reason ??= layer
  }
  return reason
}
