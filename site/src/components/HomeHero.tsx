import { eventConfig, highlights, lightEvent, teamName } from '../lib/data.ts'
import { countdown, dateRange, plainBanner } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { pct } from '../lib/format.ts'
import { type EventView, eventHref } from '../lib/router.ts'
import { teams, visitorToday } from './EventCards.tsx'
import { TeamLogo } from './TeamLogo.tsx'

const BADGE = {
  live: { text: 'Live', className: 'bg-banner-live text-banner-on-status' },
  finished: { text: 'Finished', className: 'bg-banner-finished text-banner-on-status' },
  upcoming: { text: 'Upcoming', className: 'border border-banner-rule text-banner-ink' },
} as const

/** The stage the latest snapshot is for: the page a live event's main button opens. */
function liveStage(event: EventSummary): { label: string; view: EventView } | undefined {
  const stageId = highlights.get(event.id)?.latest?.stageId
  const stage = eventConfig(event.id)?.stages.find((s) => s.id === stageId)
  if (!stage) return undefined
  return stage.type === 'swiss'
    ? { label: `Open ${stage.name}`, view: { tab: 'stage', stageId: stage.id } }
    : { label: 'Open playoffs', view: { tab: 'playoffs' } }
}

/**
 * The home page's lead (canvas `ArenaImgOperator`, `PhHome`): the live event with its title odds,
 * else the next event with its countdown, else the latest finished one with its champion. The
 * event's image under the dark layer and grain; dark in both themes.
 */
export function HomeHero({ event }: { event: EventSummary }) {
  const badge = BADGE[event.status]
  const full = event.kind === 'full'
  const line =
    event.status === 'live'
      ? 'var(--color-banner-live)'
      : event.status === 'finished'
        ? 'var(--color-banner-finished)'
        : event.look.banner
          ? 'var(--color-banner-rule)'
          : event.look.colour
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
      style={{
        borderBottom: `2px solid ${line}`,
        backgroundColor: event.look.banner ? undefined : plainBanner(event.look.colour),
      }}
    >
      {event.look.banner && (
        <>
          <img
            src={`art/${event.look.banner}`}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: event.look.bannerPosition ?? '50% 50%' }}
          />
          <div className="banner-layer absolute inset-0" />
          <div className="grain absolute inset-0" />
        </>
      )}
      <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-x-14 gap-y-8 px-4 pt-8 pb-8 sm:px-8 lg:pt-14 lg:pb-12">
        <div className="min-w-0 flex-[1_1_520px]">
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 lg:mb-4">
            <span
              className={`rounded-sm px-2 py-0.5 font-display text-[13px] font-bold uppercase tracking-[0.12em] ${badge.className}`}
            >
              {badge.text}
            </span>
            <span className="text-sm text-banner-ink-2">
              {[event.tier.publisher ?? event.tier.liquipedia, event.organizer].join(' · ')}
            </span>
          </div>
          <h1 className="font-display text-[40px] font-bold uppercase leading-[0.95] lg:text-[76px]">
            {event.name}
          </h1>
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
