import { useCallback, useEffect, useRef, useState } from 'react'
import type { AnnouncedEvent, EventConfig } from '../../../data/schemas/index.ts'
import { dateRange, dayMonth, daysUntil, placeName, plainBanner } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { type EventView, eventHref } from '../lib/router.ts'
import { visitorToday } from './EventCards.tsx'
import { EventName } from './EventName.tsx'

const BADGE = {
  // Filled badges get a border of their own colour, the same height as the outlined ones.
  live: {
    text: 'Live',
    className: 'border border-banner-live bg-banner-live text-banner-on-status',
  },
  finished: {
    text: 'Finished',
    className: 'border border-banner-finished bg-banner-finished text-banner-on-status',
  },
  upcoming: { text: 'Upcoming', className: 'border border-banner-rule text-banner-ink' },
} as const

const badgeClass =
  'rounded-sm px-[7px] py-0.5 font-display text-xs font-bold uppercase tracking-[0.12em]'

/**
 * The event's tabs: Overview, one per Swiss stage, then the event-wide pages. Pick'Em only where the
 * game has one (`pickem` in the config: Majors); a backtest has no Market odds either (no saved odds).
 */
export function eventTabs(config: EventConfig): Array<{ label: string; view: EventView }> {
  return [
    { label: 'Overview', view: { tab: 'overview' } },
    ...config.stages
      .filter((s) => s.type === 'swiss')
      .map((s) => ({ label: s.name, view: { tab: 'stage', stageId: s.id } as EventView })),
    ...(config.stages.some((s) => s.type === 'single-elimination')
      ? [{ label: 'Playoffs', view: { tab: 'playoffs' } as EventView }]
      : []),
    ...(config.backtest
      ? []
      : [
          ...(config.pickem ? [{ label: "Pick'Em", view: { tab: 'pickem' } as EventView }] : []),
          { label: 'Market odds', view: { tab: 'market' } as EventView },
        ]),
    { label: 'Accuracy', view: { tab: 'accuracy' } },
  ]
}

/** An announced event's tabs: only Overview works; the rest open as the event fills in. */
export function announcedTabs(event: AnnouncedEvent): string[] {
  return [
    'Overview',
    ...event.stages.filter((s) => s.type === 'swiss' || s.type === 'groups').map((s) => s.name),
    ...(event.stages.some((s) => s.type === 'single-elimination' || s.type === 'double-elimination')
      ? ['Playoffs']
      : []),
    ...(event.tier.publisher === 'Major' ? ["Pick'Em"] : []),
    'Market odds',
    'Accuracy',
  ]
}

/** Whether two views are the same tab (Pick'Em and Market odds whatever stage they show). */
export const sameTab = (a: EventView, b: EventView) =>
  a.tab === b.tab && (a.tab !== 'stage' || (b.tab === 'stage' && a.stageId === b.stageId))

interface TabItem {
  label: string
  /** Absent: greyed, not open yet. */
  href?: string
  active: boolean
}

const tabItems = (eventId: string, config: EventConfig, view: EventView): TabItem[] =>
  eventTabs(config).map((tab) => ({
    label: tab.label,
    href: eventHref(eventId, tab.view),
    active: sameTab(tab.view, view),
  }))

/**
 * The banner on every event page (canvas `EvOverview`, `EvOverviewDone`, `EvBacktest`,
 * `PhOverview`): the event's image under a dark layer and grain (or a plain banner in the event
 * colour), its status, name and facts, and its tabs. Dark in both themes. The bottom line is red
 * while live, green once finished. Before it starts: `UpcomingBanner`.
 */
export function EventBanner(props: {
  event: EventSummary
  config?: EventConfig
  announced?: AnnouncedEvent
  view: EventView
}) {
  const { event, config, announced, view } = props
  if (event.status === 'upcoming') return <UpcomingBanner {...props} />
  const badge = BADGE[event.status]
  const line = event.status === 'live' ? 'var(--color-banner-live)' : 'var(--color-banner-finished)'
  const image = event.look.banner ? `art/${event.look.banner}` : undefined
  // The name already says the series and the edition: the line adds only where and when.
  const facts = [placeName(event.location), dateRange(event.start, event.end)].join(' · ')
  // The event name is the page title on the overview; elsewhere the page has its own.
  const Title = view.tab === 'overview' ? 'h1' : 'p'
  return (
    <section
      aria-label={event.name}
      className="top-image relative overflow-hidden bg-banner text-banner-ink"
      style={{
        borderBottom: `2px solid ${line}`,
        backgroundColor: image ? undefined : plainBanner(event.look.colour),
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
          <div className="wash absolute inset-0" />
          <div className="grain absolute inset-0" />
        </>
      )}
      <div className="relative mx-auto max-w-[1400px] px-4 pt-5 sm:px-8 lg:pt-9">
        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={`${badgeClass} ${badge.className}`}>{badge.text}</span>
          {event.backtest && (
            <span className={`${badgeClass} border border-banner-rule text-banner-ink`}>
              Backtest
            </span>
          )}
          <span className="num text-[13px] text-banner-ink-2 lg:text-sm">{facts}</span>
        </div>
        <EventName event={event} size="banner" as={Title} />
        <Tabs config={config} announced={announced} eventId={event.id} view={view} />
      </div>
    </section>
  )
}

