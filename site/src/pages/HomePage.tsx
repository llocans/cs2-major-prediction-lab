import type { ReactNode } from 'react'
import { HomeClosing } from '../components/HomeClosing.tsx'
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
import { Page } from '../components/Page.tsx'
import { useVariant } from '../lib/variants.ts'

/**
 * The home page under its hero (`HomeTop`): the season in date order, then a calm board of three
 * columns (Live, Upcoming, Finished), each with an honest empty state.
 */
export function HomePage() {
  const { live, upcoming, finished } = homeEvents()
  const end = useVariant()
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
        upcoming.map((event) => <UpcomingRow key={event.id} event={event} />)
      ) : (
        <Empty>No events announced yet.</Empty>
      )}
      <span className="mt-auto pt-2">
        <AllEventsLink show="upcoming" />
      </span>
    </Column>
  )
  return (
    <Page className="gap-12">
      <SeasonRail />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {liveColumn}
        {upcomingColumn}
        <Column title="Finished" count={finished.length} className="md:col-span-2 xl:col-span-1">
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
      <HomeClosing choice={end} />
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
          <span className="ml-auto h-2 w-2 rounded-full bg-live" aria-hidden="true" />
        )}
      </h2>
      <div className="flex flex-1 flex-col px-4 py-3">{props.children}</div>
    </section>
  )
}
