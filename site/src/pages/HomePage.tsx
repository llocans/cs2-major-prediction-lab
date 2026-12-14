import { FinishedRow, UpcomingCard } from '../components/EventCards.tsx'
import { Page } from '../components/Page.tsx'
import { eventConfig, eventSummaries, highlights, lightEvent, teamShortName } from '../lib/data.ts'
import { heroEvent } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { pct } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'

const AllEventsLink = () => (
  <a
    href="#/events"
    className="inline-flex min-h-6 items-center text-sm text-ink-3 hover:text-ink max-lg:min-h-11"
  >
    All events →
  </a>
)

const Heading = ({ children }: { children: string }) => (
  <h2 className="font-display text-2xl font-bold uppercase tracking-[0.02em]">{children}</h2>
)

/**
 * The home page under the hero (canvas `ArenaImgOperator`, `PhHome`): the live event's next
 * matches, upcoming events as cards, finished events with their winner, and our record.
 */
export function HomePage() {
  const hero = heroEvent(eventSummaries)
  // The hero already shows the next event when nothing is live.
  const upcoming = eventSummaries
    .filter((e) => e.status === 'upcoming' && !(hero?.status === 'upcoming' && e.id === hero.id))
    .sort((a, b) => a.start.localeCompare(b.start))
  const finished = eventSummaries.filter((e) => e.status === 'finished')
  // Our record at the newest event that has scored predictions.
  const recordEvent = eventSummaries.find((e) => (highlights.get(e.id)?.scored ?? 0) > 0)
  return (
    <Page className="gap-12">
      {hero?.status === 'live' && <NextMatches event={hero} />}
      {upcoming.length > 0 ? (
        <section>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-4">
            <Heading>Upcoming</Heading>
            <AllEventsLink />
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3.5">
            {upcoming.map((event) => (
              <UpcomingCard key={event.id} event={event} />
            ))}
          </div>
        </section>
      ) : (
        <p className="flex flex-wrap items-baseline justify-between gap-4 border-b border-rule pb-3 text-sm text-ink-3">
          <span>
            <span className="font-display text-base font-bold uppercase tracking-[0.02em] text-ink">
              Upcoming
            </span>{' '}
            · No events announced yet.
          </span>
          <AllEventsLink />
        </p>
      )}
      <div className="flex flex-wrap gap-x-14 gap-y-12">
        <section className="min-w-0 flex-[999_1_520px]">
          <div className="mb-2">
            <Heading>Finished</Heading>
          </div>
          {finished.length > 0 ? (
            finished.map((event) => <FinishedRow key={event.id} event={event} />)
          ) : (
            <p className="text-sm text-ink-3">No finished events yet.</p>
          )}
        </section>
        {recordEvent && <OurRecord event={recordEvent} />}
      </div>
    </Page>
  )
}

/** The live event's matches still to play, from its latest snapshot. */
function NextMatches({ event }: { event: EventSummary }) {
  const latest = highlights.get(event.id)?.latest
  const light = lightEvent(event.id)
  const stage = eventConfig(event.id)?.stages.find((s) => s.id === latest?.stageId)
  if (!latest || !light || !stage || latest.nextMatches.length === 0) return null
  const href = eventHref(
    event.id,
    stage.type === 'swiss' ? { tab: 'stage', stageId: stage.id } : { tab: 'playoffs' },
  )
  return (
    <section>
      <p className="mb-2.5 text-[13px] text-ink-3">Next matches · {stage.name}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-px overflow-hidden rounded-md border border-rule bg-rule">
        {latest.nextMatches.map((match) => {
          const aFavoured = match.pA >= 0.5
          return (
            <a
              key={`${match.teamA}-${match.teamB}`}
              href={href}
              className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 bg-paper px-[18px] py-3.5 hover:bg-paper-2"
            >
              <span className={aFavoured ? 'font-medium' : 'text-ink-3'}>
                {teamShortName(light, match.teamA)}
              </span>
              <span
                className={`num font-display text-[19px] font-semibold ${aFavoured ? 'text-accent' : 'text-ink-4'}`}
              >
                {pct(match.pA)}
              </span>
              <span className={aFavoured ? 'text-ink-3' : 'font-medium'}>
                {teamShortName(light, match.teamB)}
              </span>
              <span
                className={`num font-display text-[19px] font-semibold ${aFavoured ? 'text-ink-4' : 'text-accent'}`}
              >
                {pct(1 - match.pA)}
              </span>
            </a>
          )
        })}
      </div>
    </section>
  )
}

/** How often the model's favourite won at one event, in all and per stage. */
function OurRecord({ event }: { event: EventSummary }) {
  const record = highlights.get(event.id)
  if (!record) return null
  return (
    <section className="flex-[1_1_300px]">
      <div className="mb-2">
        <Heading>Our record</Heading>
      </div>
      <a
        href={eventHref(event.id, { tab: 'accuracy' })}
        className="flex items-baseline gap-3 border-b border-rule pt-2.5 pb-3.5 hover:bg-paper-2"
      >
        <span className="num font-display text-5xl font-bold leading-none">
          {pct(record.favouriteWon / record.scored)}
        </span>
        <span className="text-sm text-ink-3">
          of the model's favourites won: {record.favouriteWon} of {record.scored} matches at{' '}
          {event.name}
        </span>
      </a>
      <div className="grid grid-cols-2 gap-2.5 pt-3.5 sm:grid-cols-4">
        {record.stages.map((stage) => (
          <div key={stage.stageId}>
            <p className="num font-display text-2xl font-semibold">
              {pct(stage.favouriteWon / stage.scored)}
            </p>
            <p className="text-xs text-ink-3">{stage.name}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
