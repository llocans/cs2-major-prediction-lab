import type { EventSummary } from '../lib/event-summary.ts'
import { pct } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'
import { headline, homeEvents, liveStage, OperatorBackdrop } from './HomeParts.tsx'

/**
 * The first word of the hero title, in the model's orange. "AI" is the user's choice (review round
 * 5), made knowing the model is team ratings plus a Monte Carlo simulation (design.md, "Brand").
 */
const MODEL_WORD = 'AI'

/** What the site is, in two lines under the title (user's pick after the visitor review, 2026-12-22). */
const LINES = [
  "Before each match, an AI model gives both teams' chance to win.",
  'See where it disagrees with the bookmakers, and how often it was right.',
]

/** The site as the home page's lead: what it does, what is on, the numbers. */
export function HomeTop() {
  const { live, upcoming, finished } = homeEvents()
  const numbers = headline()
  // Between events the button shows what the AI has done; the next event, still without
  // predictions, is the link beside it.
  const last = finished.find((e) => e.champion)
  const on = live[0] ?? last ?? upcoming[0]
  const next = !live[0] && last ? upcoming[0] : undefined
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
            {LINES.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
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
              {/* The name only: the countdown is on the event's season tile (review round 6). */}
              <span className="text-balance">{heroLabel(on)}</span>
              <span aria-hidden="true">→</span>
            </a>
          )}
          {next && (
            <a
              href={eventHref(next.id, { tab: 'overview' })}
              className="ml-5 inline-flex min-h-11 items-center text-sm text-banner-ink-2 underline underline-offset-4 max-sm:ml-0 max-sm:flex"
            >
              {heroLabel(next)}
            </a>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-10 gap-y-1 lg:gap-x-14">
          {/* Every match counted: the confident calls' share alone read as the whole record. */}
          <Stat
            value={numbers.scored > 0 ? pct(numbers.favouriteWon / numbers.scored) : 'TBA'}
            label="of all matches called right"
            sub={
              numbers.scored > 0
                ? `${numbers.favouriteWon} of ${numbers.scored}; guessing gets about 50%`
                : undefined
            }
          />
          {/* Confident calls: favourites the AI gave 70% or more, and how many won (Track record's
              calibration). The label names that group, so the share is not read as the hit rate of
              every favourite. In the win green: picks that came right. */}
          <Stat
            value={confident.matches > 0 ? pct(confident.won / confident.matches) : 'TBA'}
            label="of AI's 70%+ favourites won"
            tone={confident.matches > 0 ? 'win' : undefined}
            sub={
              confident.matches > 0
                ? `${confident.won} of ${confident.matches} games correct`
                : undefined
            }
          />
        </dl>
      </div>
    </section>
  )
}

const heroLabel = (event: EventSummary) =>
  event.status === 'live'
    ? `Live: ${event.name}`
    : event.status === 'finished'
      ? `How AI did at ${event.name}`
      : `Next: ${event.name}`

function Stat(props: { value: string; label: string; sub?: string; tone?: 'win' }) {
  return (
    <div className="flex max-w-[230px] flex-col-reverse justify-end">
      <dt className="mt-1.5 text-balance text-xs leading-snug text-banner-ink-3 lg:text-[13px]">
        <span className="block text-banner-ink-2">{props.label}</span>
        {props.sub && <span className="block">{props.sub}</span>}
      </dt>
      <dd
        // The banners' green (the win colour on their dark ground).
        className={`num whitespace-nowrap font-display text-4xl font-bold leading-none lg:text-[56px] ${props.tone === 'win' ? 'text-banner-finished' : ''}`}
      >
        {props.value}
      </dd>
    </div>
  )
}
