import type { ModelParams, Modifier, Ratings, TeamRating } from '../../data/schemas/model.ts'
import type { MatchResult } from '../../data/schemas/results.ts'
import { catchUpRatings } from './catch-up.ts'

/** How far one saved ratings file is from the same point replayed from the prior. */
export interface ChainCheck {
  asOf: string
  /** Largest absolute difference over every rating, rd, map offset, map rd and map count. */
  maxDiff: number
  /** Where the largest difference is (team and field), or why the point cannot be compared. */
  where: string
}

/**
 * Replays a named rating set from its prior through each saved history file in order: every file
 * gets the results it lists in `applied` that the point before it had not, with the modifiers
 * active on its own day (as the poller applied them), and is compared with what was saved. A set
 * whose history is reproducible gives `maxDiff` 0 everywhere (updates round to 0.1 per match).
 * Pure: `history` is oldest first.
 */
export function checkChain(
  prior: Ratings,
  history: readonly Ratings[],
  results: readonly MatchResult[],
  params: ModelParams,
  modifiers: readonly Modifier[],
): ChainCheck[] {
  const byId = new Map(results.map((match) => [match.id, match]))
  let replayed: Ratings = { ...prior, applied: [] }
  return history.map((saved) => {
    const done = new Set(replayed.applied ?? [])
    const missing = (saved.applied ?? []).filter((id) => !byId.has(id))
    if (missing.length > 0) {
      return {
        asOf: saved.asOf,
        maxDiff: Number.POSITIVE_INFINITY,
        where: `unknown result ${missing[0]}`,
      }
    }
    const added = (saved.applied ?? []).filter((id) => !done.has(id)).map((id) => byId.get(id))
    replayed = catchUpRatings(
      replayed,
      added.filter((match): match is MatchResult => match !== undefined),
      params,
      modifiers,
      saved.asOf,
    )
    return { asOf: saved.asOf, ...compareRatings(replayed, saved) }
  })
}

/** The largest difference between two ratings files' teams, and where it is. */
export function compareRatings(a: Ratings, b: Ratings): { maxDiff: number; where: string } {
  let maxDiff = 0
  let where = ''
  const note = (diff: number, at: string) => {
    if (diff > maxDiff) {
      maxDiff = diff
      where = at
    }
  }
  const ids = new Set([...Object.keys(a.teams), ...Object.keys(b.teams)])
  for (const id of ids) {
    const x = a.teams[id]
    const y = b.teams[id]
    if (!x || !y) return { maxDiff: Number.POSITIVE_INFINITY, where: `${id} missing on one side` }
    note(Math.abs(x.rating - y.rating), `${id} rating`)
    note(Math.abs(x.rd - y.rd), `${id} rd`)
    for (const map of new Set([...Object.keys(x.maps), ...Object.keys(y.maps)])) {
      const p = x.maps[map as keyof TeamRating['maps']]
      const q = y.maps[map as keyof TeamRating['maps']]
      if (!p || !q)
        return { maxDiff: Number.POSITIVE_INFINITY, where: `${id} ${map} missing on one side` }
      note(Math.abs(p.offset - q.offset), `${id} ${map} offset`)
      note(Math.abs(p.rd - q.rd), `${id} ${map} rd`)
      note(Math.abs(p.n - q.n), `${id} ${map} n`)
    }
  }
  return { maxDiff, where }
}

/** Marks a replayed history point: what it was rebuilt from, and when (Ratings `replay`). */
export interface ReplayMarker {
  source: string
  model: string
  madeAt: string
}

/**
 * The history points a named set never saved because it started mid-event: the prior, dated
 * `priorAsOf`, then one point per poll that logged results in `ids` (the results the set's first
 * saved point applied at once, in that order), dated when the poll logged them (`loggedAt`).
 * Results logged in the same poll share one point, as the poller applies them. Each point carries
 * the `applied` list up to it and `replay`. Throws when a result has no log time or the times go
 * backwards, so the points sort in the order they were applied. Pure.
 */
export function earlierPoints(
  prior: Ratings,
  priorAsOf: string,
  ids: readonly string[],
  results: readonly MatchResult[],
  loggedAt: ReadonlyMap<string, string>,
  params: ModelParams,
  modifiers: readonly Modifier[],
  replay: ReplayMarker,
): Ratings[] {
  const byId = new Map(results.map((match) => [match.id, match]))
  const polls: Array<{ asOf: string; matches: MatchResult[] }> = []
  let previous = priorAsOf
  for (const id of ids) {
    const match = byId.get(id)
    if (!match) throw new Error(`Result ${id} is not in results.json`)
    const asOf = loggedAt.get(id)
    if (!asOf) throw new Error(`No log time for result ${id}`)
    const poll = polls.at(-1)
    if (poll && poll.asOf === asOf) {
      poll.matches.push(match)
      continue
    }
    if (asOf <= previous) throw new Error(`Log time of ${id} (${asOf}) is not after ${previous}`)
    polls.push({ asOf, matches: [match] })
    previous = asOf
  }
  const start: Ratings = {
    schemaVersion: 1,
    asOf: priorAsOf,
    reason: 'prior (replay)',
    teams: prior.teams,
    applied: [],
    replay,
  }
  const points: Ratings[] = [start]
  let last = start
  for (const poll of polls) {
    const next = catchUpRatings(last, poll.matches, params, modifiers, poll.asOf)
    const reason =
      poll.matches.length === 1
        ? `log-result ${poll.matches[0]?.id}`
        : `log-result ${poll.matches.length} results`
    last = { ...next, reason: `${reason} (replay)`, replay }
    points.push(last)
  }
  return points
}
