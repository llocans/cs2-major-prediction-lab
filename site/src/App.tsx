import { useEffect, useState } from 'react'
import { stageSeeds } from '../../engine/swiss/stage-seeds.ts'
import { ThemeToggle } from './components/ThemeToggle.tsx'
import {
  currentEventId,
  type EventData,
  eventConfig,
  eventSummaries,
  loadEvent,
} from './lib/data.ts'
import { OpenEvent } from './lib/event-context.ts'
import { shortDate } from './lib/format.ts'
import { type EventView, eventHref, type Route, useLocation } from './lib/router.ts'
import { EventsPage } from './pages/EventsPage.tsx'
import { MarketOddsPage } from './pages/MarketOddsPage.tsx'
import { MethodologyPage } from './pages/MethodologyPage.tsx'
import { OverviewPage } from './pages/OverviewPage.tsx'
import { PickemPage } from './pages/PickemPage.tsx'
import { PlaceholderPage } from './pages/PlaceholderPage.tsx'
import { PlayoffsPage } from './pages/PlayoffsPage.tsx'
import { StagePage } from './pages/StagePage.tsx'
import { TrackRecordPage } from './pages/TrackRecordPage.tsx'

interface NavItem {
  label: string
  href: string
  active: (route: Route) => boolean
}

/** The open event's tabs (or the current event's on site-wide pages), until phase 4's header. */
function eventNav(eventId: string): NavItem[] {
  const config = eventConfig(eventId)
  if (!config) return []
  const tab = (label: string, view: EventView): NavItem => ({
    label,
    href: eventHref(eventId, view),
    active: (r) =>
      r.page === 'event' &&
      r.eventId === eventId &&
      r.view.tab === view.tab &&
      (view.tab !== 'stage' || (r.view.tab === 'stage' && r.view.stageId === view.stageId)),
  })
  return [
    tab('Overview', { tab: 'overview' }),
    ...config.stages
      .filter((s) => s.type === 'swiss')
      .map((s) => tab(s.name, { tab: 'stage', stageId: s.id })),
    tab('Playoffs', { tab: 'playoffs' }),
    tab("Pick'Em", { tab: 'pickem' }),
    tab('Market odds', { tab: 'market' }),
    tab('Accuracy', { tab: 'accuracy' }),
  ]
}

const siteNav: NavItem[] = [
  { label: 'Events', href: '#/events', active: (r) => r.page === 'events' },
  { label: 'Teams', href: '#/teams', active: (r) => r.page === 'teams' },
  { label: 'Track record', href: '#/track-record', active: (r) => r.page === 'track-record' },
  { label: 'Methodology', href: '#/methodology', active: (r) => r.page === 'methodology' },
]

export function App() {
  const { route, query } = useLocation(currentEventId)
  const navEvent =
    route.page === 'event' && eventConfig(route.eventId) ? route.eventId : currentEventId
  const nav = [...eventNav(navEvent), ...siteNav]
  return (
    <div className="mx-auto flex min-h-screen max-w-[1400px] flex-col gap-8 px-4 py-6 sm:px-8">
      <nav className="flex flex-wrap items-baseline gap-x-5 border-b border-rule pb-2">
        <a href="#/" className="mr-4 font-display text-sm font-bold uppercase tracking-wider">
          CS2 Prediction Lab
        </a>
        {nav.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className={`py-1 text-sm ${item.active(route) ? 'font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4' : 'text-ink-2 hover:text-ink'}`}
          >
            {item.label}
          </a>
        ))}
        <ThemeToggle />
      </nav>
      <main className="flex-1">
        <Page route={route} query={query} />
      </main>
      <footer className="mt-12 border-t border-rule pt-3 text-xs text-ink-3">
        Data: Valve Regional Standings, Liquipedia (CC-BY-SA 3.0). Team logos are trademarks of
        their teams. Predictions are model output, not advice.
      </footer>
    </div>
  )
}

const NotFound = () => <PlaceholderPage title="Not found" description="This page does not exist." />

function Page({ route, query }: { route: Route; query: URLSearchParams }) {
  switch (route.page) {
    case 'home':
      return <EventsPage title="Events" />
    case 'events':
      return <EventsPage title="All events" />
    case 'event': {
      const summary = eventSummaries.find((e) => e.id === route.eventId)
      if (!summary) return <NotFound />
      if (summary.kind === 'announced') {
        return (
          <PlaceholderPage
            title={summary.name}
            dates={`${shortDate(summary.start)}–${shortDate(summary.end)}`}
          />
        )
      }
      return (
        <WithEvent eventId={route.eventId}>
          {(event) => <EventPage event={event} view={route.view} query={query} />}
        </WithEvent>
      )
    }
    case 'teams':
      return (
        <PlaceholderPage title="Teams" description="Every team we follow, with a panel per team." />
      )
    case 'track-record':
      return (
        <WithEvent eventId={currentEventId}>
          {(event) => <TrackRecordPage event={event} />}
        </WithEvent>
      )
    case 'methodology':
      return (
        <WithEvent eventId={currentEventId}>
          {(event) => <MethodologyPage event={event} />}
        </WithEvent>
      )
    case 'not-found':
    case 'redirect':
      return <NotFound />
  }
}

/** Loads an event's heavy files (once per event) and renders the page with it. */
function WithEvent(props: { eventId: string; children: (event: EventData) => React.ReactNode }) {
  const { eventId, children } = props
  const [state, setState] = useState<{ id: string; event?: EventData; error?: string }>({
    id: eventId,
  })
  useEffect(() => {
    let live = true
    loadEvent(eventId).then(
      (event) => live && setState({ id: eventId, event }),
      (error: unknown) => live && setState({ id: eventId, error: String(error) }),
    )
    return () => {
      live = false
    }
  }, [eventId])
  if (state.id === eventId && state.error) {
    return <PlaceholderPage title="Could not load this event" description={state.error} />
  }
  if (state.id !== eventId || !state.event) return null
  return <OpenEvent.Provider value={state.event}>{children(state.event)}</OpenEvent.Provider>
}

function EventPage(props: { event: EventData; view: EventView; query: URLSearchParams }) {
  const { event, view, query } = props
  switch (view.tab) {
    case 'overview':
      return <OverviewPage event={event} />
    case 'stage': {
      const stage = event.config.stages.find((s) => s.id === view.stageId)
      if (stage?.type !== 'swiss') return <NotFound />
      const seeded = stageSeeds(event.teams.participants, stage.id).length
      if (seeded < stage.teamCount) {
        return (
          <PlaceholderPage
            title={stage.name}
            dates={`${shortDate(stage.start)}–${shortDate(stage.end)}`}
          />
        )
      }
      return <StagePage key={stage.id} event={event} stage={stage} query={query} />
    }
    case 'playoffs': {
      const stage = event.config.stages.find((s) => s.type === 'single-elimination')
      if (stage?.type !== 'single-elimination')
        return <PlaceholderPage title="Playoffs" description="This event has no playoff stage." />
      return <PlayoffsPage event={event} stage={stage} query={query} />
    }
    case 'pickem':
      return <PickemPage event={event} stageId={view.stageId} />
    case 'market':
      return <MarketOddsPage event={event} stageId={view.stageId} />
    case 'accuracy':
      // Today's track record page, per event, until the Accuracy tab is built (phase 9).
      return <TrackRecordPage event={event} />
  }
}
