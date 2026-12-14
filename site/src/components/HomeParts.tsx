import type { ReactNode } from 'react'
import { eventConfig, eventSummaries, highlights, lightEvent, teamName } from '../lib/data.ts'
import { countdown, dateRange, dayMonth, daysUntil, plainBanner } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { pct } from '../lib/format.ts'
import { type EventView, eventHref } from '../lib/router.ts'
import { SITE_ART } from '../lib/site-art.ts'
import { useVariant } from '../lib/variants.ts'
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
 * The headline numbers on the home hero and in "Our record", all from saved data and added up over
 * every event (backtests left out, as on Track record): matches the model predicted before they
 * were played and how often its favourite won, its confident calls, its error against the
 * bookmakers' on the same matches, and the value picks.
 */
export function headline() {
  const followed = eventSummaries.filter((e) => !e.backtest)
  const lights = followed.flatMap((e) => {
    const h = highlights.get(e.id)
    return h && h.scored > 0 ? [h] : []
  })
  const sum = (f: (h: (typeof lights)[number]) => number) => lights.reduce((n, h) => n + f(h), 0)
  const marketMatches = sum((h) => h.market?.matches ?? 0)
  return {
    events: lights.length,
    scored: sum((h) => h.scored),
    won: sum((h) => h.favouriteWon),
    confident: {
      matches: sum((h) => h.confident.matches),
      won: sum((h) => h.confident.won),
      pSum: sum((h) => h.confident.pSum),
    },
    market:
      marketMatches > 0
        ? {
            matches: marketMatches,
            model: sum((h) => (h.market?.model ?? 0) * (h.market?.matches ?? 0)) / marketMatches,
            market: sum((h) => (h.market?.market ?? 0) * (h.market?.matches ?? 0)) / marketMatches,
          }
        : undefined,
    picks: {
      won: sum((h) => h.picks.won),
      lost: sum((h) => h.picks.lost),
      units: sum((h) => h.picks.units),
    },
  }
}

