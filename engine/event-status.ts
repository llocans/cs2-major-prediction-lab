/**
 * Whether an event is upcoming, live or finished: from its dates and results, never typed by hand
 * (docs/visual-upgrade-plan.md, "Data and config"). Dates are YYYY-MM-DD in the event's time zone;
 * the caller passes today's date in that zone.
 */

export type EventStatus = 'upcoming' | 'live' | 'finished'

export interface EventStatusInput {
  /** First and last day of the event. */
  start: string
  end: string
  /** True once the event's last match is logged (e.g. the final), so it ends before its last day. */
  lastMatchPlayed?: boolean
}

export function eventStatus(event: EventStatusInput, today: string): EventStatus {
  if (today < event.start) return 'upcoming'
  if (event.lastMatchPlayed || today > event.end) return 'finished'
  return 'live'
}

/** A single-elimination bracket of `firstRoundMatches` pairs: how many matches it plays in all. */
export function bracketMatchCount(firstRoundMatches: number, thirdPlaceDecider: boolean): number {
  return 2 * firstRoundMatches - 1 + (thirdPlaceDecider ? 1 : 0)
}

/** Today's date (YYYY-MM-DD) in a time zone, e.g. the event's "Asia/Singapore". */
export function dateInZone(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now)
}

/**
 * The day whose news (modifiers) a page's simulation uses: today, but never past the event's last
 * day, so news from after a finished event never changes its pages.
 */
export function simulationDay(stages: ReadonlyArray<{ end: string }>, today: string): string {
  const end = stages.at(-1)?.end
  return end !== undefined && end < today ? end : today
}
