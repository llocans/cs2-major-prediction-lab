/**
 * The order and labels the event switcher, the phone menu and the banner use (canvas
 * `NavSwitcher`): live first, then upcoming by start date, then finished, newest first.
 */
import type { EventSummary } from './event-summary.ts'

export interface EventGroup {
  label: 'Live' | 'Upcoming' | 'Finished'
  events: EventSummary[]
}

export function groupEvents(events: readonly EventSummary[]): EventGroup[] {
  const by = (status: EventSummary['status']) => events.filter((e) => e.status === status)
  const groups: EventGroup[] = [
    { label: 'Live', events: by('live').sort((a, b) => a.start.localeCompare(b.start)) },
    { label: 'Upcoming', events: by('upcoming').sort((a, b) => a.start.localeCompare(b.start)) },
    { label: 'Finished', events: by('finished').sort((a, b) => b.start.localeCompare(a.start)) },
  ]
  return groups.filter((group) => group.events.length > 0)
}

const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })
const day = (iso: string) => Number(iso.slice(8, 10))
const month = (iso: string) => MONTH.format(new Date(`${iso}T12:00:00Z`))

/** "Jan 14": the style of `dateRange`, for one day. */
export const monthDay = (iso: string) => `${month(iso)} ${day(iso)}`

/** "Nov 24 – Dec 13", "Jan 14–24" (one month), with the year only when the two differ. */
export function dateRange(start: string, end: string): string {
  const year = (iso: string) => iso.slice(0, 4)
  if (year(start) !== year(end)) {
    return `${month(start)} ${day(start)}, ${year(start)} – ${month(end)} ${day(end)}, ${year(end)}`
  }
  if (start.slice(0, 7) === end.slice(0, 7)) return `${month(start)} ${day(start)}–${day(end)}`
  return `${month(start)} ${day(start)} – ${month(end)} ${day(end)}`
}

/** Whole days from `today` to `start` (both YYYY-MM-DD). */
export function daysUntil(start: string, today: string): number {
  return Math.round((Date.parse(start) - Date.parse(today)) / 86_400_000)
}

/** "in 33 days", "tomorrow", "today". */
export function countdown(start: string, today: string): string {
  const days = daysUntil(start, today)
  if (days <= 0) return 'today'
  if (days === 1) return 'tomorrow'
  return `in ${days} days`
}

/** The event the home page leads with: the live one, else the next to start, else the latest. */
export function heroEvent(events: readonly EventSummary[]): EventSummary | undefined {
  const [first] = groupEvents(events)
  return first?.events[0]
}

/**
 * An event's plain banner, before it has art (design.md, "Images"): its colour at 14% over the dark
 * banner ground (#0e0f12), as a hex colour so the UI audit can measure text contrast on it.
 */
export function plainBanner(colour: string): string {
  const channel = (hex: string, i: number) => Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16)
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(0.14 * channel(colour, i) + 0.86 * channel('#0e0f12', i))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}