function Tabs(props: {
  eventId: string
  config?: EventConfig
  announced?: AnnouncedEvent
  view: EventView
}) {
  const { eventId, config, announced, view } = props
  if (config) return <TabRow items={tabItems(eventId, config, view)} />
  if (announced) {
    return (
      <TabRow
        items={announcedTabs(announced).map((label, i) => ({
          label,
          active: i === 0 && view.tab === 'overview',
          ...(i === 0 && { href: eventHref(eventId, { tab: 'overview' }) }),
        }))}
      />
    )
  }
  return <div className="h-5" />
}

/**
 * An upcoming event's banner (canvas `UpBannerB`, `PhUpcoming`): its photo across the whole
 * banner in its own colours (no grain), a short fade behind the text, an "Upcoming" badge and a
 * countdown in days; the tabs on a plain strip below. The bottom line is the event colour.
 */
function UpcomingBanner(props: {
  event: EventSummary
  config?: EventConfig
  announced?: AnnouncedEvent
  view: EventView
}) {
  const { event, view } = props
  const image = event.look.banner ? `art/${event.look.banner}` : undefined
  const facts = [
    event.organizer,
    event.tier.publisher ?? event.tier.liquipedia,
    placeName(event.location),
    dateRange(event.start, event.end),
    event.teamCount > 0 ? `${event.teamCount} teams` : 'teams TBA',
    ...(event.prizePoolUsd !== undefined ? [`$${event.prizePoolUsd.toLocaleString('en-US')}`] : []),
  ].join(' · ')
  const Title = view.tab === 'overview' ? 'h1' : 'p'
  const days = daysUntil(event.start, visitorToday())
  const weekday = new Date(`${event.start}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    timeZone: 'UTC',
  })
  const startDay = `${weekday}, ${dayMonth(event.start)}`
  return (
    <section
      aria-label={event.name}
      className="relative bg-banner text-banner-ink"
      style={{
        borderBottom: `2px solid ${image ? 'var(--banner-line)' : event.look.colour}`,
      }}
    >
      <div
        className="top-image relative overflow-hidden"
        style={{
          backgroundColor: image ? undefined : plainBanner(event.look.colour),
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
            <div className="upcoming-layer absolute inset-0" />
            <div className="wash absolute inset-0" />
          </>
        )}
        <div
          className={`relative mx-auto max-w-[1400px] px-4 pt-7 pb-7 sm:px-8 ${image ? 'lg:min-h-[340px] lg:pt-16' : 'lg:pt-10'}`}
        >
          <div className="max-w-[800px]">
            <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className={`${badgeClass} ${BADGE.upcoming.className}`}>Upcoming</span>
              <span className="num text-[13px] text-banner-ink-2 lg:text-sm">{facts}</span>
            </div>
            <EventName event={event} size="banner" as={Title} />
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span className="text-[13px] text-banner-ink-3">
                {days > 1 ? 'Starts in' : 'Starts'}
              </span>
              {days > 1 ? (
                <>
                  <span className="num font-display text-[44px] font-bold leading-none">
                    {days}
                  </span>
                  <span className="font-display text-xl font-semibold uppercase text-banner-ink-3">
                    days
                  </span>
                </>
              ) : (
                <span className="font-display text-[44px] font-bold uppercase leading-none">
                  {days === 1 ? 'tomorrow' : 'today'}
                </span>
              )}
              <span className="num text-[13px] text-banner-ink-3 sm:ml-1.5">
                {startDay} · first match time TBA
              </span>
            </p>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-[1400px] px-4 sm:px-8">
        <Tabs {...props} eventId={event.id} />
      </div>
    </section>
  )
}

function TabRow({ items }: { items: TabItem[] }) {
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
        className="no-scrollbar relative flex gap-0.5 overflow-x-auto px-4 sm:px-0"
      >
        {items.map((tab) =>
          tab.href ? (
            <a
              key={tab.label}
              href={tab.href}
              aria-current={tab.active ? 'page' : undefined}
              className={`shrink-0 whitespace-nowrap border-b-[3px] px-3 py-3 text-sm lg:px-3.5 ${tab.active ? 'border-banner-ink font-semibold text-banner-ink' : 'border-transparent text-banner-ink-3 hover:text-banner-ink'}`}
            >
              {tab.label}
            </a>
          ) : (
            <span
              key={tab.label}
              aria-disabled="true"
              title="Opens as the event fills in"
              className="shrink-0 cursor-default whitespace-nowrap border-b-[3px] border-transparent px-3 py-3 text-sm text-banner-ink-4 lg:px-3.5"
            >
              {tab.label}
              <span className="sr-only"> (opens as the event fills in)</span>
            </span>
          ),
        )}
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
