import { useEffect, useState } from 'react'
import { stageSeeds } from '../../engine/swiss/stage-seeds.ts'
import { EventBanner, eventTabs, sameTab } from './components/EventBanner.tsx'
import { HomeHero } from './components/HomeHero.tsx'
import { SiteFooter } from './components/SiteFooter.tsx'
import { SiteHeader } from './components/SiteHeader.tsx'
import {
  announced,
  currentEventId,
  type EventData,
  type EventSummary,
  eventConfig,
  eventSummaries,
  loadEvent,
} from './lib/data.ts'
import { OpenEvent } from './lib/event-context.ts'
import { heroEvent } from './lib/event-list.ts'
import { shortDate } from './lib/format.ts'
import { type EventView, type Route, useLocation } from './lib/router.ts'
import { AllEventsPage } from './pages/AllEventsPage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { MarketOddsPage } from './pages/MarketOddsPage.tsx'
import { MethodologyPage } from './pages/MethodologyPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { OverviewPage } from './pages/OverviewPage.tsx'
import { PickemPage } from './pages/PickemPage.tsx'
import { PlaceholderPage } from './pages/PlaceholderPage.tsx'
import { PlayoffsPage } from './pages/PlayoffsPage.tsx'
import { StagePage } from './pages/StagePage.tsx'
import { TrackRecordPage } from './pages/TrackRecordPage.tsx'
import { UpcomingPage } from './pages/UpcomingPage.tsx'

export function App() {
  const { route, query } = useLocation(currentEventId)
  const openEvent =
    route.page === 'event' ? eventSummaries.find((e) => e.id === route.eventId) : undefined
  const hero = heroEvent(eventSummaries)
  // A new page starts at the top and names itself in the tab; a what-if or a selected team (the
  // query) changes neither.
  const page = JSON.stringify(route)
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = pageTitle(JSON.parse(page) as Route)
  }, [page])
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        route={route}
        openEventId={openEvent?.id}
        switcherEventId={openEvent?.id ?? currentEventId}
      />
      {route.page === 'home' && hero && <HomeHero event={hero} />}
      {route.page === 'event' && openEvent && (
        <EventBanner
          event={openEvent}
          config={eventConfig(openEvent.id)}
          announced={announced.get(openEvent.id)}
          view={route.view}
        />
      )}
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pt-7 sm:px-8">
        <Page route={route} query={query} />
      </main>
      <SiteFooter />
    </div>
  )
}

const NotFound = NotFoundPage

const SITE = 'CS2 Prediction Lab'

/** The browser tab's title: the page, then the event, then the site. */
export function pageTitle(route: Route): string {
  const named = (...parts: string[]) => [...parts, SITE].join(' · ')
  switch (route.page) {
    case 'home':
      return SITE
    case 'events':
      return named('All events')
    case 'teams':
      return named('Teams')
    case 'track-record':
      return named('Track record')
    case 'methodology':
      return named('Methodology')
    case 'event': {
      const event = eventSummaries.find((e) => e.id === route.eventId)
      const config = eventConfig(route.eventId)
      if (!event) return named('Page not found')
      const tab = config && eventTabs(config).find((t) => sameTab(t.view, route.view))
      return tab && route.view.tab !== 'overview' ? named(tab.label, event.name) : named(event.name)
    }
    case 'not-found':
    case 'redirect':
      return named('Page not found')
  }
}

function Page({ route, query }: { route: Route; query: URLSearchParams }) {
  switch (route.page) {
    case 'home':
      return <HomePage />
    case 'events':
      return <AllEventsPage query={query} />
    case 'event': {
      const summary = eventSummaries.find((e) => e.id === route.eventId)
      if (!summary) return <NotFound />
      if (summary.kind === 'announced') {
        const event = announced.get(summary.id)
        // Only the overview works before the field and stages are known; the other tabs are greyed.
        return event && route.view.tab === 'overview' ? (
          <UpcomingPage event={event} />
        ) : (
          <NotFound />
        )
      }
      return (
        <WithEvent eventId={route.eventId}>
          {(event) => <EventPage event={event} summary={summary} view={route.view} query={query} />}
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

function EventPage(props: {
  event: EventData
  summary: EventSummary
  view: EventView
  query: URLSearchParams
}) {
  const { event, summary, view, query } = props
  // A backtest has no picks and no saved bookmaker odds: no Pick'Em or Market odds tab.
  if (event.config.backtest && (view.tab === 'pickem' || view.tab === 'market')) return <NotFound />
  switch (view.tab) {
    case 'overview':
      return <OverviewPage event={event} summary={summary} />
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
