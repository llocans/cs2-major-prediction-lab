import { type CSSProperties, useEffect, useLayoutEffect, useState } from 'react'
import { stageSeeds } from '../../engine/swiss/stage-seeds.ts'
import { BRAND_ART } from './components/Brand.tsx'
import { EventBanner, eventTabs, sameTab } from './components/EventBanner.tsx'
import { HomeTop } from './components/HomeHero.tsx'
import { PageBanner } from './components/PageBanner.tsx'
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
import { shortDate } from './lib/format.ts'
import { type EventView, type Route, useLocation } from './lib/router.ts'
import { displayName, teamRows } from './lib/team-list.ts'
import { AccuracyPage } from './pages/AccuracyPage.tsx'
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
import { TeamsPage } from './pages/TeamsPage.tsx'
import { TrackRecordPage } from './pages/TrackRecordPage.tsx'
import { UpcomingPage } from './pages/UpcomingPage.tsx'

export function App() {
  const { route, query } = useLocation(currentEventId)
  const openEvent =
    route.page === 'event' ? eventSummaries.find((e) => e.id === route.eventId) : undefined
  const banner = route.page !== 'teams' || isListed(route.teamId) ? BANNERS[route.page] : undefined
  // A new page starts at the top and names itself in the tab; a what-if or a selected team (the
  // query) changes neither. A team panel is over the Teams list, so the list keeps its place.
  const page = JSON.stringify(route)
  const scrollPage = route.page === 'teams' ? route.page : page
  useEffect(() => {
    if (scrollPage) window.scrollTo(0, 0)
  }, [scrollPage])
  useEffect(() => {
    document.title = pageTitle(JSON.parse(page) as Route)
  }, [page])
  // The header sits on the page's own top image when it has one (theme.css, "over"); else it shows
  // its own crop of the brand image.
  const over = route.page === 'home' || banner !== undefined || openEvent !== undefined
  useLayoutEffect(() => {
    document.documentElement.dataset.head = over ? 'over' : 'bar'
  }, [over])
  // An event's pages carry its colour: it leads there (theme.css, `data-event`).
  const eventFrame = openEvent
    ? { 'data-event': '', style: { '--event': openEvent.look.colour } as CSSProperties }
    : {}
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        route={route}
        openEventId={openEvent?.id}
        switcherEventId={openEvent?.id ?? currentEventId}
        over={over}
      />
      {route.page === 'home' && <HomeTop />}
      {banner && <PageBanner {...banner} art={BRAND_ART.file} position={BRAND_ART.banner} />}
      <div className="flex flex-1 flex-col" {...eventFrame}>
        {route.page === 'event' && openEvent && (
          <EventBanner
            event={openEvent}
            config={eventConfig(openEvent.id)}
            announced={announced.get(openEvent.id)}
            view={route.view}
          />
        )}
        {/* A screen high while an event's files load, so the footer does not jump down the page. */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pt-7 empty:min-h-screen sm:px-8">
          <Page route={route} query={query} />
        </main>
      </div>
      <SiteFooter />
    </div>
  )
}

const NotFound = NotFoundPage

/** The site-wide pages with a banner over the site's image. */
const BANNERS: Partial<Record<Route['page'], { title: string; text: string }>> = {
  events: {
    title: 'All events',
    text: 'Every event we follow: on now, coming up and finished.',
  },
  teams: {
    title: 'Teams',
    text: 'Every team the model rates. Ratings move after every match at any event we follow.',
  },
  'track-record': {
    title: 'Track record',
    text: 'How the model has done at every event. Each prediction is saved before its round and never changed.',
  },
  methodology: { title: 'Methodology', text: 'How the odds on this site are made.' },
}

/** `#/teams` itself, or a team the model rates. */
const isListed = (teamId: string | undefined) =>
  teamId === undefined || teamRows.some((r) => r.teamId === teamId)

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
      if (!isListed(route.teamId)) return named('Page not found')
      return route.teamId ? named(displayName(route.teamId), 'Teams') : named('Teams')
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
      // Shows none of the event's data while it is rebuilt, so it does not wait for its files.
      if (route.view.tab === 'pickem' && !eventConfig(summary.id)?.backtest) return <PickemPage />
      return (
        <WithEvent eventId={route.eventId}>
          {(event) => <EventPage event={event} summary={summary} view={route.view} query={query} />}
        </WithEvent>
      )
    }
    case 'teams':
      return isListed(route.teamId) ? (
        <TeamsPage teamId={route.teamId} query={query} />
      ) : (
        <NotFound />
      )
    case 'track-record':
      return <TrackRecordPage query={query} />
    case 'methodology':
      return <MethodologyPage />
    case 'not-found':
    case 'redirect':
      return <NotFound />
  }
}

/** Loads an event's heavy files (once per event) and renders the page with it. */
export function WithEvent(props: {
  eventId: string
  children: (event: EventData) => React.ReactNode
}) {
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
    // No Pick'Em outside Majors, and no Market odds for a backtest (no saved odds): no tab either.
    case 'pickem':
      return event.config.backtest || !event.config.pickem ? <NotFound /> : <PickemPage />
    case 'market':
      if (event.config.backtest) return <NotFound />
      return <MarketOddsPage event={event} stageId={view.stageId} />
    case 'accuracy':
      return <AccuracyPage event={event} query={query} />
  }
}
