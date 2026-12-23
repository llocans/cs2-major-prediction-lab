/**
 * When an event is checked (docs/event-blueprint.md, "Calendar"): daily from 14 days before the start
 * (Valve's seeding list comes out in those days), and every morning and evening from 3 days before
 * until its last day. Pure.
 */
const DAY = 86_400_000
const HOUR = 3_600_000
/** Hours (UTC): before a day's first match, and after the evening news run. */
export const MORNING = 6
export const EVENING = 18
/** The event's first prediction is saved from this hour (UTC) the day before, after the last check. */
export const FIRST_SNAPSHOT_HOUR = 20
export const FIRST_CHECK_DAYS = 14
/** Days before the start from which an event may go live. */
export const START_FROM_DAYS = 7
export const TWICE_FROM_DAYS = 3

export interface EventSpan {
  start: string
  end: string
}

/** First and last day over an event's stages. */
export function eventSpan(stages: ReadonlyArray<EventSpan>): EventSpan {
  const starts = stages.map((s) => s.start).sort()
  const ends = stages.map((s) => s.end).sort()
  const [start, end] = [starts[0], ends.at(-1)]
  if (!start || !end) throw new Error('an event without stages')
  return { start, end }
}

/** Whole days from `now` (UTC day) to the start; negative once it has begun. */
export const daysTo = (start: string, now: Date) =>
  Math.round((Date.parse(start) - Date.parse(now.toISOString().slice(0, 10))) / DAY)

/** The latest check that should have run by `now`, or undefined when none is due yet or any more. */
export function lastDueCheck(span: EventSpan, now: Date): Date | undefined {
  const start = Date.parse(span.start)
  const end = Date.parse(span.end)
  if (now.getTime() >= end + DAY) return undefined
  const times: number[] = []
  for (let day = start - FIRST_CHECK_DAYS * DAY; day <= end; day += DAY) {
    times.push(day + MORNING * HOUR)
    if (day >= start - TWICE_FROM_DAYS * DAY) times.push(day + EVENING * HOUR)
  }
  const due = times.filter((time) => time <= now.getTime()).at(-1)
  return due === undefined ? undefined : new Date(due)
}

/** From when the event's first prediction may be saved (before that only `lastChance` saves it). */
export const firstSnapshotFrom = (start: string) =>
  new Date(Date.parse(start) - DAY + FIRST_SNAPSHOT_HOUR * HOUR)
