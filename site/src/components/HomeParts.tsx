import type { ReactNode } from 'react'
import {
  eventConfig,
  eventSummaries,
  highlights,
  lightEvent,
  teamName,
  teamShortName,
} from '../lib/data.ts'
import { countdown, dateRange, dayMonth, plainBanner } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { kickoffLabel, pct, zoneLabel } from '../lib/format.ts'
import { type EventView, eventHref } from '../lib/router.ts'
import { SITE_ART } from '../lib/site-art.ts'
import { teams, visitorToday } from './EventCards.tsx'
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
 * The headline numbers on the home hero, all from saved data: events we follow, matches the model
 * predicted before they were played, and how often its favourite won (backtests left out, as on
 * Track record).
 */
export function headline() {
  const followed = eventSummaries.filter((e) => !e.backtest)
  const scored = followed.reduce((sum, e) => sum + (highlights.get(e.id)?.scored ?? 0), 0)
  const won = followed.reduce((sum, e) => sum + (highlights.get(e.id)?.favouriteWon ?? 0), 0)
  return { events: followed.length, scored, won }
}

/** The operator image under the dark layer and grain: the home page's own art (design.md). */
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
      <div className="grain absolute inset-0" />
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

/** "Nothing live right now. Next: … starts 14 Jan (in 31 days)." */
export function NothingLive({ next }: { next?: EventSummary }) {
  return (
    <Empty>
      Nothing live right now.
      {next && (
        <>
          {' '}
          Next:{' '}
          <a
            href={eventHref(next.id, { tab: 'overview' })}
            className="font-medium text-ink underline underline-offset-2"
          >
            {next.name}
          </a>{' '}
          starts {dayMonth(next.start)} ({countdown(next.start, visitorToday())}).
        </>
      )}
    </Empty>
  )
}

