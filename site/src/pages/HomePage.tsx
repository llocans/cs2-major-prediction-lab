import type { ReactNode } from 'react'
import { FinishedRow, UpcomingCard } from '../components/EventCards.tsx'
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
  SectionTitle,
  UpcomingRow,
} from '../components/HomeParts.tsx'
import { Page } from '../components/Page.tsx'
import { useVariant } from '../lib/variants.ts'

/**
 * The home page under its lead (`HomeTop`): what is live, what is coming and what has finished,
 * each with an honest empty state, plus the live event's next matches and our record. Three layouts
 * to choose from (`lib/variants.ts`, "home").
 */
export function HomePage() {
  const variant = useVariant('home')
  if (variant === 'b') return <LiveDesk />
  if (variant === 'c') return <Board />
  return <FrontPage />
}

const NO_UPCOMING = 'No events announced yet.'
const NO_FINISHED = 'No finished events yet.'

/** Option A: Live, Upcoming and Finished stacked, full width. */
function FrontPage() {
  const { live, upcoming, finished } = homeEvents()
  const record = recordEvent()
  return (
    <Page className="gap-12">
      <section>
        <SectionTitle count={live.length}>Live now</SectionTitle>
        {live.length > 0 ? (
          <div className="flex flex-col gap-4">
            {live.map((event) => (
              <LiveCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <NothingLive next={upcoming[0]} />
        )}
      </section>
      {live[0] && <NextMatches event={live[0]} />}
      <section>
        <SectionTitle count={upcoming.length} aside={<AllEventsLink show="upcoming" />}>
          Upcoming
        </SectionTitle>
        {upcoming.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3.5">
            {upcoming.map((event) => (
              <UpcomingCard key={event.id} event={event} />
            ))}
          </div>
        ) : (
          <Empty>{NO_UPCOMING}</Empty>
        )}
      </section>
      <div className="flex flex-wrap gap-x-14 gap-y-12">
        <section className="min-w-0 flex-[999_1_520px]">
          <SectionTitle count={finished.length} aside={<AllEventsLink show="finished" />}>
            Finished
          </SectionTitle>
          {finished.length > 0 ? (
            <div className="border-t border-rule">
              {finished.map((event) => (
                <FinishedRow key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <Empty>{NO_FINISHED}</Empty>
          )}
        </section>
        {record && (
          <div className="min-w-0 flex-[1_1_300px]">
            <OurRecord event={record} />
          </div>
        )}
      </div>
    </Page>
  )
}

/** Option B: the hero holds what is on; under it the next matches, the season and the results. */
function LiveDesk() {
  const { live, finished } = homeEvents()
  const record = recordEvent()
  return (
    <Page className="gap-12">
      {live[0] && <NextMatches event={live[0]} />}
      <SeasonRail />
      <div className="flex flex-wrap gap-x-14 gap-y-12">
        <section className="min-w-0 flex-[999_1_520px]">
          <SectionTitle count={finished.length}>Finished</SectionTitle>
          {finished.length > 0 ? (
            <div className="border-t border-rule">
              {finished.map((event) => (
                <FinishedRow key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <Empty>{NO_FINISHED}</Empty>
          )}
        </section>
        {record && (
          <div className="min-w-0 flex-[1_1_300px]">
            <OurRecord event={record} />
          </div>
        )}
      </div>
    </Page>
  )
}

function Column(props: { title: string; count: number; live?: boolean; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col rounded-md border border-rule bg-paper-2">
      <h2 className="flex items-center gap-2.5 border-b border-rule px-4 py-3 font-display text-xl font-bold uppercase tracking-[0.02em]">
        {props.live && props.count > 0 && (
          <span className="h-2 w-2 rounded-full bg-live" aria-hidden="true" />
        )}
        {props.title}
        <span className="num text-ink-4">{props.count}</span>
      </h2>
      <div className="flex flex-1 flex-col px-4 py-3">{props.children}</div>
    </section>
  )
}

/** Option C: a short hero, then Live, Upcoming and Finished side by side. */
function Board() {
  const { live, upcoming, finished } = homeEvents()
  const record = recordEvent()
  return (
    <Page className="gap-12">
      <div className="grid gap-4 lg:grid-cols-3">
        <Column title="Live" count={live.length} live>
          {live.length > 0 ? (
            <div className="flex flex-col gap-3">
              {live.map((event) => (
                <LiveCard key={event.id} event={event} stack />
              ))}
            </div>
          ) : (
            <NothingLive next={upcoming[0]} />
          )}
        </Column>
        <Column title="Upcoming" count={upcoming.length}>
          {upcoming.length > 0 ? (
            upcoming.map((event) => <UpcomingRow key={event.id} event={event} />)
          ) : (
            <Empty>{NO_UPCOMING}</Empty>
          )}
        </Column>
        <Column title="Finished" count={finished.length}>
          {finished.length > 0 ? (
            finished.map((event) => <FinishedRow key={event.id} event={event} />)
          ) : (
            <Empty>{NO_FINISHED}</Empty>
          )}
          <span className="mt-auto pt-2">
            <AllEventsLink />
          </span>
        </Column>
      </div>
      {live[0] && <NextMatches event={live[0]} />}
      {record && (
        <div className="max-w-3xl">
          <OurRecord event={record} />
        </div>
      )}
    </Page>
  )
}
