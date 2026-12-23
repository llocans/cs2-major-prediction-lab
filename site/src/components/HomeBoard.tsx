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

/** Rows in the Upcoming and Finished columns; the season row above shows every event. */
const ROWS = 3

/**
 * Home's board of three columns (Live, Upcoming, Finished), each with an honest empty state. From
 * 768 to 1279 px it has two, as even as the events allow (user's pick, 2026-12-22): Live above
 * Finished beside a longer Upcoming; with two events live, Live beside Upcoming above Finished.
 * `events` is for the variants page (`site/src/lab/`); the site uses the default.
 */
export function HomeBoard(props: { events?: ReturnType<typeof homeEvents> }) {
  const { live, upcoming, finished } = props.events ?? homeEvents()
  const shown = finished.slice(0, ROWS)
  const liveAlone = live.length > 1
  // Beside Live and Finished: four rows are as high as Live, then one per finished event.
  const rowsBeside = liveAlone ? ROWS : 4 + Math.max(1, shown.length)
  // Three columns: with two events live, their cards are as high as four rows.
  const rowsAcross = liveAlone ? ROWS + 1 : ROWS
  // Too few events to fill the two-column height: the card ends after its last row.
  const short = !liveAlone && upcoming.length < rowsBeside
  const more = (rows: number) => (
    <AllEventsLink show="upcoming" more={Math.max(0, upcoming.length - rows)} />
  )
  return (
    <div className="grid gap-4 md:grid-cols-2 md:grid-rows-[1fr_auto] xl:grid-cols-3 xl:grid-rows-1">
      <Column
        title="Live"
        count={live.length}
        live
        className={
          liveAlone ? 'md:row-span-2 md:self-start xl:row-span-1 xl:self-stretch' : undefined
        }
      >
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
        className={`md:col-start-2 md:row-start-1 ${liveAlone ? '' : 'md:row-span-2 xl:row-span-1'} ${short ? 'md:max-xl:self-start' : ''}`}
      >
        {upcoming.length > 0 ? (
          upcoming
            .slice(0, Math.max(rowsBeside, rowsAcross))
            .map((event, i) => (
              <UpcomingRow
                key={event.id}
                event={event}
                className={rowClass(i, rowsBeside, rowsAcross)}
              />
            ))
        ) : (
          <Empty>No events announced yet.</Empty>
        )}
        <span className="mt-auto pt-2">
          <span className="md:max-xl:hidden">{more(rowsAcross)}</span>
          <span className="hidden md:max-xl:inline">{more(rowsBeside)}</span>
        </span>
      </Column>
      <Column
        title="Finished"
        count={finished.length}
        className={`md:row-start-2 xl:col-start-3 xl:row-start-1 xl:self-start ${liveAlone ? 'md:col-start-2' : 'md:col-start-1'}`}
      >
        {finished.length > 0 ? (
          shown.map((event) => <FinishedCard key={event.id} event={event} />)
        ) : (
          <Empty>No finished events yet.</Empty>
        )}
        <span className="mt-auto pt-2">
          <AllEventsLink show="finished" more={finished.length - shown.length} />
        </span>
      </Column>
    </div>
  )
}

/** Row `i` shows below 768 px while under ROWS, and from there up to its layout's own count. */
function rowClass(i: number, beside: number, across: number): string {
  const phone = i < ROWS ? 'grid' : 'hidden'
  const two = i < beside ? 'md:max-xl:grid' : 'md:max-xl:hidden'
  return `${phone} ${two} ${i < across ? 'xl:grid' : 'xl:hidden'}`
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
      className={`flex min-w-0 flex-col overflow-hidden rounded-md border border-rule bg-panel ${props.className ?? ''}`}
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