/** A live event as a wide card: its art, name and stage, and the title odds from its latest run. */
export function LiveCard({ event, stack = false }: { event: EventSummary; stack?: boolean }) {
  const stage = liveStage(event)
  const odds = highlights.get(event.id)?.latest?.titleOdds.slice(0, 4) ?? []
  const light = lightEvent(event.id)
  return (
    <div
      className={`grid overflow-hidden rounded-md border border-rule bg-paper-2 ${stack ? '' : 'lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]'}`}
    >
      <a
        href={eventHref(event.id, stage?.view ?? { tab: 'overview' })}
        className="relative flex min-h-48 flex-col justify-end bg-banner p-5 text-banner-ink"
        style={{ borderBottom: '2px solid var(--color-banner-live)' }}
      >
        <EventArt event={event} />
        <span className="relative mb-3 flex items-center gap-2.5">
          <span className="rounded-sm border border-banner-live bg-banner-live px-[7px] py-0.5 font-display text-xs font-bold uppercase tracking-[0.12em] text-banner-on-status">
            Live
          </span>
          <span className="num text-[13px] text-banner-ink-2">
            {event.location.city} · {dateRange(event.start, event.end)}
          </span>
        </span>
        <EventName event={event} size="card" as="h3" className="relative" />
        {stage && (
          <span className="relative mt-3 text-sm font-semibold text-banner-ink">
            {stage.label} →
          </span>
        )}
      </a>
      <div className="p-5">
        <p className="mb-1.5 text-[13px] text-ink-3">Title odds, the model's latest run</p>
        {odds.length === 0 || !light ? (
          <p className="text-sm text-ink-3">
            Title odds show once every team is in the same stage.
          </p>
        ) : (
          odds.map((team) => (
            <div
              key={team.teamId}
              className="grid grid-cols-[24px_1fr_52px] items-center gap-3 border-b border-rule py-2 last:border-b-0"
            >
              <TeamLogo teamId={team.teamId} />
              <div className="min-w-0">
                <p className="mb-1 truncate text-sm">{teamName(light, team.teamId)}</p>
                <div className="h-[3px] bg-rule-2">
                  <div
                    className="h-[3px] bg-accent"
                    style={{ width: `${(100 * team.p) / (odds[0]?.p ?? 1)}%` }}
                  />
                </div>
              </div>
              <p className="num text-right font-display text-xl font-semibold text-accent">
                {pct(team.p)}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

/**
 * The live event's matches still to play, soonest first, each with its kickoff in the visitor's
 * time zone (one label for the list) and both sides' chances from the latest saved run.
 */
export function NextMatches({ event, columns = true }: { event: EventSummary; columns?: boolean }) {
  const latest = highlights.get(event.id)?.latest
  const light = lightEvent(event.id)
  const stage = eventConfig(event.id)?.stages.find((s) => s.id === latest?.stageId)
  if (!latest || !light || !stage || latest.nextMatches.length === 0) return null
  const now = new Date()
  const href = eventHref(
    event.id,
    stage.type === 'swiss' ? { tab: 'stage', stageId: stage.id } : { tab: 'playoffs' },
  )
  return (
    <section>
      <SectionTitle
        aside={
          <span className="text-[13px] text-ink-3">
            {stage.name} · times in your time zone ({zoneLabel(now)})
          </span>
        }
      >
        Next matches
      </SectionTitle>
      <div
        className={`grid overflow-hidden border-t border-l border-rule ${columns ? 'grid-cols-[repeat(auto-fill,minmax(250px,1fr))]' : ''}`}
      >
        {latest.nextMatches.map((match) => {
          const aFavoured = match.pA >= 0.5
          return (
            <a
              key={`${match.teamA}-${match.teamB}`}
              href={href}
              className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 border-r border-b border-rule bg-paper px-[18px] py-3.5 hover:bg-paper-2"
            >
              <span className="num col-span-2 text-[13px] text-ink-3">
                {match.startsAt ? kickoffLabel(match.startsAt, now) : 'Time TBA'}
              </span>
              <span className={aFavoured ? 'font-semibold' : ''}>
                {teamShortName(light, match.teamA)}
              </span>
              <span
                className={`num text-right font-display text-[19px] text-accent ${aFavoured ? 'font-bold' : 'font-medium'}`}
              >
                {pct(match.pA)}
              </span>
              <span className={aFavoured ? '' : 'font-semibold'}>
                {teamShortName(light, match.teamB)}
              </span>
              <span
                className={`num text-right font-display text-[19px] text-accent ${aFavoured ? 'font-medium' : 'font-bold'}`}
              >
                {pct(1 - match.pA)}
              </span>
            </a>
          )
        })}
      </div>
    </section>
  )
}

/** An upcoming event as a compact row: art thumbnail, name, place and dates, countdown. */
export function UpcomingRow({ event }: { event: EventSummary }) {
  return (
    <a
      href={eventHref(event.id, { tab: 'overview' })}
      className="grid grid-cols-[72px_1fr_auto] items-center gap-3.5 border-b border-rule py-3 last:border-b-0 hover:bg-paper-3"
    >
      <span
        className="relative block h-12 overflow-hidden rounded-sm bg-banner"
        style={{ borderTop: `2px solid ${event.look.colour}` }}
      >
        <EventArt event={event} />
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{event.name}</span>
        <span className="num block truncate text-[13px] text-ink-3">
          {event.location.city} · {dateRange(event.start, event.end)} · {teams(event)}
        </span>
      </span>
      <span className="num text-right text-[13px] text-ink-2">
        {countdown(event.start, visitorToday())}
      </span>
    </a>
  )
}

/** How often the model's favourite won at one event, in all and per stage. */
export function OurRecord({ event }: { event: EventSummary }) {
  const record = highlights.get(event.id)
  if (!record || record.scored === 0) return null
  return (
    <section>
      <SectionTitle
        aside={
          <a href="#/track-record" className="text-sm text-ink-3 hover:text-ink">
            Track record →
          </a>
        }
      >
        Our record
      </SectionTitle>
      <a
        href={eventHref(event.id, { tab: 'accuracy' })}
        className="flex items-baseline gap-3 border-b border-rule pt-1 pb-3.5 hover:bg-paper-2"
      >
        <span className="num font-display text-5xl font-bold leading-none">
          {pct(record.favouriteWon / record.scored)}
        </span>
        <span className="text-sm text-ink-3">
          of the model's favourites won: {record.favouriteWon} of {record.scored} matches at{' '}
          {event.name}
        </span>
      </a>
      <div className="grid grid-cols-2 gap-2.5 pt-3.5 sm:grid-cols-4">
        {record.stages.map((stage) => (
          <div key={stage.stageId}>
            <p className="num font-display text-2xl font-semibold">
              {pct(stage.favouriteWon / stage.scored)}
            </p>
            <p className="text-xs text-ink-3">{stage.name}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

/** The newest event with scored predictions: the one "Our record" shows. */
export const recordEvent = () =>
  homeEvents()
    .finished.concat(homeEvents().live)
    .find((e) => !e.backtest && (highlights.get(e.id)?.scored ?? 0) > 0)

/**
 * Every event in date order on one line (finished, live, upcoming), with a "Today" mark where the
 * past ends: the season at a glance. Scrolls sideways when it does not fit.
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
        <span className="relative font-display text-[22px] font-extrabold uppercase leading-[0.95]">
          {event.look.mark}
        </span>
        <span className="num relative mt-1 text-[13px] text-banner-ink-2">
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
      <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:-mx-8 sm:px-8" data-scrolls>
        <div className="flex items-stretch gap-3">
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
      </div>
    </section>
  )
}
