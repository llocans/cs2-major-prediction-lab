import type { Ratings, TeamRating } from '../../data/schemas/model.ts'

/**
 * A team's starting rating at a new event carried over from another rating set's last ratings
 * (`params.ratingStart.carryFrom`): rating, uncertainty and map offsets as they ended there.
 * Undefined for a team that set never rated: it gets a normal prior. Pure.
 */
export function carriedRating(
  source: Ratings,
  set: string,
  teamId: string,
): TeamRating | undefined {
  const rating = source.teams[teamId]
  if (!rating) return undefined
  const asOf = source.asOf.slice(0, 10)
  return {
    ...rating,
    sources: [
      ...rating.sources,
      { name: `Carried over from rating set ${set}, ${asOf}`, retrievedAt: asOf },
    ],
  }
}
