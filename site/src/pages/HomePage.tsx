import type { ReactNode } from 'react'
import {
  AllEventsLink,
  Empty,
  FinishedCard,
  homeEvents,
  LiveCard,
  NothingLive,
  SeasonRail,
  UpcomingRow,
} from '../components/HomeParts.tsx'
import { HomeValuePicks } from '../components/HomeValuePicks.tsx'
import { Page } from '../components/Page.tsx'

/**
 * The home page under its hero (`HomeTop`): the season in date order, then a calm board of three
 * columns (Live, Upcoming, Finished), each with an honest empty state, and the value picks to close.
 */
/**
 * Upcoming rows on the board; the season row above shows every event, so the column stays short
 * and the board's three columns keep one height (no empty run under Live and Finished).
 */
const UPCOMING_SHOWN = 3

export function HomePage() {
  const { live, upcoming, finished } = homeEvents()
  const liveColumn = (
    <Column title="Live" count={live.length} live>
      {live.length > 0 ? (
        <div className="flex flex-col gap-3">
          {live.map((event) => (
            <LiveCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <NothingLive next={upcoming[0]} />
      )}
    </Column>
  )
  const upcomingColumn = (
    <Column title="Upcoming" count={upcoming.length}>
      {upcoming.length > 0 ? (
        upcoming
          .slice(0, UPCOMING_SHOWN)
          .map((event) => <UpcomingRow key={event.id} event={event} />)
      ) : (
        <Empty>No events announced yet.</Empty>
      )}
      <span className="mt-auto pt-2">
        <AllEventsLink show="upcoming" more={Math.max(0, upcoming.length - UPCOMING_SHOWN)} />
      </span>
    </Column>
  )
  return (
    <Page className="gap-12">
      <SeasonRail />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {liveColumn}
        {upcomingColumn}
        <Column
          title="Finished"
          count={finished.length}
          // As tall as its rows: one finished event left an empty block under it (ui-reviewer).
          className="self-start md:col-span-2 xl:col-span-1"
        >
          {finished.length > 0 ? (
            finished.map((event) => <FinishedCard key={event.id} event={event} />)
          ) : (
            <Empty>No finished events yet.</Empty>
          )}
          <span className="mt-auto pt-2">
            <AllEventsLink show="finished" />
          </span>
        </Column>
      </div>
      <HomeValuePicks />
    </Page>
  )
}

/** One column of the board: a header strip (theme.css `--strip`), then its list. */
function Column(props: {
  title: string
  count?: number
  live?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <section
      className={`flex min-w-0 flex-col overflow-hidden rounded-md border border-rule bg-paper-2 ${props.className ?? ''}`}
    >
      <h2 className="flex items-center gap-2.5 border-b border-rule bg-strip px-4 py-3 font-display text-xl font-bold uppercase tracking-[0.02em]">
        {props.title}
        {props.count !== undefined && <span className="num text-ink-3">{props.count}</span>}
        {props.live && (props.count ?? 0) > 0 && (
          <span className="h-2 w-2 rounded-full bg-live" aria-hidden="true" />
        )}
      </h2>
      <div className="flex flex-1 flex-col px-4 py-3">{props.children}</div>
    </section>
  )
}
