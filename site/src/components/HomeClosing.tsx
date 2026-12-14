import { highlights, lightEvent, officialRatings, params, teamName } from '../lib/data.ts'
import { pct, shortDate } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'
import { movesSince, shortName, teamHref, teamRows } from '../lib/team-list.ts'
import { matchLabel } from '../lib/teams.ts'
import type { Choice } from '../lib/variants.ts'
import { headline, homeEvents } from './HomeParts.tsx'
import { SectionHeader } from './Page.tsx'
import { TeamLogo } from './TeamLogo.tsx'
import { FormSquares, RankMove } from './TeamMarks.tsx'

/** The section that closes the home page (review round 5 options). */
export function HomeClosing({ choice }: { choice: Choice }) {
  if (choice === 'x') return null
  return (
    <section id="home-end">
      {choice === 'a' && <TopTeams />}
      {choice === 'b' && <ValuePicks />}
      {choice === 'c' && <HowItWorks />}
    </section>
  )
}

const MORE =
  'inline-flex min-h-6 items-center text-sm text-ink-3 hover:text-ink max-lg:min-h-11 whitespace-nowrap'

function Head(props: { title: string; href: string; link: string }) {
  return (
    <SectionHeader
      title={props.title}
      aside={
        <a href={props.href} className={MORE}>
          {props.link} →
        </a>
      }
    />
  )
}

