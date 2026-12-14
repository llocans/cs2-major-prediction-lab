import { highlights, lightEvent, teamName } from '../lib/data.ts'
import { countdown, dateRange } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { pct } from '../lib/format.ts'
import { type EventView, eventHref } from '../lib/router.ts'
import { useVariant } from '../lib/variants.ts'
import { teams, visitorToday } from './EventCards.tsx'
import { EventName } from './EventName.tsx'
import { headline, homeEvents, liveStage, OperatorBackdrop } from './HomeParts.tsx'
import { TeamLogo } from './TeamLogo.tsx'

const BADGE = {
  live: { text: 'Live', className: 'bg-banner-live text-banner-on-status' },
  finished: { text: 'Finished', className: 'bg-banner-finished text-banner-on-status' },
  upcoming: { text: 'Next up', className: 'border border-banner-rule text-banner-ink' },
} as const

/**
 * An event as the home page's lead (canvas `ArenaImgOperator`, `PhHome`; home option B): the live
 * event with its title odds, or the next event with its countdown. The home page's operator image
 * under the dark layer and grain; dark in both themes.
 */
export function HomeHero({ event }: { event: EventSummary }) {
  const badge = BADGE[event.status]
  const full = event.kind === 'full'
  const line =
    event.status === 'live'
      ? 'var(--color-banner-live)'
      : event.status === 'finished'
        ? 'var(--color-banner-finished)'
        : 'var(--color-banner-rule)'
  const primary = (event.status === 'live' && liveStage(event)) || {
    label: 'Open the event',
    view: { tab: 'overview' } as EventView,
  }
  const secondary: Array<{ label: string; view: EventView }> = !full
    ? []
    : event.status === 'finished'
      ? [
          { label: 'Accuracy', view: { tab: 'accuracy' } },
          { label: 'Market odds', view: { tab: 'market' } },
        ]
      : [
          { label: "Pick'Em", view: { tab: 'pickem' } },
          { label: 'Market odds', view: { tab: 'market' } },
        ]
  return (
    <section
      aria-label={event.name}
      className="relative overflow-hidden bg-banner text-banner-ink"
      style={{ borderBottom: `2px solid ${line}` }}
    >
      <OperatorBackdrop />
      <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-x-14 gap-y-8 px-4 pt-8 pb-8 sm:px-8 lg:pt-14 lg:pb-12">
        <div className="min-w-0 flex-[1_1_520px]">
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 lg:mb-4">
            <span
              className={`rounded-sm px-2 py-0.5 font-display text-[13px] font-bold uppercase tracking-[0.12em] ${badge.className}`}
            >
              {badge.text}
            </span>
            <span className="text-sm text-banner-ink-2">
              {event.status === 'upcoming' && 'Nothing live right now · '}
              {[event.tier.publisher ?? event.tier.liquipedia, event.organizer].join(' · ')}
            </span>
          </div>
          <EventName event={event} size="hero" />
          <p className="num mt-3 text-[15px] text-banner-ink-3 lg:mt-4">
            {event.location.city} · {dateRange(event.start, event.end)} · {teams(event)}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-7">
            <a
              href={eventHref(event.id, primary.view)}
              className="inline-flex min-h-11 items-center rounded-sm bg-banner-ink px-[18px] text-sm font-semibold text-banner"
            >
              {primary.label}
            </a>
            {secondary.map((link) => (
              <a
                key={link.label}
                href={eventHref(event.id, link.view)}
                className="inline-flex min-h-11 items-center text-sm text-banner-ink-2 hover:text-banner-ink"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
        <div className="min-w-[280px] flex-[0_1_360px]">
          {event.status === 'live' && <TitleOdds event={event} />}
          {event.status === 'finished' && <Champion event={event} />}
          {event.status === 'upcoming' && (
            <div>
              <p className="text-[13px] text-banner-ink-3">Starts</p>
              <p className="num font-display text-5xl font-bold uppercase">
                {countdown(event.start, visitorToday())}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** The latest snapshot's title odds, top five, as bars (live events). */
function TitleOdds({ event }: { event: EventSummary }) {
  const latest = highlights.get(event.id)?.latest
  const light = lightEvent(event.id)
  if (!latest || !light || latest.titleOdds.length === 0) return null
  const top = latest.titleOdds.slice(0, 5)
  const max = top[0]?.p ?? 1
  return (
    <div>
      <p className="mb-1.5 text-[13px] text-banner-ink-3">Title odds</p>
      {top.map((team) => (
        <div
          key={team.teamId}
          className="grid grid-cols-[24px_1fr_56px] items-center gap-3 border-b border-banner-ink/12 py-2"
        >
          <TeamLogo teamId={team.teamId} onDark />
          <div>
            <p className="mb-1 text-sm">{teamName(light, team.teamId)}</p>
            <div className="h-[3px] bg-banner-ink/14">
              <div
                className="h-[3px] bg-banner-accent"
                style={{ width: `${(100 * team.p) / max}%` }}
              />
            </div>
          </div>
          <p className="num text-right font-display text-xl font-semibold text-banner-accent">
            {pct(team.p)}
          </p>
        </div>
      ))}
    </div>
  )
}

/** A finished event's champion and the final (finished events). */
function Champion({ event }: { event: EventSummary }) {
  const light = lightEvent(event.id)
  const final = event.final
  if (!final || !light) return null
  return (
    <div className="flex items-center gap-5">
      <TeamLogo teamId={final.winner} size="xl" onDark />
      <div>
        <p className="text-sm text-banner-ink-3">Champion</p>
        <p className="font-display text-5xl font-bold uppercase leading-none">
          {teamName(light, final.winner)}
        </p>
        <p className="num mt-1.5 text-[15px] text-banner-ink-2">
          Beat {teamName(light, final.loser)} {final.mapsWon}–{final.mapsLost} in the final
        </p>
      </div>
    </div>
  )
}

/** The site as the home page's lead (home options A and C): what it does, the numbers, what is on. */
export function SiteHero({ compact = false }: { compact?: boolean }) {
  const { live, upcoming } = homeEvents()
  const numbers = headline()
  const on = live[0] ?? upcoming[0]
  const stage = live[0] && liveStage(live[0])
  return (
    <section
      aria-label="CS2 Prediction Lab"
      className="relative overflow-hidden border-b border-rule-2 bg-banner text-banner-ink"
    >
      <OperatorBackdrop />
      <div
        className={`relative mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-x-14 gap-y-8 px-4 sm:px-8 ${compact ? 'pt-8 pb-8 lg:pt-10 lg:pb-10' : 'pt-10 pb-10 lg:pt-20 lg:pb-16'}`}
      >
        <div className="min-w-0 flex-[1_1_560px]">
          <h1
            className={`max-w-[860px] font-display font-extrabold uppercase leading-[0.92] ${compact ? 'text-[36px] lg:text-[52px]' : 'text-[44px] lg:text-[80px]'}`}
          >
            Model odds for the big CS2 events
          </h1>
          <p className="mt-4 max-w-[580px] text-[15px] text-banner-ink-2">
            A rating model plays every match out thousands of times. Each prediction is saved before
            its round and never changed, so every one can be checked.
          </p>
          {on && (
            <a
              href={eventHref(on.id, stage?.view ?? { tab: 'overview' })}
              className="mt-6 inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-sm bg-banner-ink px-[18px] py-2.5 text-sm font-semibold text-banner"
            >
              {on.status === 'live' && (
                <span
                  className="h-[7px] w-[7px] shrink-0 rounded-full bg-banner-live"
                  aria-hidden="true"
                />
              )}
              <span>
                {on.status === 'live'
                  ? `Live: ${on.name}`
                  : `Next: ${on.name}, ${countdown(on.start, visitorToday())}`}
              </span>
              <span aria-hidden="true">→</span>
            </a>
          )}
        </div>
        <dl className="grid grid-cols-3 gap-x-8 gap-y-1 lg:gap-x-12">
          {[
            { label: 'Events followed', value: String(numbers.events) },
            { label: 'Matches predicted', value: String(numbers.scored) },
            {
              label: 'Favourite won',
              value: numbers.scored > 0 ? pct(numbers.won / numbers.scored) : 'TBA',
            },
          ].map((item) => (
            <div key={item.label} className="flex flex-col-reverse">
              <dt className="mt-1 text-xs text-banner-ink-3 lg:text-[13px]">{item.label}</dt>
              <dd className="num font-display text-4xl font-bold leading-none lg:text-[56px]">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

/** The home page's lead, as the chosen option (`lib/variants.ts`, "home"). */
export function HomeTop() {
  const variant = useVariant('home')
  const { live, upcoming } = homeEvents()
  if (variant === 'b') {
    const lead = live[0] ?? upcoming[0]
    return lead ? <HomeHero event={lead} /> : <SiteHero />
  }
  return <SiteHero compact={variant === 'c'} />
}
