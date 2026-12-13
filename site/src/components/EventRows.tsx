import { dateInZone } from '../../../engine/event-status.ts'
import { countdown, dateRange, groupEvents } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { eventHref } from '../lib/router.ts'

const visitorToday = () => dateInZone(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone)

/**
 * Every event as a row, grouped live / upcoming / finished (the event switcher and the phone
 * menu). Live events get a red dot, the others their event colour; the open event a tick.
 */
export function EventRows(props: {
  events: readonly EventSummary[]
  openEventId?: string
  /** Inset rows in a floating panel; flush rows in the phone menu. */
  inset?: boolean
}) {
  const { events, openEventId, inset = true } = props
  const today = visitorToday()
  const pad = inset ? 'px-4' : 'px-0'
  return (
    <>
      {groupEvents(events).map((group) => (
        <div key={group.label}>
          <p className={`${pad} pt-3.5 pb-1 text-xs uppercase tracking-wider text-ink-4`}>
            {group.label}
          </p>
          {group.events.map((event) => {
            const open = event.id === openEventId
            return (
              <a
                key={event.id}
                href={eventHref(event.id, { tab: 'overview' })}
                aria-current={open ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-md py-2.5 ${pad} hover:bg-paper-3 ${open && inset ? 'bg-paper-3' : ''}`}
              >
                {event.status === 'live' ? (
                  <span
                    className="h-[7px] w-[7px] shrink-0 rounded-full bg-live"
                    aria-hidden="true"
                  />
                ) : (
                  <span
                    className="h-[30px] w-[3px] shrink-0"
                    style={{ backgroundColor: event.look.colour }}
                    aria-hidden="true"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] ${open ? 'font-semibold' : 'font-medium'}`}>
                    {event.name}
                  </span>
                  <span className="num text-[13px] text-ink-3">
                    {event.location.city} · {dateRange(event.start, event.end)}
                  </span>
                </span>
                {event.status === 'upcoming' && (
                  <span className="num whitespace-nowrap text-xs text-ink-3">
                    {countdown(event.start, today)}
                  </span>
                )}
                {open && (
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    role="img"
                    aria-label="Open now"
                    fill="none"
                    className="shrink-0 stroke-accent"
                    strokeWidth="2"
                  >
                    <path d="M3 8.5l3 3 7-7" />
                  </svg>
                )}
              </a>
            )
          })}
        </div>
      ))}
    </>
  )
}
