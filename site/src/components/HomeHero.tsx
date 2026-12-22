import type { EventSummary } from '../lib/event-summary.ts'
import { pct } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'
import { headline, homeEvents, liveStage, OperatorBackdrop } from './HomeParts.tsx'

/**
 * The first word of the hero title, in the model's orange. "AI" is the user's choice (review round
 * 5), made knowing the model is team ratings plus a Monte Carlo simulation (design.md, "Brand").
 */
const MODEL_WORD = 'AI'

/** What the site is, in two lines under the title (user, review round 5). */
const LINES = ["AI model's odds against the bookmakers.", 'Value picks before each game.']

/** Other words and links for the variants page (`site/src/lab/`); the site uses none of them. */
export interface HeroChanges {
  lines?: string[]
  /** The hit rate over every match in place of the match count. */
  overall?: boolean
  /** With nothing live, how the last event went: as the button, or as a link beside it. */
  last?: 'button' | 'link'
  events?: ReturnType<typeof homeEvents>
  numbers?: ReturnType<typeof headline>
}

/** The site as the home page's lead: what it does, what is on, the numbers. */
export function HomeTop({ lines = LINES, overall, last, ...data }: HeroChanges) {
  const { live, upcoming, finished } = data.events ?? homeEvents()
  const numbers = data.numbers ?? headline()
  const next = live[0] ?? upcoming[0]
  const done = live[0] ? undefined : finished.find((e) => e.champion)
  const on = last === 'button' && done ? done : next
  const beside = on === next ? last && done : next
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
            {lines.map((line) => (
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
          {last && beside && (
            <a
              href={eventHref(beside.id, { tab: 'overview' })}
              className="ml-5 inline-flex min-h-11 items-center text-sm text-banner-ink-2 underline underline-offset-4 max-sm:ml-0 max-sm:flex"
            >
              {heroLabel(beside)}
            </a>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-10 gap-y-1 lg:gap-x-14">
          {overall ? (
            <Stat
              value={pct(numbers.favouriteWon / numbers.scored)}
              label="of all matches called right"
              sub={`${numbers.favouriteWon} of ${numbers.scored}; guessing gets about 50%`}
            />
          ) : (
            <Stat value={String(numbers.scored)} label="matches predicted" />
          )}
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
