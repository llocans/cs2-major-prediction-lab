import { Page, PageHeader } from '../components/Page.tsx'
import { eventSummaries } from '../lib/data.ts'
import { shortDate } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'

const STATUS = { live: 'Live', upcoming: 'Upcoming', finished: 'Finished' } as const

/**
 * Every event we follow, as a plain list. Stands in for the home page and All events until their
 * A2 pages are built (docs/visual-upgrade-plan.md, phase 5).
 */
export function EventsPage({ title }: { title: string }) {
  return (
    <Page>
      <PageHeader title={title} subtitle="Every event we follow." />
      <ol className="divide-y divide-rule border-y border-rule">
        {eventSummaries.map((event) => (
          <li key={event.id}>
            <a
              href={eventHref(event.id, { tab: 'overview' })}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3 hover:bg-paper-2"
            >
              <span className="font-display text-xl font-semibold">{event.name}</span>
              <span className="num text-sm text-ink-2">
                {shortDate(event.start)}–{shortDate(event.end)}
              </span>
              <span className="text-sm text-ink-3">
                {STATUS[event.status]} · {event.location.city}, {event.location.country} ·{' '}
                {event.teamCount} teams
              </span>
            </a>
          </li>
        ))}
      </ol>
    </Page>
  )
}
