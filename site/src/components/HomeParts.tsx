import type { ReactNode } from 'react'
import { eventConfig, eventSummaries, highlights, lightEvent, teamName } from '../lib/data.ts'
import { countdown, dateRange, dayMonth, daysUntil, plainBanner } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { pct } from '../lib/format.ts'
import { type EventView, eventHref } from '../lib/router.ts'
import { SITE_ART } from '../lib/site-art.ts'
import { DragRow } from './DragRow.tsx'
import { visitorToday } from './EventCards.tsx'
import { EventName } from './EventName.tsx'
import { TeamLogo } from './TeamLogo.tsx'

/** The stage the latest snapshot is for: the page a live event's main button opens. */
export function liveStage(event: EventSummary): { label: string; view: EventView } | undefined {
  const stageId = highlights.get(event.id)?.latest?.stageId
  const stage = eventConfig(event.id)?.stages.find((s) => s.id === stageId)
  if (!stage) return undefined
  return stage.type === 'swiss'
    ? { label: `Open ${stage.name}`, view: { tab: 'stage', stageId: stage.id } }
    : { label: 'Open playoffs', view: { tab: 'playoffs' } }
}

/** Events by status, in the order the home page lists them. */
export function homeEvents() {
  const live = eventSummaries.filter((e) => e.status === 'live')
  const upcoming = eventSummaries
    .filter((e) => e.status === 'upcoming')
    .sort((a, b) => a.start.localeCompare(b.start))
  const finished = eventSummaries
    .filter((e) => e.status === 'finished')
    .sort((a, b) => b.start.localeCompare(a.start))
  return { live, upcoming, finished }
}

/**
 * The headline numbers on the home hero, all from saved data and added up over every event
 * (backtests left out, as on Track record): matches the model predicted before they were played,
 * and its confident calls (favourites at `CONFIDENT` or more) and how many of them won.
 */
export function headline() {
  const lights = eventSummaries
    .filter((e) => !e.backtest)
    .flatMap((e) => {
      const h = highlights.get(e.id)
      return h && h.scored > 0 ? [h] : []
    })
  const sum = (f: (h: (typeof lights)[number]) => number) => lights.reduce((n, h) => n + f(h), 0)
  return {
    scored: sum((h) => h.scored),
    confident: {
      matches: sum((h) => h.confident.matches),
      won: sum((h) => h.confident.won),
      pSum: sum((h) => h.confident.pSum),
    },
  }
}

/** The operator image under the dark layer and scan lines: the home page's own art (design.md). */
export function OperatorBackdrop() {
  return (
    <>
      <img
        src={`art/${SITE_ART.file}`}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        style={{ objectPosition: SITE_ART.position }}
      />
      <div className="banner-layer absolute inset-0" />
      <div className="scan absolute inset-0" />
    </>
  )
}

/** An event's own art (or its plain colour) under the card layer. */
export function EventArt({ event }: { event: EventSummary }) {
  if (!event.look.banner) {
    return (
      <div
        className="absolute inset-0"
        style={{ backgroundColor: plainBanner(event.look.colour) }}
      />
    )
  }
  return (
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
  )
}

export function SectionTitle(props: { children: ReactNode; count?: number; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <h2 className="font-display text-2xl font-bold uppercase tracking-[0.02em]">
        {props.children}
        {props.count !== undefined && <span className="num ml-2.5 text-ink-4">{props.count}</span>}
      </h2>
      {props.aside}
    </div>
  )
}

export const AllEventsLink = ({ show }: { show?: 'upcoming' | 'finished' }) => (
  <a
    href={show ? `#/events?show=${show}` : '#/events'}
    className="inline-flex min-h-6 items-center text-sm text-ink-3 hover:text-ink max-lg:min-h-11"
  >
    All events →
  </a>
)

/** What the page says when a section has nothing: plain, with the next thing to look at. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-rule-2 px-4 py-4 text-sm text-ink-3">
      {children}
    </p>
  )
}

/**
 * The Live column between events: an off-air card on the next event's art, the two sentences on
 * their own lines and the days to go as the big number.
 */
