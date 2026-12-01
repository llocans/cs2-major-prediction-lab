/**
 * "Is a match live?" for the merge step of a poller PR (`scripts/merge-window.ts`). The rule
 * (`docs/automation.md`, "Merging"): a PR that changes the poller merges while no match is live or
 * about to start, or, since 2026-12-01 (user), during a live match when it cannot change what a
 * running check logs. Pure: the script passes in the stage pages' matches and the time.
 */

/** A match as the stage page lists it. */
export interface ListedMatch {
  stageId: string
  opponent1: string
  opponent2: string
  /** Kickoff in UTC (ISO), when the page lists one. */
  startsAt?: string
  finished: boolean
}

export interface MergeWindow {
  /** No match is live, none starts within `soonMinutes`. */
  safe: boolean
  /** Started, not finished on the page, kicked off less than `staleHours` ago. */
  live: ListedMatch[]
  /** Starts within `soonMinutes`. */
  soon: ListedMatch[]
  /** The next kickoff after now among unfinished matches, if any. */
  next?: ListedMatch
}

/**
 * A poller check runs every 15 minutes and picks up main at its start, so a merge just before a
 * kickoff is live for the match's first check: a match this close counts as live.
 */
export const SOON_MINUTES = 20
/**
 * A started match the page has not marked finished after this long is a page left behind (or a
 * postponed match), not a live one. A Bo5 final runs about 5 hours.
 */
export const STALE_HOURS = 8

const MINUTE = 60_000

export function mergeWindow(
  matches: ListedMatch[],
  now: Date,
  options: { soonMinutes?: number; staleHours?: number } = {},
): MergeWindow {
  const soonMs = (options.soonMinutes ?? SOON_MINUTES) * MINUTE
  const staleMs = (options.staleHours ?? STALE_HOURS) * 60 * MINUTE
  const t = now.getTime()
  const open = matches.filter(
    (m): m is ListedMatch & { startsAt: string } => !m.finished && m.startsAt !== undefined,
  )
  const live = open.filter((m) => {
    const start = Date.parse(m.startsAt)
    return start <= t && t - start < staleMs
  })
  const upcoming = open
    .filter((m) => Date.parse(m.startsAt) > t)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
  const soon = upcoming.filter((m) => Date.parse(m.startsAt) - t <= soonMs)
  return { safe: live.length === 0 && soon.length === 0, live, soon, next: upcoming[0] }
}

/** Stages whose dates (YYYY-MM-DD, UTC) are within a day of `now`: the ones that can have matches. */
export function stagesNear<T extends { start: string; end: string }>(stages: T[], now: Date): T[] {
  const day = 86_400_000
  const t = now.getTime()
  return stages.filter((s) => t >= Date.parse(s.start) - day && t <= Date.parse(s.end) + 2 * day)
}
