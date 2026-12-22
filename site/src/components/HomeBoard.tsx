import type { ReactNode } from 'react'
import {
  AllEventsLink,
  Empty,
  FinishedCard,
  homeEvents,
  LiveCard,
  NothingLive,
  UpcomingRow,
} from './HomeParts.tsx'

/**
 * Upcoming rows on the board; the season row above shows every event, so the column stays short.
 * From 768 to 1279 px Upcoming stands beside two stacked columns and is longer, so no column has an
 * empty run under its rows (user's pick, 2026-12-22).
 */
const ROWS = 3
const ROWS_BESIDE_TWO = 5

/**
 * Home's board of three columns (Live, Upcoming, Finished), each with an honest empty state.
 * `events` is for the variants page (`site/src/lab/`); the site uses the default.
 */
export function HomeBoard(props: { events?: ReturnType<typeof homeEvents> }) {
  const { live, upcoming, finished } = props.events ?? homeEvents()
  const more = (rows: number) => (
    <AllEventsLink show="upcoming" more={Math.max(0, upcoming.length - rows)} />
  )
  return (
    <div className="grid gap-4 md:grid-cols-2 md:grid-rows-[1fr_auto] xl:grid-cols-3 xl:grid-rows-1">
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
      <Column
        title="Upcoming"
        count={upcoming.length}
        className="md:col-start-2 md:row-span-2 md:row-start-1 xl:row-span-1"
      >
        {upcoming.length > 0 ? (
          upcoming
            .slice(0, ROWS_BESIDE_TWO)
            .map((event, i) => (
              <UpcomingRow
                key={event.id}
                event={event}
                className={i < ROWS ? 'grid' : 'hidden md:max-xl:grid'}
              />
            ))
        ) : (
          <Empty>No events announced yet.</Empty>
        )}
        <span className="mt-auto pt-2">
          <span className="md:max-xl:hidden">{more(ROWS)}</span>
          <span className="hidden md:max-xl:inline">{more(ROWS_BESIDE_TWO)}</span>
        </span>
      </Column>
      <Column
        title="Finished"
        count={finished.length}
        className="md:col-start-1 md:row-start-2 xl:col-start-3 xl:row-start-1 xl:self-start"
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