/** "+14.8" or "−1.0": units, always signed (as on Market odds). */
export const signedUnits = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}`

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
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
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
          <span className="num ml-auto font-display text-xl font-semibold text-accent">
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
      className="grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-3 border-b border-rule py-3 last:border-b-0 hover:bg-paper-3"
    >
      <span
        className="relative block h-14 overflow-hidden rounded-sm bg-banner"
        style={{ borderTop: `2px solid ${event.look.colour}` }}
      >
        <EventArt event={event} />
      </span>
      <ThreeLines event={event} />
      <span className="num self-start whitespace-nowrap pt-0.5 text-right text-[13px] text-ink-2">
        {countdown(event.start, visitorToday())}
      </span>
    </a>
  )
}

/** An event's name, dates and place, one per line (home's Upcoming and Finished). */
function ThreeLines({ event }: { event: EventSummary }) {
  return (
    <span className="min-w-0">
      <span className="block font-medium leading-snug">{event.name}</span>
      <span className="num block text-[13px] text-ink-2">{dateRange(event.start, event.end)}</span>
      <span className="block text-[13px] text-ink-3">
        {event.location.city}, {event.location.country}
      </span>
    </span>
  )
}

/**
 * A finished event on home: a mark (`?mark=`: its colour line, our trophy mark or its art), name,
 * dates and place on three lines, and the winner's logo with the name under it.
 */
export function FinishedCard({ event }: { event: EventSummary }) {
  const mark = useVariant('mark')
  const light = lightEvent(event.id)
  const winner = event.champion && light ? teamName(light, event.champion) : undefined
  const lead =
    mark === 'a' ? (
      <span className="h-full min-h-12 w-[3px]" style={{ backgroundColor: event.look.colour }} />
    ) : mark === 'b' ? (
      <span className="flex h-14 items-center justify-center text-ink-3">
        <TrophyMark />
      </span>
    ) : (
      <span
        className="relative block h-14 overflow-hidden rounded-sm bg-banner"
        style={{ borderTop: `2px solid ${event.look.colour}` }}
      >
        <EventArt event={event} />
      </span>
    )
  return (
    <a
      href={eventHref(event.id, { tab: 'overview' })}
      className={`grid items-stretch gap-3 border-b border-rule py-3 last:border-b-0 hover:bg-paper-3 ${mark === 'a' ? 'grid-cols-[3px_minmax(0,1fr)_auto]' : mark === 'b' ? 'grid-cols-[32px_minmax(0,1fr)_auto]' : 'grid-cols-[64px_minmax(0,1fr)_auto]'}`}
    >
      {lead}
      <span className="self-center">
        <ThreeLines event={event} />
      </span>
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

/** A plain cup drawn for the site (no organiser's trophy or logo; design.md, "Team names and logos"). */
export function TrophyMark({ className = '' }: { className?: string }) {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M7 3.5h10V9a5 5 0 0 1-10 0V3.5Z" />
      <path d="M7 5.5H4.5V7a3.5 3.5 0 0 0 3 3.45" />
      <path d="M17 5.5h2.5V7a3.5 3.5 0 0 1-3 3.45" />
      <path d="M12 14v3" />
      <path d="M8.5 20.5h7l-.9-3.5H9.4l-.9 3.5Z" />
    </svg>
  )
}

const SQUARE = { won: 'bg-win', close: 'bg-loss-close', upset: 'bg-upset' } as const

/**
 * Our record over every event we followed (backtests left out, as on Track record), in one of three
 * forms (`?record=`): every match as a square, one number with its context, or a scoreboard.
 */
export function OurRecord() {
  const variant = useVariant('record')
  const numbers = headline()
  if (numbers.scored === 0) return null
  const link = (
    <a href="#/track-record" className="text-sm text-ink-3 hover:text-ink">
      Track record →
    </a>
  )
  const over = `over ${numbers.events} ${numbers.events === 1 ? 'event' : 'events'}`
  return (
    <section>
      <SectionTitle aside={link}>Our record</SectionTitle>
      {variant === 'a' && <RecordWall numbers={numbers} over={over} />}
      {variant === 'b' && <RecordNumber numbers={numbers} over={over} />}
      {variant === 'c' && <RecordBoard numbers={numbers} over={over} />}
    </section>
  )
}

type Numbers = ReturnType<typeof headline>

/** Option a: the count, then every scored match as a square, one row per event (newest first). */
function RecordWall({ numbers, over }: { numbers: Numbers; over: string }) {
  const events = homeEvents()
    .live.concat(homeEvents().finished)
    .filter((e) => !e.backtest && (highlights.get(e.id)?.scored ?? 0) > 0)
  return (
    <div className="flex flex-col gap-5">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="num font-display text-5xl font-bold leading-none">
          {numbers.won} of {numbers.scored}
        </span>
        <span className="text-sm text-ink-3">
          matches won by the team the model favoured ({pct(numbers.won / numbers.scored)}), {over}.
          Guessing gets about 50%.
        </span>
      </p>
      {events.map((event) => {
        const h = highlights.get(event.id)
        if (!h) return null
        return (
          <a
            key={event.id}
            href={eventHref(event.id, { tab: 'accuracy' })}
            className="group grid gap-x-6 gap-y-2 md:grid-cols-[220px_minmax(0,1fr)]"
          >
            <span>
              <span className="block font-medium group-hover:underline">{event.name}</span>
              <span className="num text-[13px] text-ink-3">
                {h.favouriteWon} of {h.scored} · {pct(h.favouriteWon / h.scored)}
              </span>
            </span>
            <span
              className="flex flex-wrap content-start gap-[3px]"
              role="img"
              aria-label={`${event.name}: the favourite won ${h.favouriteWon} of ${h.scored}`}
            >
              {h.stages.flatMap((stage, i) =>
                stage.squares.map((kind, j) => (
                  <span
                    // biome-ignore lint/suspicious/noArrayIndexKey: squares are fixed and in order.
                    key={`${i}-${j}`}
                    className={`size-3 rounded-[1px] ${SQUARE[kind]} ${i > 0 && j === 0 ? 'ml-2' : ''}`}
                  />
                )),
              )}
            </span>
          </a>
        )
      })}
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-4">
        <span>One square per match:</span>
        {(
          [
            ['won', 'the favourite won'],
            ['close', 'lost a close one'],
            ['upset', 'an upset'],
          ] as const
        ).map(([kind, text]) => (
          <span key={kind} className="inline-flex items-center gap-1.5">
            <span className={`size-2.5 rounded-[1px] ${SQUARE[kind]}`} />
            {text}
          </span>
        ))}
      </p>
    </div>
  )
}

/** Option b: one big share, against guessing on a bar, with the counts under it. */
function RecordNumber({ numbers, over }: { numbers: Numbers; over: string }) {
  const share = numbers.won / numbers.scored
  return (
    <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
      <p className="num font-display text-[96px] font-bold leading-[0.8] lg:text-[120px]">
        {pct(share)}
      </p>
      <div className="min-w-0 flex-[1_1_320px] pb-1">
        <p className="text-[15px] text-ink-2">
          of the model's favourites won: {numbers.won} of {numbers.scored} matches, {over}.
        </p>
        <div className="relative mt-4 h-2.5 rounded-sm bg-paper-3" aria-hidden="true">
          <div className="h-full rounded-sm bg-ink" style={{ width: `${share * 100}%` }} />
          <span className="absolute -top-1.5 left-1/2 h-[22px] w-px bg-ink-3" />
        </div>
        <p className="relative mt-2 h-4 text-xs text-ink-3">
          <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
            guessing: 50%
          </span>
        </p>
      </div>
    </div>
  )
}

/** Option c: three numbers side by side, each with what it means. */
function RecordBoard({ numbers, over }: { numbers: Numbers; over: string }) {
  const m = numbers.market
  const p = numbers.picks
  const cells = [
    {
      value: `${numbers.won} of ${numbers.scored}`,
      label: 'favourites won',
      sub: `${pct(numbers.won / numbers.scored)}, ${over} · guessing gets about 50%`,
    },
    {
      value: m ? `${m.model.toFixed(3)} vs ${m.market.toFixed(3)}` : 'TBA',
      label: "our error vs the bookmakers'",
      sub: m ? `${m.matches} matches with odds · lower is better` : 'no odds logged yet',
    },
    {
      value: p.won + p.lost > 0 ? `${signedUnits(p.units)} units` : 'TBA',
      label: 'value picks',
      sub: `${p.won} won, ${p.lost} lost · 1 unit each at margin-free odds`,
    },
  ]
  return (
    <dl className="grid gap-x-8 gap-y-5 border-t border-rule pt-5 sm:grid-cols-3">
      {cells.map((cell) => (
        <div key={cell.label} className="flex flex-col-reverse justify-end">
          <dt className="mt-1.5 text-[13px] leading-snug text-ink-3">
            <span className="block text-ink-2">{cell.label}</span>
            {cell.sub}
          </dt>
          <dd className="num whitespace-nowrap font-display text-[32px] font-bold leading-none lg:text-[40px]">
            {cell.value}
          </dd>
        </div>
      ))}
    </dl>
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