export function NothingLive({ next }: { next?: EventSummary }) {
  const days = next ? daysUntil(next.start, visitorToday()) : undefined
  return (
    <div className="relative flex min-h-56 flex-1 flex-col overflow-hidden rounded-md bg-banner p-4 text-banner-ink">
      {next && (
        <>
          <EventArt event={next} />
          {/* Darker at the top and the bottom, where the text sits. */}
          <div className="absolute inset-0 bg-linear-to-b from-banner/90 via-banner/45 to-banner/90" />
        </>
      )}
      <span className="relative flex items-center gap-2 self-start rounded-sm border border-banner-rule px-[7px] py-0.5 font-display text-xs font-bold uppercase tracking-[0.12em] text-banner-ink-2">
        <span className="size-[7px] rounded-full border border-banner-ink-3" aria-hidden="true" />
        Off air
      </span>
      <p className="relative mt-3 font-display text-2xl font-bold uppercase leading-tight">
        Nothing live right now.
      </p>
      {next ? (
        <>
          <p className="relative mt-1 text-sm text-banner-ink-2">
            Next event starts {dayMonth(next.start)}.
          </p>
          <a
            href={eventHref(next.id, { tab: 'overview' })}
            className="group relative mt-auto flex items-end gap-3 pt-6"
          >
            {days !== undefined && days > 0 && (
              <span className="flex items-baseline gap-1.5">
                <span className="num font-display text-[56px] font-bold leading-[0.85]">
                  {days}
                </span>
                <span className="font-display text-sm font-bold uppercase tracking-[0.08em] text-banner-ink-2">
                  {days === 1 ? 'day' : 'days'}
                </span>
              </span>
            )}
            <span className="mb-0.5 min-w-0 text-sm font-semibold group-hover:underline">
              {next.name} →
            </span>
          </a>
        </>
      ) : (
        <p className="relative mt-1 text-sm text-banner-ink-2">No events announced yet.</p>
      )}
    </div>
  )
}

/**
 * A live event as a card: its art, name and stage, and the title favourite from the latest run in
 * one line (no bars). The board's Live column.
 */
export function LiveCard({ event }: { event: EventSummary }) {
  const stage = liveStage(event)
  const leader = highlights.get(event.id)?.latest?.titleOdds[0]
  const light = lightEvent(event.id)
  return (
    <div className="overflow-hidden rounded-md border border-rule bg-paper-2">
      <a
        href={eventHref(event.id, stage?.view ?? { tab: 'overview' })}
        className="relative flex min-h-44 flex-col justify-end bg-banner p-4 text-banner-ink"
        style={{ borderBottom: '2px solid var(--color-banner-live)' }}
      >
        <EventArt event={event} />
        <span className="relative mb-auto flex items-center gap-2.5 pb-3">
          <span className="rounded-sm border border-banner-live bg-banner-live px-[7px] py-0.5 font-display text-xs font-bold uppercase tracking-[0.12em] text-banner-on-status">
            Live
          </span>
          <span className="num text-[13px] text-banner-ink-2">
            {event.location.city} · {dateRange(event.start, event.end)}
          </span>
        </span>
        <EventName event={event} size="card" as="h3" className="relative" />
        {stage && (
          <span className="relative mt-2.5 text-sm font-semibold text-banner-ink">
            {stage.label} →
          </span>
        )}
      </a>
      {leader && light && (
        <p className="flex items-center gap-2.5 px-4 py-3 text-sm">
          <span className="text-ink-3">Title favourite</span>
          <TeamLogo teamId={leader.teamId} />
          <span className="min-w-0 truncate font-medium">{teamName(light, leader.teamId)}</span>
          <span className="num font-display text-xl font-semibold text-accent">
            {pct(leader.p)}
          </span>
        </p>
      )}
    </div>
  )
}

/** An upcoming event as a compact row: art thumbnail, then name, dates and place on three lines. */
export function UpcomingRow({ event }: { event: EventSummary }) {
  return (
    <a
      href={eventHref(event.id, { tab: 'overview' })}
      className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-3 border-b border-rule py-3 last:border-b-0 hover:bg-paper-3"
    >
      <span
        className="relative block h-14 overflow-hidden rounded-sm bg-banner"
        style={{ borderTop: `2px solid ${event.look.colour}` }}
      >
        <EventArt event={event} />
      </span>
      <ThreeLines event={event} when={countdown(event.start, visitorToday())} />
    </a>
  )
}

/**
 * An event's name, dates and place, one per line (home's Upcoming and Finished); an upcoming
 * event's countdown follows its dates.
 */
