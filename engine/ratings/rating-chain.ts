import type { ModelParams, Ratings } from '../../data/schemas/model.ts'
import { ratingSetOf } from '../model-version.ts'

/**
 * A rating set that carries on from another (`ratingStart.carryFrom`) holds only its own event's
 * teams. These follow that line back, so the site's list of all teams keeps the ones not at the
 * latest event, on their last rating. Pure.
 */

/** The sets a version's ratings come from, oldest first, its own last. */
export function ratingSetChain(params: ModelParams, all: readonly ModelParams[]): string[] {
  const chain: string[] = []
  let current: ModelParams | undefined = params
  while (current) {
    const set = ratingSetOf(current)
    if (chain.includes(set)) throw new Error(`Rating set ${set} carries over from itself`)
    chain.unshift(set)
    const from: string | undefined = current.ratingStart?.carryFrom
    if (!from) break
    current = all.find((p) => ratingSetOf(p) === from)
    if (!current) throw new Error(`No model version for rating set ${from}`)
  }
  return chain
}

/** The newest set's ratings, with every team only an earlier set rated added. Oldest set first. */
export function mergeRatingChain(sets: readonly Ratings[]): Ratings {
  const newest = sets.at(-1)
  if (!newest) throw new Error('No rating sets to merge')
  return { ...newest, teams: Object.assign({}, ...sets.map((s) => s.teams)) }
}
