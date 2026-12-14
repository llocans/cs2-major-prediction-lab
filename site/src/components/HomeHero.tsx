import { countdown } from '../lib/event-list.ts'
import { pct } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'
import { visitorToday } from './EventCards.tsx'
import { headline, homeEvents, liveStage, OperatorBackdrop } from './HomeParts.tsx'

/**
 * The hero line and the one line under it (review round 3, line C): what the site is, the model's
 * odds against the bookmakers' on every match, value picks saved before each round, scored after.
 * Never "AI": the model is team ratings plus a Monte Carlo simulation.
 */
const COPY = {
  title: 'Find the gap.',
  line: "Our model's odds against the bookmakers' on every match of the big CS2 events. Value picks saved before each round, scored after.",
}

/** The site as the home page's lead: what it does in a line, what is on, the numbers. */
export function HomeTop() {
  const { live, upcoming } = homeEvents()
  const numbers = headline()
  const on = live[0] ?? upcoming[0]
  const stage = live[0] && liveStage(live[0])
  return (
    <section
      aria-label="CS2 Prediction Lab"
      className="top-image relative overflow-hidden bg-banner text-banner-ink"
    >
      <OperatorBackdrop />
      <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-x-14 gap-y-8 px-4 pt-8 pb-8 sm:px-8 lg:pt-12 lg:pb-11">
        <div className="min-w-0 flex-[1_1_560px]">
          <h1 className="max-w-[880px] text-balance font-display text-[44px] font-extrabold uppercase leading-[0.9] lg:text-[72px]">
            {COPY.title}
          </h1>
          <p className="mt-4 max-w-[640px] text-base text-banner-ink-2 lg:text-[17px]">
            {COPY.line}
          </p>
          {on && (
            <a
              href={eventHref(on.id, stage?.view ?? { tab: 'overview' })}
              className="mt-6 inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-sm bg-banner-ink px-[18px] py-2.5 text-sm font-semibold text-banner"
            >
              {on.status === 'live' && (
                <span
                  className="h-[7px] w-[7px] shrink-0 rounded-full bg-banner-live"
                  aria-hidden="true"
                />
              )}
              <span>
                {on.status === 'live'
                  ? `Live: ${on.name}`
                  : `Next: ${on.name}, ${countdown(on.start, visitorToday())}`}
              </span>
              <span aria-hidden="true">→</span>
            </a>
          )}
        </div>
        <dl className="grid grid-cols-3 gap-x-8 gap-y-1 lg:gap-x-12">
          {[
            { label: 'Events followed', value: String(numbers.events) },
            { label: 'Matches predicted', value: String(numbers.scored) },
            {
              label: 'Favourite won',
              value: numbers.scored > 0 ? pct(numbers.won / numbers.scored) : 'TBA',
            },
          ].map((item) => (
            <div key={item.label} className="flex flex-col-reverse justify-end">
              <dt className="mt-1 text-xs text-banner-ink-3 lg:text-[13px]">{item.label}</dt>
              <dd className="num font-display text-4xl font-bold leading-none lg:text-[56px]">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
