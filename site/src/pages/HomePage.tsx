import type { ReactNode } from 'react'
import { FinishedRow } from '../components/EventCards.tsx'
import {
  AllEventsLink,
  Empty,
  homeEvents,
  LiveCard,
  NextMatches,
  NothingLive,
  OurRecord,
  recordEvent,
  SeasonRail,
  UpcomingRow,
} from '../components/HomeParts.tsx'
import { Page } from '../components/Page.tsx'
import { useVariant } from '../lib/variants.ts'

/**
 * The home page under its hero (`HomeTop`): the season in date order, then a calm board of three
 * columns, each with an honest empty state. Two mixes to choose from (`lib/variants.ts`, "home"):
 * Live, Upcoming and Finished, or Live with its next matches, Upcoming and our record.
 */
export function HomePage() {
  const variant = useVariant('home')
  const { live, upcoming, finished } = homeEvents()
  const record = recordEvent()
  const liveColumn = (
    <Column title="Live" count={live.length} live>
      {live.length > 0 ? (
        <div className="flex flex-col gap-3">
          {live.map((event) => (
            <div key={event.id}>
              <LiveCard event={event} />
              {variant === 'b' && <NextMatches event={event} />}
            </div>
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
      {variant === 'a' ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {liveColumn}
            {upcomingColumn}
            <Column title="Finished" count={finished.length}>
              {finished.length > 0 ? (
                finished.map((event) => <FinishedRow key={event.id} event={event} />)
              ) : (
                <Empty>No finished events yet.</Empty>
              )}
              <span className="mt-auto pt-2">
                <AllEventsLink show="finished" />
              </span>
            </Column>
          </div>
          {record && (
            <div className="max-w-3xl">
              <OurRecord event={record} />
            </div>
          )}
        </>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {liveColumn}
          {upcomingColumn}
          <Column title="Our record">
            {record ? <OurRecord event={record} bare /> : <Empty>No match predicted yet.</Empty>}
          </Column>
        </div>
      )}
    </Page>
  )
}

/** One column of the board: a header strip (theme.css `--strip`), then its list. */
function Column(props: { title: string; count?: number; live?: boolean; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-md border border-rule bg-paper-2">
      <h2 className="brand-tick flex items-center gap-2.5 border-b border-rule bg-strip px-4 py-3 font-display text-xl font-bold uppercase tracking-[0.02em]">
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
