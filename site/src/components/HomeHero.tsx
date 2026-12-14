import type { ReactNode } from 'react'
import { countdown } from '../lib/event-list.ts'
import { pct } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'
import { useVariant } from '../lib/variants.ts'
import { visitorToday } from './EventCards.tsx'
import { headline, homeEvents, liveStage, OperatorBackdrop, signedUnits } from './HomeParts.tsx'

/**
 * What the site is, in two lines (user, review round 4): the model's odds against the bookmakers',
 * value picks saved before each round. Never "AI": the model is team ratings plus a Monte Carlo
 * simulation.
 */
const LINES = ["Our model's odds against the bookmakers.", 'Value picks saved before each round.']

/** Option b and c's short title over the two lines. */
const TITLE = { b: 'Find the gap.', c: 'Model vs market.' } as const

/** The site as the home page's lead: what it does, what is on, the numbers. */
export function HomeTop() {
  const { live, upcoming } = homeEvents()
  const numbers = headline()
  const on = live[0] ?? upcoming[0]
  const stage = live[0] && liveStage(live[0])
  const copy = useVariant('copy')
  return (
    <section
      aria-label="CS2 Prediction Lab"
      className="top-image relative overflow-hidden bg-banner text-banner-ink"
    >
      <OperatorBackdrop />
      <div className="relative mx-auto flex max-w-[1400px] flex-wrap items-end justify-between gap-x-14 gap-y-8 px-4 pt-8 pb-8 sm:px-8 lg:pt-12 lg:pb-11">
        <div className="min-w-0 flex-[1_1_560px]">
          {copy === 'a' ? (
            <h1 className="max-w-[1000px] font-display text-[34px] font-extrabold uppercase leading-none lg:text-[50px]">
              <span className="block">{LINES[0]}</span>
              <span className="mt-1 block text-banner-ink-2 lg:mt-2">{LINES[1]}</span>
            </h1>
          ) : (
            <>
              <h1 className="max-w-[880px] text-balance font-display text-[44px] font-extrabold uppercase leading-[0.9] lg:text-[72px]">
                {TITLE[copy]}
              </h1>
              <p className="mt-4 max-w-[640px] text-base text-banner-ink-2 lg:text-[17px]">
                <span className="block">{LINES[0]}</span>
                <span className="block">{LINES[1]}</span>
              </p>
            </>
          )}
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
        <dl className="grid grid-cols-2 gap-x-10 gap-y-1 lg:gap-x-14">
          <Stat
            value={String(numbers.scored)}
            label="matches predicted"
            sub="before they were played"
          />
          <SecondStat numbers={numbers} />
        </dl>
      </div>
    </section>
  )
}

function Stat(props: { value: ReactNode; label: string; sub?: string }) {
  return (
    <div className="flex max-w-[220px] flex-col-reverse justify-end">
      <dt className="mt-1.5 text-xs leading-snug text-banner-ink-3 lg:text-[13px]">
        <span className="block text-banner-ink-2">{props.label}</span>
        {props.sub && <span className="block">{props.sub}</span>}
      </dt>
      <dd className="num whitespace-nowrap font-display text-4xl font-bold leading-none lg:text-[56px]">
        {props.value}
      </dd>
    </div>
  )
}

/** The second number, one of three honest ones (`?stat=`); TBA until something is scored. */
function SecondStat({ numbers }: { numbers: ReturnType<typeof headline> }) {
  const stat = useVariant('stat')
  if (stat === 'b') {
    const m = numbers.market
    return (
      <Stat
        value={
          m ? (
            <>
              {m.model.toFixed(3)}
              <span className="ml-2 text-[0.45em] font-semibold text-banner-ink-2">
                vs {m.market.toFixed(3)}
              </span>
            </>
          ) : (
            'TBA'
          )
        }
        label="our error vs the bookmakers'"
        sub={m ? `${m.matches} matches · lower is better` : undefined}
      />
    )
  }
  if (stat === 'c') {
    const c = numbers.confident
    return (
      <Stat
        value={c.matches > 0 ? `${c.won} of ${c.matches}` : 'TBA'}
        label="favourites we gave 70%+ won"
        sub={c.matches > 0 ? `we said ${pct(c.pSum / c.matches)} on average` : undefined}
      />
    )
  }
  const p = numbers.picks
  const played = p.won + p.lost
  return (
    <Stat
      value={played > 0 ? signedUnits(p.units) : 'TBA'}
      label="units won on value picks"
      // Staked 1 on each at the market's margin-free odds (Market odds page): real payouts are a
      // little lower, so the line says so.
      sub={played > 0 ? `${p.won} won, ${p.lost} lost · margin-free odds` : undefined}
    />
  )
}
