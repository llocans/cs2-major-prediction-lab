import { useCallback, useEffect, useRef, useState } from 'react'
import type { EventConfig } from '../../../data/schemas/index.ts'
import { dateRange } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { type EventView, eventHref } from '../lib/router.ts'

const BADGE = {
  live: { text: 'Live', className: 'bg-banner-live text-banner-on-status' },
  finished: { text: 'Finished', className: 'bg-banner-finished text-banner-on-status' },
  upcoming: { text: 'Upcoming', className: 'border border-banner-rule text-banner-ink' },
} as const

/** The event's tabs: Overview, one per Swiss stage, then the event-wide pages. */
export function eventTabs(config: EventConfig): Array<{ label: string; view: EventView }> {
  return [
    { label: 'Overview', view: { tab: 'overview' } },
    ...config.stages
      .filter((s) => s.type === 'swiss')
      .map((s) => ({ label: s.name, view: { tab: 'stage', stageId: s.id } as EventView })),
    ...(config.stages.some((s) => s.type === 'single-elimination')
      ? [{ label: 'Playoffs', view: { tab: 'playoffs' } as EventView }]
      : []),
    { label: "Pick'Em", view: { tab: 'pickem' } },
    { label: 'Market odds', view: { tab: 'market' } },
    { label: 'Accuracy', view: { tab: 'accuracy' } },
  ]
}

/** Whether two views are the same tab (Pick'Em and Market odds whatever stage they show). */
export const sameTab = (a: EventView, b: EventView) =>
  a.tab === b.tab && (a.tab !== 'stage' || (b.tab === 'stage' && a.stageId === b.stageId))

/**
 * The banner on every event page (canvas `EvOverview`, `EvOverviewDone`, `EvBacktest`,
 * `PhOverview`): the event's image under a dark layer and grain (or a plain banner in the event
 * colour), its status, name and facts, and its tabs. Dark in both themes. The bottom line is red
 * while live, green once finished, the event colour before it starts.
 */
export function EventBanner(props: { event: EventSummary; config?: EventConfig; view: EventView }) {
  const { event, config, view } = props
  const badge = BADGE[event.status]
  const line =
    event.status === 'live'
      ? 'var(--color-banner-live)'
      : event.status === 'finished'
        ? 'var(--color-banner-finished)'
        : event.look.colour
  const image = event.look.banner ? `art/${event.look.banner}` : undefined
  const facts = [
    event.organizer,
    event.tier.publisher ?? event.tier.liquipedia,
    event.location.city,
    dateRange(event.start, event.end),
    `${event.teamCount} teams`,
  ].join(' · ')
  // The event name is the page title on the overview; elsewhere the page has its own.
  const Title = view.tab === 'overview' ? 'h1' : 'p'
  return (
    <section
      aria-label={event.name}
      className="relative overflow-hidden bg-banner text-banner-ink"
      style={{
        borderBottom: `2px solid ${line}`,
        backgroundColor: image
          ? undefined
          : `color-mix(in srgb, ${event.look.colour} 14%, #0e0f12)`,
      }}
    >
      {image && (
        <>
          <img
            src={image}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: event.look.bannerPosition ?? '50% 50%' }}
          />
          <div className="banner-layer absolute inset-0" />
          <div className="grain absolute inset-0" />
        </>
      )}
      <div className="relative mx-auto max-w-[1400px] px-4 pt-5 sm:px-8 lg:pt-9">
        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span
            className={`rounded-sm px-[7px] py-0.5 font-display text-xs font-bold uppercase tracking-[0.12em] ${badge.className}`}
          >
            {badge.text}
          </span>
          <span className="num text-[13px] text-banner-ink-2 lg:text-sm">{facts}</span>
        </div>
        <Title className="font-display text-4xl font-bold uppercase leading-[0.95] lg:text-[56px]">
          {event.name}
        </Title>
        {config && <EventTabs eventId={event.id} config={config} view={view} />}
        {!config && <div className="h-5" />}
      </div>
    </section>
  )
}

function EventTabs(props: { eventId: string; config: EventConfig; view: EventView }) {
  const { eventId, config, view } = props
  const row = useRef<HTMLElement>(null)
  // Fades show only where tabs are hidden: on the left once scrolled, on the right until the end.
  const [hidden, setHidden] = useState({ left: false, right: false })
  const measure = useCallback(() => {
    const box = row.current
    if (!box) return
    const left = box.scrollLeft > 1
    const right = box.scrollLeft + box.clientWidth < box.scrollWidth - 1
    // Only a real change re-renders; measure() runs after every render.
    setHidden((now) => (now.left === left && now.right === right ? now : { left, right }))
  }, [])
  // On a phone the tabs scroll sideways: keep the open one in view.
  useEffect(() => {
    const box = row.current
    const active = box?.querySelector<HTMLElement>('[aria-current="page"]')
    if (box && active) {
      const left = active.offsetLeft - box.offsetLeft
      if (left + active.offsetWidth > box.scrollLeft + box.clientWidth || left < box.scrollLeft) {
        box.scrollLeft = left - 16
      }
    }
    measure()
  })
  useEffect(() => {
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure])
  return (
    <div className="relative -mx-4 mt-3 sm:mx-0 lg:mt-5">
      <nav
        aria-label="Event"
        ref={row}
        data-scrolls
        onScroll={measure}
        className="no-scrollbar flex gap-0.5 overflow-x-auto px-4 sm:px-0"
      >
        {eventTabs(config).map((tab) => {
          const active = sameTab(tab.view, view)
          return (
            <a
              key={tab.label}
              href={eventHref(eventId, tab.view)}
              aria-current={active ? 'page' : undefined}
              className={`shrink-0 whitespace-nowrap border-b-[3px] px-3 py-3 text-sm lg:px-3.5 ${active ? 'border-banner-accent font-semibold text-banner-ink' : 'border-transparent text-banner-ink-3 hover:text-banner-ink'}`}
            >
              {tab.label}
            </a>
          )
        })}
      </nav>
      {hidden.left && (
        <div
          className="scroll-fade-left absolute top-0 bottom-[3px] left-0 w-10"
          aria-hidden="true"
        />
      )}
      {hidden.right && (
        <div
          className="scroll-fade-right absolute top-0 right-0 bottom-[3px] w-10"
          aria-hidden="true"
        />
      )}
    </div>
  )
}
