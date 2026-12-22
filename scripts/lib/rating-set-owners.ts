/**
 * Which event each rating set belongs to (data/ratings/owners.json). A set's files hold one event's
 * ratings and its pages keep reading them after it ends, so only that event may write them: another
 * event on the same model version needs a version with its own `ratingSet`.
 */
import { existsSync } from 'node:fs'
import { RatingSetOwners } from '../../data/schemas/index.ts'
import { readJson, repoPath, writeJson } from './files.ts'

const ownersPath = () => repoPath('data/ratings/owners.json')

export function loadRatingSetOwners(): Record<string, string> {
  return existsSync(ownersPath()) ? readJson(ownersPath(), RatingSetOwners).sets : {}
}

/** Why `eventId` may not write a rating set, or undefined when it may. Pure. */
export function ownerProblem(
  owners: Readonly<Record<string, string>>,
  set: string,
  eventId: string,
): string | undefined {
  const owner = owners[set]
  if (owner === undefined) {
    return `rating set ${set} has no owner in data/ratings/owners.json (run build-ratings.ts ${eventId})`
  }
  if (owner === eventId) return undefined
  return `rating set ${set} belongs to ${owner}; ${eventId} needs a model version with its own ratingSet (docs/model.md)`
}

/** Throws unless every set belongs to the event. Call before anything is written. */
export function assertOwnRatingSets(eventId: string, sets: Iterable<string>): void {
  const owners = loadRatingSetOwners()
  for (const set of sets) {
    const problem = ownerProblem(owners, set, eventId)
    if (problem) throw new Error(problem)
  }
}

/**
 * Gives the event every set nobody owns yet. Throws, writing nothing, when one belongs to another
 * event, or when an unowned set already has ratings (its owner is unknown).
 */
export function claimRatingSets(
  eventId: string,
  sets: Iterable<string>,
  hasRatings: (set: string) => boolean,
): void {
  const owners = { ...loadRatingSetOwners() }
  let claimed = false
  for (const set of sets) {
    if (owners[set] === undefined && !hasRatings(set)) {
      owners[set] = eventId
      claimed = true
    }
    const problem = ownerProblem(owners, set, eventId)
    if (problem) throw new Error(problem)
  }
  if (claimed) writeJson(ownersPath(), RatingSetOwners, { schemaVersion: 1, sets: owners })
}
