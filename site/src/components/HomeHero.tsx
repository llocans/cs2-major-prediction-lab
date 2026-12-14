import { countdown } from '../lib/event-list.ts'
import { pct } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'
import { visitorToday } from './EventCards.tsx'
import { headline, homeEvents, liveStage, OperatorBackdrop } from './HomeParts.tsx'

/**
 * The first word of the hero title, in the model's orange (review round 4). "Model", not "AI": the
 * model is team ratings plus a Monte Carlo simulation (design.md, "Brand").
 */
const MODEL_WORD = 'Model'

/** What the site is, in two lines under the title (user, review round 4). */
const LINES = ["Our model's odds against the bookmakers.", 'Value picks saved before each round.']

/** The site as the home page's lead: what it does, what is on, the numbers. */
export function HomeTop() {
  const { live, upcoming } = homeEvents()
  const numbers = headline()
  const on = live[0] ?? upcoming[0]
  const stage = live[0] && liveStage(live[0])
  const confident = numbers.confident
  return (
    <section
      aria-label="CS2 Prediction Lab"
      className="top-image relative overflow-hidden bg-banner text-banner-ink"
    >
      <OperatorBackdrop />
      <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-x-14 gap-y-8 px-4 pt-8 pb-8 sm:px-8 lg:pt-12 lg:pb-11">
        <div className="min-w-0 flex-[1_1_560px]">
          <h1 className="font-display text-[44px] font-extrabold uppercase leading-[0.9] lg:text-[72px]">
            <span className="text-banner-accent">{MODEL_WORD}</span>{' '}
            <span className="text-[0.6em]">vs</span> Market
          </h1>
          <p className="mt-4 max-w-[640px] text-base text-banner-ink-2 lg:text-[17px]">
            <span className="block">{LINES[0]}</span>
            <span className="block">{LINES[1]}</span>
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
              <span className="text-balance">
                {on.status === 'live'
                  ? `Live: ${on.name}`
                  : `Next: ${on.name}, ${countdown(on.start, visitorToday())}`}
              </span>
              <span aria-hidden="true">→</span>
            </a>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-10 gap-y-1 lg:gap-x-14">
          <Stat value={String(numbers.scored)} label="matches predicted" />
          {/* Confident calls: favourites we gave 70% or more, and how many won (Track record's
              calibration), with what we said beside it so the share is not read as a hit rate. */}
          <Stat
            value={confident.matches > 0 ? pct(confident.won / confident.matches) : 'TBA'}
            label="of our 70%+ favourites won"
            sub={
              confident.matches > 0
                ? `${confident.won} of ${confident.matches} · we said ${pct(confident.pSum / confident.matches)} on average`
                : undefined
            }
          />
        </dl>
      </div>
    </section>
  )
}

function Stat(props: { value: string; label: string; sub?: string }) {
  return (
    <div className="flex max-w-[230px] flex-col-reverse justify-end">
      <dt className="mt-1.5 text-balance text-xs leading-snug text-banner-ink-3 lg:text-[13px]">
        <span className="block text-banner-ink-2">{props.label}</span>
        {props.sub && <span className="block">{props.sub}</span>}
      </dt>
      <dd className="num whitespace-nowrap font-display text-4xl font-bold leading-none lg:text-[56px]">
        {props.value}
      </dd>
    </div>
  )
}