/** A: the five best rated teams now, whatever events they play at. */
function TopTeams() {
  return (
    <>
      <Head title="Top teams" href="#/teams" link="All teams" />
      <ol className="grid gap-2 lg:grid-cols-5 lg:gap-3">
        {teamRows.slice(0, 5).map((row) => (
          <li key={row.teamId} className="flex min-w-0">
            <a
              href={teamHref(row.teamId, new URLSearchParams())}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-md border border-rule bg-paper-2 px-4 py-3 hover:border-rule-2 hover:bg-paper-3 lg:flex-col lg:items-start lg:gap-3.5 lg:py-4"
            >
              <span className="flex shrink-0 items-center gap-3 lg:w-full lg:justify-between">
                <span className="num w-7 font-display text-2xl font-bold text-ink-3 lg:order-2 lg:w-auto lg:text-[32px] lg:leading-none">
                  #{row.rank}
                </span>
                <TeamLogo teamId={row.teamId} size="card" />
              </span>
              <span className="min-w-0 flex-1 lg:flex-none">
                <span className="block truncate font-display text-xl font-bold uppercase leading-tight">
                  {row.name}
                </span>
                <span className="mt-1 flex items-center gap-2 text-[13px]">
                  <span className="num text-ink-3">
                    Rating <b className="font-semibold text-ink">{Math.round(row.rating)}</b>
                  </span>
                  <RankMove move={row.move} since={movesSince} />
                </span>
              </span>
              <span className="shrink-0 max-sm:hidden">
                <FormSquares results={row.form} name={shortName} />
              </span>
            </a>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-ink-3">
        Model v{params.version} ratings, updated {shortDate(officialRatings.asOf)}
        {movesSince && `; moves since ${movesSince}`}.
      </p>
    </>
  )
}

/** Picks shown under the record. */
const SHOWN = 6

/** B: the latest value picks and how every one so far did. */
function ValuePicks() {
  const { live, finished, upcoming } = homeEvents()
  const events = [...live, ...upcoming, ...finished].filter((e) => !e.backtest)
  const all = events.flatMap((e) => {
    const h = highlights.get(e.id)
    return h ? [h.picks] : []
  })
  const sum = (f: (p: (typeof all)[number]) => number) => all.reduce((n, p) => n + f(p), 0)
  const won = sum((p) => p.won)
  const lost = sum((p) => p.lost)
  const units = sum((p) => p.units)
  // The newest event that has picks: live before finished, newest first.
  const event = events.find((e) => (highlights.get(e.id)?.picks.latest.length ?? 0) > 0)
  const light = event && lightEvent(event.id)
  const latest = (event && highlights.get(event.id)?.picks.latest.slice(0, SHOWN)) ?? []

  return (
    <>
      <Head
        title="Value picks"
        href={event ? eventHref(event.id, { tab: 'market' }) : '#/track-record'}
        link="All picks"
      />
      {!event || !light ? (
        <p className="rounded-md border border-dashed border-rule-2 px-4 py-4 text-sm text-ink-3">
          No value picks yet.
        </p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="rounded-md border border-rule bg-paper-2 px-5 py-4">
            <p className="text-[13px] text-ink-3">Every value pick so far</p>
            <p className="num mt-2 font-display text-[44px] font-bold leading-none">
              <span className="text-win">{won} won</span>
            </p>
            <p className="num mt-1 font-display text-[44px] font-bold leading-none">
              <span className="text-loss">{lost} lost</span>
            </p>
            <p className="num mt-3 text-sm text-ink-2">
              <b className={`font-semibold ${units >= 0 ? 'text-win' : 'text-loss'}`}>
                {units >= 0 ? '+' : '−'}
                {Math.abs(units).toFixed(1)} units
              </b>{' '}
              staking 1 on each, at odds without the bookmaker's margin. Real odds pay less.
            </p>
          </div>
          <div className="overflow-hidden rounded-md border border-rule bg-paper-2">
            <p className="border-b border-rule bg-strip px-4 py-2 text-[13px] text-ink-2">
              Latest, {event.name}
            </p>
            <ul>
              {latest.map((pick) => (
                <li
                  key={`${pick.stageId}-${pick.round}-${pick.team}-${pick.opponent}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-rule px-4 py-2.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <TeamLogo teamId={pick.team} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm">
                        <b className="font-semibold">{teamName(light, pick.team)}</b>{' '}
                        <span className="text-ink-3">vs {teamName(light, pick.opponent)}</span>
                      </span>
                      <span className="block text-xs text-ink-3">
                        {matchLabel(
                          light.config,
                          light.results.matches,
                          pick.stageId,
                          pick.round,
                          pick.team,
                        )}
                      </span>
                    </span>
                  </span>
                  <span className="num text-right text-[13px] text-ink-3 max-sm:hidden">
                    model <b className="font-semibold text-accent">{pct(pick.model)}</b> · market{' '}
                    {pct(pick.market)}
                  </span>
                  <span className="num w-20 text-right text-sm font-semibold">
                    {pick.units === undefined ? (
                      <span className="text-ink-3">to play</span>
                    ) : pick.units > 0 ? (
                      <span className="text-win">✓ +{pick.units.toFixed(2)}</span>
                    ) : (
                      <span className="text-loss">✗ −1.00</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  )
}

/** C: how the numbers are made, in three steps with real counts. */
function HowItWorks() {
  const runs = params.sim.runs.toLocaleString('en-US')
  const steps: Array<[string, string]> = [
    ['Rate', `${teamRows.length} teams get a strength rating on every map, updated after results.`],
    ['Simulate', `Each event is played out ${runs} times, map vetoes included.`],
    [
      'Score',
      `The odds are saved before each round and never edited. ${headline().scored} matches scored so far.`,
    ],
  ]
  return (
    <>
      <Head title="How it works" href="#/methodology" link="Methodology" />
      <ol className="grid rounded-md border border-rule bg-paper-2 md:grid-cols-3">
        {steps.map(([title, text], i) => (
          <li
            key={title}
            className="flex gap-4 border-rule px-5 py-5 not-last:border-b md:not-last:border-r md:not-last:border-b-0"
          >
            <span
              className="num font-display text-[44px] font-bold leading-none text-ink-4"
              aria-hidden="true"
            >
              {i + 1}
            </span>
            <span className="min-w-0">
              <span className="block font-display text-2xl font-bold uppercase leading-none">
                {title}
              </span>
              <span className="num mt-2 block text-sm text-ink-2">{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <a href="#/track-record" className={`${MORE} mt-2`}>
        See every match, hits and misses →
      </a>
    </>
  )
}
