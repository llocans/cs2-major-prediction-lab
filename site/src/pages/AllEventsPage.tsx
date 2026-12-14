import { FinishedRow, teams, UpcomingCard } from '../components/EventCards.tsx'
import { Page, PageHeader } from '../components/Page.tsx'
import { TeamLogo } from '../components/TeamLogo.tsx'
import { eventSummaries, highlights, lightEvent, teamName } from '../lib/data.ts'
import { dateRange, groupEvents } from '../lib/event-list.ts'
import type { EventSummary } from '../lib/event-summary.ts'
import { pct } from '../lib/format.ts'
import { eventHref, setQuery } from '../lib/router.ts'

const FILTERS = ['all', 'live', 'upcoming', 'finished'] as const
type Filter = (typeof FILTERS)[number]
const LABEL: Record<Filter, string> = {
  all: 'All',
  live: 'Live',
  upcoming: 'Upcoming',
  finished: 'Finished',
}

/**
 * Every event we follow (canvas `AllEvents`): filter buttons with counts, the live event as a wide
 * card with its favourite, upcoming events as cards, finished events as rows. The filter is in the
 * address (`?show=`), so a filtered list can be shared.
 */
export function AllEventsPage({ query }: { query: URLSearchParams }) {
  const asked = query.get('show')
  const filter: Filter = FILTERS.find((f) => f === asked) ?? 'all'
  const count = (f: Filter) =>
    f === 'all' ? eventSummaries.length : eventSummaries.filter((e) => e.status === f).length
  const groups = groupEvents(eventSummaries).filter(
    (group) => filter === 'all' || group.label.toLowerCase() === filter,
  )
  const choose = (f: Filter) => {
    const next = new URLSearchParams(query)
    if (f === 'all') next.delete('show')
    else next.set('show', f)
    setQuery(next)
  }
  return (
    <Page>
      <PageHeader
        title="All events"
        subtitle="Every event we follow: on now, coming up and finished."
      >
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => choose(f)}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-sm border px-3.5 text-sm ${filter === f ? 'border-ink bg-ink font-semibold text-paper' : 'border-rule-2 text-ink-2 hover:text-ink'}`}
            >
              {f === 'live' && count(f) > 0 && (
                <span className="h-[7px] w-[7px] rounded-full bg-live" aria-hidden="true" />
              )}
              {LABEL[f]} <span className="num">{count(f)}</span>
            </button>
          ))}
        </div>
      </PageHeader>
      {groups.length === 0 && (
        <p className="text-sm text-ink-3">
          No {LABEL[filter].toLowerCase()} events.{' '}
          <button
            type="button"
            onClick={() => choose('all')}
            className="font-semibold text-ink underline underline-offset-2"
          >
            Show all
          </button>
        </p>
      )}
      {groups.map((group) => (
        <section key={group.label}>
          <h2 className="mb-3.5 font-display text-2xl font-bold uppercase tracking-[0.02em]">
            {group.label}
          </h2>
          {group.label === 'Live' && (
            <div className="flex flex-col gap-3.5">
              {group.events.map((event) => (
                <LiveCard key={event.id} event={event} />
              ))}
            </div>
          )}
          {group.label === 'Upcoming' && (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3.5">
              {group.events.map((event) => (
                <UpcomingCard key={event.id} event={event} />
              ))}
            </div>
          )}
          {group.label === 'Finished' && (
            <div className="border-t border-rule">
              {group.events.map((event) => (
                <FinishedRow key={event.id} event={event} wide />
              ))}
            </div>
          )}
        </section>
      ))}
    </Page>
  )
}

/** A live event as a wide card with its image, facts and favourite to win. */
function LiveCard({ event }: { event: EventSummary }) {
  const top = highlights.get(event.id)?.latest?.titleOdds[0]
  const light = lightEvent(event.id)
  return (
    <a
      href={eventHref(event.id, { tab: 'overview' })}
      className="relative block overflow-hidden rounded-md border-b-2 border-banner-live bg-banner text-banner-ink"
    >
      {event.look.banner && (
        <>
          <img
            src={`art/${event.look.banner}`}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: event.look.bannerPosition ?? '50% 50%' }}
          />
          <div className="banner-layer absolute inset-0" />
          <div className="grain absolute inset-0" />
        </>
      )}
      <div className="relative flex flex-wrap items-end justify-between gap-6 px-5 py-6 sm:px-7">
        <div className="min-w-0">
          <span className="rounded-sm bg-banner-live px-2 py-0.5 font-display text-xs font-bold uppercase tracking-[0.12em] text-banner-on-status">
            Live
          </span>
          <p className="mt-3 font-display text-4xl font-bold uppercase leading-[0.95]">
            {event.name}
          </p>
          <p className="num mt-2 text-sm text-banner-ink-3">
            {event.location.city} · {dateRange(event.start, event.end)} · {teams(event)}
          </p>
        </div>
        <div>
          {top && light && (
            <>
              <p className="text-xs uppercase tracking-wider text-banner-ink-3">Favourite to win</p>
              <p className="mt-1 flex items-center gap-2.5">
                <TeamLogo teamId={top.teamId} size="lg" onDark />
                <span className="font-display text-2xl font-bold uppercase">
                  {teamName(light, top.teamId)}
                </span>
                <span className="num font-display text-[32px] font-bold text-banner-accent">
                  {pct(top.p)}
                </span>
              </p>
            </>
          )}
          <p className="mt-2 text-sm text-banner-ink-2">Open the event →</p>
        </div>
      </div>
    </a>
  )
}
