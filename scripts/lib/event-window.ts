/** Days before a stage starts that the cloud poller's chain stays alive, so it is running on day one. */
export const LEAD_DAYS = 3
/** Days after a stage ends that the chain stays alive (late Liquipedia edits, stage advance). */
export const TRAIL_DAYS = 1

const DAY = 86_400_000

/**
 * True while any stage of the event is within its keep-alive window: from LEAD_DAYS before its start
 * to TRAIL_DAYS after its end (dates are YYYY-MM-DD, compared in UTC). Gaps between stages shorter
 * than LEAD_DAYS + TRAIL_DAYS are therefore covered, so the chain runs from before the first stage
 * to after the last one without depending on GitHub's schedule.
 */
export function isEventWindowOpen(
  stages: ReadonlyArray<{ start: string; end: string }>,
  today: string,
  trailDays = TRAIL_DAYS,
): boolean {
  const now = Date.parse(today)
  return stages.some(
    (stage) =>
      now >= Date.parse(stage.start) - LEAD_DAYS * DAY &&
      now <= Date.parse(stage.end) + trailDays * DAY,
  )
}

export interface EventDates {
  id: string
  stages: ReadonlyArray<{ start: string; end: string }>
}

/**
 * The event the poller follows on `today`: the one whose keep-alive window is open, its end
 * extended to `trailDays` after a stage (the poller passes LATE_DAYS, so a stage still unfinished
 * and polled late keeps its event). If two windows overlap, the one with a stage running today wins,
 * then the one whose next stage starts first. Undefined when no window is open (the poller then has
 * nothing to do).
 */
export function activeEvent(
  events: readonly EventDates[],
  today: string,
  trailDays = TRAIL_DAYS,
): string | undefined {
  const open = events.filter((event) => isEventWindowOpen(event.stages, today, trailDays))
  const running = (event: EventDates) =>
    event.stages.some((stage) => stage.start <= today && today <= stage.end)
  const nextStart = (event: EventDates) =>
    event.stages
      .map((stage) => stage.start)
      .filter((start) => start >= today)
      .sort()[0] ?? '9999-12-31'
  return [...open].sort(
    (a, b) => Number(running(b)) - Number(running(a)) || nextStart(a).localeCompare(nextStart(b)),
  )[0]?.id
}

/**
 * The months (1-12) in which an event's keep-alive window is open on some day: the poll workflow's
 * starters must fire in each of them (`.github/workflows/poll.yml`, checked by a test).
 */
export function windowMonths(stages: ReadonlyArray<{ start: string; end: string }>): number[] {
  const months = new Set<number>()
  for (const stage of stages) {
    const from = Date.parse(stage.start) - LEAD_DAYS * DAY
    const to = Date.parse(stage.end) + TRAIL_DAYS * DAY
    for (let t = from; t <= to; t += DAY) months.add(new Date(t).getUTCMonth() + 1)
  }
  return [...months].sort((a, b) => a - b)
}
