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
 * Upcoming rows on the board; the season row above shows every event, so the column stays short
 * and the board's three columns keep one height (no empty run under Live and Finished).
 */
const UPCOMING_SHOWN = 3

/** Where the board's columns sit at each width (Tailwind classes). */
export interface BoardLayout {
  grid: string
  live?: string
  upcoming?: string
  finished?: string
  /** Upcoming rows shown, when not `UPCOMING_SHOWN`. */
  rows?: number
}

const LAYOUT: BoardLayout = {
  grid: 'md:grid-cols-2 xl:grid-cols-3',
  // As tall as its rows: one finished event left an empty block under it (ui-reviewer).
  finished: 'self-start md:col-span-2 xl:col-span-1',
}

/**
 * Home's board of three columns (Live, Upcoming, Finished), each with an honest empty state.
 * `events` and `layout` are for the variants page (`site/src/lab/`); the site uses the defaults.
 */
export function HomeBoard(props: { events?: ReturnType<typeof homeEvents>; layout?: BoardLayout }) {
  const { live, upcoming, finished } = props.events ?? homeEvents()
  const layout = props.layout ?? LAYOUT
  const rows = layout.rows ?? UPCOMING_SHOWN
  return (
    <div className={`grid gap-4 ${layout.grid}`}>
      <Column title="Live" count={live.length} live className={layout.live}>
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
      <Column title="Upcoming" count={upcoming.length} className={layout.upcoming}>
        {upcoming.length > 0 ? (
          upcoming.slice(0, rows).map((event) => <UpcomingRow key={event.id} event={event} />)
        ) : (
          <Empty>No events announced yet.</Empty>
        )}
        <span className="mt-auto pt-2">
          <AllEventsLink show="upcoming" more={Math.max(0, upcoming.length - rows)} />
        </span>
      </Column>
      <Column title="Finished" count={finished.length} className={layout.finished}>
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
