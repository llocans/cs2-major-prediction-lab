import { dateInZone } from '../../../engine/event-status.ts'
import { highlights, lightEvent, teamName } from '../lib/data.ts'
import { countdown, dateRange } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { eventHref } from '../lib/router.ts'

export const visitorToday = () =>
  dateInZone(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone)

/** "32 teams", or "teams TBA" while an announced event has none. */
export const teams = (event: EventSummary) =>
  event.kind === 'announced' && event.teamCount === 0 ? 'teams TBA' : `${event.teamCount} teams`

/**
 * An upcoming event as a card (canvas `ArenaImgOperator`, `AllEvents`): an image band with the
 * event's mark and a countdown, then its full name, place, dates and team count.
 */
export function UpcomingCard({ event }: { event: EventSummary }) {
  return (
    <a
      href={eventHref(event.id, { tab: 'overview' })}
      className="block overflow-hidden rounded-md bg-paper-2 hover:bg-paper-3"
    >
      <div
        className="relative h-28 overflow-hidden bg-banner"
        style={{
          borderTop: `3px solid ${event.look.colour}`,
          backgroundColor: event.look.banner
            ? undefined
            : `color-mix(in srgb, ${event.look.colour} 14%, #0e0f12)`,
        }}
      >
        {event.look.banner && (
          <>
            <img
              src={`art/${event.look.banner}`}
              alt=""
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: event.look.bannerPosition ?? '50% 50%' }}
            />
            <div className="card-layer absolute inset-0" />
            <div className="grain absolute inset-0" />
          </>
        )}
        <div className="relative flex h-full flex-col-reverse items-start justify-between px-4 pt-3 pb-3.5">
          <span
            className="font-display text-[32px] font-extrabold uppercase leading-[0.9]"
            style={{ color: event.look.colour }}
          >
            {event.look.mark}
          </span>
          <span className="num rounded-sm bg-banner/65 px-[7px] py-0.5 text-xs text-banner-ink">
            {countdown(event.start, visitorToday())}
          </span>
        </div>
      </div>
      <div className="px-4 pt-3.5 pb-4">
        <p className="text-[15px] font-semibold leading-snug">{event.name}</p>
        <p className="num mt-1 text-[13px] text-ink-3">
          {event.location.city} · {dateRange(event.start, event.end)} · {teams(event)}
        </p>
      </div>
    </a>
  )
}

/** The model's record at an event: "favourite won 70 of 107 (65%)", or undefined if none scored. */
export function favouriteWon(eventId: string): string | undefined {
  const h = highlights.get(eventId)
  if (!h || h.scored === 0) return undefined
  return `${h.favouriteWon} of ${h.scored} (${Math.round((100 * h.favouriteWon) / h.scored)}%)`
}

/** A finished event as a row: its colour, name and facts, the winner and our record there. */
export function FinishedRow({ event, wide = false }: { event: EventSummary; wide?: boolean }) {
  const light = lightEvent(event.id)
  const winner = event.champion && light ? teamName(light, event.champion) : undefined
  const record = favouriteWon(event.id)
  return (
    <a
      href={eventHref(event.id, { tab: 'overview' })}
      className={`grid grid-cols-[3px_1fr_auto] items-center gap-x-3.5 gap-y-1 border-b border-rule py-3.5 hover:bg-paper-2 ${wide ? 'sm:grid-cols-[3px_1fr_10rem_13rem_auto]' : ''}`}
    >
      <span
        className="h-[30px] w-[3px] self-start sm:self-center"
        style={{ backgroundColor: event.look.colour }}
      />
      <span className="min-w-0">
        <span className="block font-medium">{event.name}</span>
        <span className="num text-[13px] text-ink-3">
          {event.location.city} · {dateRange(event.start, event.end)} · {teams(event)}
        </span>
      </span>
      {wide ? (
        <>
          <span className="col-start-2 row-start-2 sm:col-start-auto sm:row-start-auto">
            <span className="block text-xs uppercase tracking-wider text-ink-4">Winner</span>
            <span className="font-medium">{winner ?? 'TBA'}</span>
          </span>
          <span className="col-start-3 row-start-2 sm:col-start-auto sm:row-start-auto">
            <span className="block text-xs uppercase tracking-wider text-ink-4">
              Model's favourite won
            </span>
            <span className="num">{record ?? 'TBA'}</span>
          </span>
          <span className="col-start-3 row-start-1 text-sm text-ink-3 sm:col-start-auto sm:row-start-auto">
            Open →
          </span>
        </>
      ) : (
        <span className="text-right text-[13px] text-ink-3">
          {winner ? (
            <>
              Won by <span className="font-medium text-ink">{winner}</span>
            </>
          ) : (
            'TBA'
          )}
        </span>
      )}
    </a>
  )
}
