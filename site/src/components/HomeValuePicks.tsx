import { highlights, lightEvent, teamShortName } from '../lib/data.ts'
import { pct } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'
import { matchLabel } from '../lib/teams.ts'
import { homeEvents } from './HomeParts.tsx'
import { TeamLogo } from './TeamLogo.tsx'

/** Picks shown beside the record: three rows of two. */
const SHOWN = 6

/**
 * Every value pick's running record over all live and finished events (backtests left out): home's
 * "All events" numbers, also shown on each event's Market odds page.
 */
export function allEventsPicks() {
  const { live, finished } = homeEvents()
  const events = [...live, ...finished].filter((e) => !e.backtest)
  const all = events.flatMap((e) => {
    const h = highlights.get(e.id)
    return h ? [h.picks] : []
  })
  const sum = (f: (p: (typeof all)[number]) => number) => all.reduce((n, p) => n + f(p), 0)
  return { events, won: sum((p) => p.won), lost: sum((p) => p.lost), units: sum((p) => p.units) }
}

/**
 * What closes the home page: the running record of every value pick and the latest ones, read from
 * the left (user, review round 6, variant 1). One centred block, only as wide as what it holds (user,
 * review round 5: no empty run between the two halves): the record beside the picks from 1024 px,
 * above them below that. The record is centred (user, round 6), its numbers on one right edge.
 * One line says what a pick is, and each row names it: newcomers read them as tips on who wins.
 */
export function HomeValuePicks() {
  const { events, won, lost, units } = allEventsPicks()
  // The newest event that has picks: a live one before a finished one.
  const event = events.find((e) => (highlights.get(e.id)?.picks.latest.length ?? 0) > 0)
  const light = event && lightEvent(event.id)
  if (!event || !light) return null
  const latest = highlights.get(event.id)?.picks.latest.slice(0, SHOWN) ?? []
  const record: Array<{ value: string; label: string; tone: string }> = [
    { value: String(won), label: 'won', tone: 'text-win' },
    { value: String(lost), label: 'lost', tone: 'text-loss' },
    {
      value: `${units >= 0 ? '+' : '−'}${Math.abs(units).toFixed(1)}`,
      label: 'units',
      tone: units >= 0 ? 'text-win' : 'text-loss',
    },
  ]

  return (
    <section aria-labelledby="value-picks" className="mx-auto w-full sm:w-fit">
      <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2
          id="value-picks"
          className="font-display text-2xl font-bold uppercase tracking-[0.02em]"
        >
          Value picks
        </h2>
        <a
          href={eventHref(event.id, { tab: 'market' })}
          className="inline-flex min-h-6 items-center whitespace-nowrap text-sm text-ink-3 hover:text-ink max-lg:min-h-11"
        >
          Market odds →
        </a>
      </div>
      <p className="mb-4 max-w-prose text-sm text-ink-2">
        Teams the AI model rates higher than the bookmakers do. Picked for the price, so often the
        underdog; not a tip on who wins.
      </p>
      <div className="overflow-hidden rounded-md border border-rule bg-panel lg:flex">
        <div className="border-b border-rule px-5 py-4 lg:w-[250px] lg:border-r lg:border-b-0">
          <p className="mb-3 font-display text-xs font-bold uppercase tracking-[0.14em] text-ink-3">
            All events
          </p>
          {/* Phones and tablets: three numbers side by side; from 1024 px one under the other. */}
          <ul className="mx-auto grid max-w-[310px] grid-cols-3 lg:flex lg:flex-col lg:gap-1">
            {record.map((r) => (
              <li
                key={r.label}
                className="flex flex-col items-center lg:grid lg:grid-cols-[112px_64px] lg:items-baseline lg:justify-center lg:gap-x-2"
              >
                <span
                  className={`num font-display text-[40px] font-bold leading-none lg:text-right ${r.tone}`}
                >
                  {r.value}
                </span>
                <span className="font-display text-sm font-bold uppercase tracking-[0.1em] text-ink-2">
                  {r.label}
                </span>
              </li>
            ))}
          </ul>
          {/* Says plainly that these are bets (user, review round 6), and how they are counted. */}
          <p className="mt-3 text-sm font-medium leading-snug text-ink-2">
            If you had bet 1 unit on every AI value pick.
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-3">
            Counted at odds without the bookmaker's margin; real odds pay a little less.
          </p>
        </div>
        <div className="flex min-w-0 flex-col">
          <p className="border-b border-rule bg-strip px-4 py-2 text-[13px] text-ink-2">
            Latest, {event.name}
          </p>
          {/* The rows share the panel's height: no empty strip under the last (ui-reviewer). */}
          <ul className="-mb-px grid flex-1 auto-rows-fr sm:grid-cols-[repeat(2,auto)]">
            {latest.map((pick) => (
              <li
                key={`${pick.stageId}-${pick.round}-${pick.team}-${pick.opponent}`}
                // A lone last pick takes the whole row.
                className="flex items-center gap-2.5 border-b border-rule px-4 py-2.5 sm:odd:border-r sm:odd:last:col-span-2 sm:odd:last:border-r-0"
              >
                <TeamLogo teamId={pick.team} />
                <span className="w-[160px] min-w-0">
                  <span className="block truncate text-sm">
                    Pick: <b className="font-semibold">{teamShortName(light, pick.team)}</b>{' '}
                    <span className="text-ink-3">vs {teamShortName(light, pick.opponent)}</span>
                  </span>
                  <span className="num block text-xs text-ink-3">
                    {matchLabel(
                      light.config,
                      light.results.matches,
                      pick.stageId,
                      pick.round,
                      pick.team,
                    )}
                  </span>
                  <span className="num block whitespace-nowrap text-xs text-ink-3">
                    model <b className="font-semibold text-accent">{pct(pick.model)}</b> · market{' '}
                    {pct(pick.market)}
                  </span>
                </span>
                <span className="num w-[58px] shrink-0 whitespace-nowrap text-right text-sm font-semibold">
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
    </section>
  )
}