function ThreeLines({ event, when }: { event: EventSummary; when?: string }) {
  return (
    <span className="min-w-0">
      <span className="block font-medium leading-snug">{event.name}</span>
      <span className="num block text-[13px] text-ink-2">
        {dateRange(event.start, event.end)}
        {when && <span className="text-ink-3"> · {when}</span>}
      </span>
      <span className="block text-[13px] text-ink-3">
        {event.location.city}, {event.location.country}
      </span>
    </span>
  )
}

/**
 * A finished event on home: its art as a thumbnail (as on Upcoming), name, dates and place on three
 * lines, and the winner's logo with the name under it.
 */
export function FinishedCard({ event }: { event: EventSummary }) {
  const light = lightEvent(event.id)
  const winner = event.champion && light ? teamName(light, event.champion) : undefined
  return (
    <a
      href={eventHref(event.id, { tab: 'overview' })}
      className="grid grid-cols-[64px_minmax(0,max-content)_auto] items-center gap-3 border-b border-rule py-3 last:border-b-0 hover:bg-paper-3"
    >
      <span
        className="relative block h-14 overflow-hidden rounded-sm bg-banner"
        style={{ borderTop: `2px solid ${event.look.colour}` }}
      >
        <EventArt event={event} />
      </span>
      <ThreeLines event={event} />
      <span className="flex w-20 flex-col items-center justify-center gap-1.5 text-center">
        {event.champion ? (
          <>
            <TeamLogo teamId={event.champion} size="lg" />
            <span className="max-w-full truncate text-[13px] font-medium">{winner}</span>
          </>
        ) : (
          <span className="text-[13px] text-ink-3">TBA</span>
        )}
      </span>
    </a>
  )
}

/**
 * Every event in date order on one line (finished, live, upcoming), with a "Today" mark where the
 * past ends: the season at a glance. Dragged sideways, or stepped with the edge arrows, when it
 * does not fit (`DragRow`).
 */
export function SeasonRail() {
  const { live, upcoming, finished } = homeEvents()
  const past = [...finished].reverse()
  const tile = (event: EventSummary) => {
    const light = lightEvent(event.id)
    const winner = event.champion && light ? teamName(light, event.champion) : undefined
    const status =
      event.status === 'live'
        ? { text: 'Live', className: 'bg-banner-live text-banner-on-status' }
        : event.status === 'finished'
          ? { text: 'Finished', className: 'bg-banner-finished text-banner-on-status' }
          : {
              text: countdown(event.start, visitorToday()),
              className: 'border border-banner-rule text-banner-ink',
            }
    return (
      <a
        key={event.id}
        href={eventHref(event.id, { tab: 'overview' })}
        className="group relative flex h-44 w-[248px] shrink-0 flex-col justify-end overflow-hidden rounded-md bg-banner p-4 text-banner-ink"
        style={{ borderTop: `3px solid ${event.look.colour}` }}
      >
        <EventArt event={event} />
        <span
          className={`num relative mb-auto self-start rounded-sm px-[7px] py-0.5 font-display text-xs font-bold uppercase tracking-[0.1em] ${status.className}`}
        >
          {status.text}
        </span>
        <EventName event={event} size="tile" as="span" className="relative" />
        <span className="num relative mt-1.5 text-[13px] text-banner-ink-2">
          {dateRange(event.start, event.end)} · {event.location.city}
        </span>
        {winner && (
          <span className="relative mt-0.5 text-[13px] text-banner-ink-3">Won by {winner}</span>
        )}
      </a>
    )
  }
  return (
    <section>
      <SectionTitle aside={<AllEventsLink />}>The season</SectionTitle>
      <DragRow>
        <div className="flex w-max items-stretch gap-3">
          {past.map(tile)}
          {live.map(tile)}
          <div className="flex w-10 shrink-0 flex-col items-center gap-2 pt-1" aria-hidden="true">
            <span className="font-display text-xs font-bold uppercase tracking-[0.12em] text-ink-2 [writing-mode:vertical-rl]">
              Today
            </span>
            <span className="w-px flex-1 bg-ink" />
          </div>
          {upcoming.map(tile)}
          {upcoming.length === 0 && (
            <div className="flex h-44 w-[248px] shrink-0 items-center rounded-md border border-dashed border-rule-2 p-4 text-sm text-ink-3">
              No events announced yet.
            </div>
          )}
        </div>
      </DragRow>
    </section>
  )
}
