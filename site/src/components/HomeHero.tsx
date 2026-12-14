import { countdown } from '../lib/event-list.ts'
import { pct } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'
import { useVariant } from '../lib/variants.ts'
import { visitorToday } from './EventCards.tsx'
import { headline, homeEvents, liveStage, OperatorBackdrop } from './HomeParts.tsx'

/**
 * The hero line and the one line under it (options in `lib/variants.ts`, "copy"). Each says only
 * what the site does: a rating model's odds, saved before each round, then checked.
 */
const COPY = {
  a: {
    title: 'Called before the round.',
    line: 'Rating-model odds for the big CS2 events. Saved before each round, scored after.',
  },
  b: {
    title: 'No hindsight.',
    line: 'Every prediction is saved before its round, then checked against the result.',
  },
  c: {
    title: 'Every call on the record.',
    line: 'Odds from a rating model, locked before each round of the big CS2 events.',
  },
} as const

/** The site as the home page's lead: what it does in a line, what is on, the numbers. */
export function HomeTop() {
  const copy = COPY[useVariant('copy')]
  const { live, upcoming } = homeEvents()
  const numbers = headline()
  const on = live[0] ?? upcoming[0]
  const stage = live[0] && liveStage(live[0])
  return (
    <section
      aria-label="CS2 Prediction Lab"
      className="relative overflow-hidden bg-banner text-banner-ink"
      style={{ borderBottom: '2px solid var(--banner-line)' }}
    >
      <OperatorBackdrop />
      <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-x-14 gap-y-8 px-4 pt-8 pb-8 sm:px-8 lg:pt-12 lg:pb-11">
        <div className="min-w-0 flex-[1_1_560px]">
          <h1 className="max-w-[860px] font-display text-[40px] font-extrabold uppercase leading-[0.92] lg:text-[60px]">
            {copy.title}
          </h1>
          <p className="mt-3 max-w-[620px] text-[15px] text-banner-ink-2">{copy.line}</p>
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
            <div key={item.label} className="flex flex-col-reverse">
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
