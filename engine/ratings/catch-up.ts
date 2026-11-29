import type { ModelParams, Modifier, Ratings } from '../../data/schemas/model.ts'
import type { MatchResult } from '../../data/schemas/results.ts'
import { activeModifiers } from './modifiers.ts'
import { updateRatings } from './update.ts'

/**
 * Brings a named rating set up to date: applies, in order, every result it has not applied yet
 * (`ratings.applied`), with the modifiers active on each match day (as the live update does).
 * Results it already applied are skipped, so running it again changes nothing, and a set that
 * missed a poll catches up on the next one. Pure: returns a new Ratings object, or the input
 * itself when there is nothing new.
 */
export function catchUpRatings(
  ratings: Ratings,
  results: readonly MatchResult[],
  params: ModelParams,
  modifiers: readonly Modifier[],
  asOf: string,
): Ratings {
  const applied = new Set(ratings.applied ?? [])
  const pending = results.filter((match) => !applied.has(match.id))
  if (pending.length === 0) return ratings
  let next = ratings
  for (const match of pending) {
    const matchDay = (match.playedAt ?? asOf).slice(0, 10)
    next = updateRatings(
      next,
      {
        teamA: match.teamA,
        teamB: match.teamB,
        format: match.format,
        maps: match.maps.map((m) => ({ map: m.map, scoreA: m.scoreA, scoreB: m.scoreB })),
      },
      params,
      asOf,
      `log-result ${match.id}`,
      activeModifiers(modifiers, matchDay),
    )
  }
  const reason =
    pending.length === 1 ? next.reason : `log-result ${pending.length} results (catch-up)`
  return {
    ...next,
    reason,
    applied: [...(ratings.applied ?? []), ...pending.map((m) => m.id)],
  }
}
