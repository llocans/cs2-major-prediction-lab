/**
 * Ratings files per rating set. The default set (v0.1, v0.2) is data/ratings/current.json with
 * data/ratings/history/; a named set lives in data/ratings/sets/<set>/ with prior.json (its
 * pre-event build), current.json and history/ (docs/model.md, "Model versions").
 */
import { existsSync } from 'node:fs'
import { type ModelParams, Ratings } from '../../data/schemas/index.ts'
import { DEFAULT_RATING_SET, ratingSetOf } from '../../engine/model-version.ts'
import { readJson, repoPath, writeJson } from './files.ts'

export interface RatingSetPaths {
  current: string
  historyDir: string
  /** Named sets only: the pre-event build every result is applied to. */
  prior?: string
}

export function ratingSetPaths(set: string = DEFAULT_RATING_SET): RatingSetPaths {
  if (set === DEFAULT_RATING_SET) {
    return {
      current: repoPath('data/ratings/current.json'),
      historyDir: repoPath('data/ratings/history'),
    }
  }
  const dir = repoPath('data/ratings/sets', set)
  return {
    current: `${dir}/current.json`,
    historyDir: `${dir}/history`,
    prior: `${dir}/prior.json`,
  }
}

export function loadRatings(set: string = DEFAULT_RATING_SET): Ratings {
  const { current } = ratingSetPaths(set)
  if (!existsSync(current)) {
    const build =
      set === DEFAULT_RATING_SET
        ? 'node scripts/build-ratings.ts <event>'
        : 'node scripts/build-ratings.ts <event> --model <a version in this set>'
    throw new Error(`Ratings for set "${set}" are missing (${current}). Run ${build} first.`)
  }
  return readJson(current, Ratings)
}

/** The ratings a model version reads (its rating set's current.json). */
export function loadRatingsFor(params: ModelParams): Ratings {
  return loadRatings(ratingSetOf(params))
}

/** Writes the set's current.json and an immutable copy in its history/ named by asOf. */
export function saveRatings(ratings: Ratings, set: string = DEFAULT_RATING_SET): void {
  const { current } = ratingSetPaths(set)
  writeJson(current, Ratings, ratings)
  writeJson(ratingsHistoryPath(ratings.asOf, set), Ratings, ratings, { exclusive: true })
}

/** The history file of the ratings saved at `asOf` (a snapshot's `ratingsAsOf`) in a set. */
export function ratingsHistoryPath(asOf: string, set: string = DEFAULT_RATING_SET): string {
  return `${ratingSetPaths(set).historyDir}/${asOf.replaceAll(/[:.]/g, '-')}.json`
}

/** A named set's pre-event build. Throws for the default set, which has none. */
export function loadPrior(set: string): Ratings {
  const { prior } = ratingSetPaths(set)
  if (!prior) throw new Error('The default rating set has no prior.json')
  if (!existsSync(prior)) {
    throw new Error(
      `Rating set "${set}" has no prior.json. Run node scripts/build-ratings.ts first.`,
    )
  }
  return readJson(prior, Ratings)
}

export function savePrior(set: string, ratings: Ratings): void {
  const { prior } = ratingSetPaths(set)
  if (!prior) throw new Error('The default rating set has no prior.json')
  writeJson(prior, Ratings, ratings)
}
