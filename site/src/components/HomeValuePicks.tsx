import { highlights, lightEvent, teamName } from '../lib/data.ts'
import { pct } from '../lib/format.ts'
import { eventHref } from '../lib/router.ts'
import { matchLabel } from '../lib/teams.ts'
import { homeEvents } from './HomeParts.tsx'
import { TeamLogo } from './TeamLogo.tsx'

/** Picks shown beside the record: three rows of two. */
const SHOWN = 6

/**
 * What closes the home page: the running record of every value pick and the latest ones. One
 * centred block, only as wide as what it holds (user, review round 5: no empty run between the two
 * halves): the record beside the picks from 1024 px, above them below that.
 */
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
      {/* The heading on the block's axis and the link under it: nothing pushed to an end. */}
      <h2
        id="value-picks"
        className="mb-3 text-center font-display text-2xl font-bold uppercase tracking-[0.02em] lg:text-[26px]"
      >
        Value picks
      </h2>
      <div className="overflow-hidden rounded-md border border-rule bg-paper-2 lg:flex">
        <div className="border-b border-rule px-5 py-4 text-center lg:flex lg:flex-col lg:justify-center lg:border-r lg:border-b-0">
          <p className="mb-2 font-display text-xs font-bold uppercase tracking-[0.14em] text-ink-3">
            All events
          </p>
          {/* Phones and tablets: three numbers side by side; from 1024 px one under the other. */}
          <ul className="mx-auto grid max-w-[310px] grid-cols-3 lg:flex lg:flex-col lg:gap-1">
            {record.map((r) => (
              <li
                key={r.label}
                className="flex flex-col items-center lg:flex-row lg:items-baseline lg:justify-center lg:gap-x-2"
              >
                <span className={`num font-display text-[40px] font-bold leading-none ${r.tone}`}>
                  {r.value}
                </span>
                <span className="font-display text-sm font-bold uppercase tracking-[0.1em] text-ink-2">
                  {r.label}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-ink-3">
            <span className="block">1 unit on every pick,</span>
            <span className="block">at odds without the margin.</span>
            <span className="block">Real odds pay less.</span>
          </p>
        </div>
        <div className="min-w-0">
          <p className="border-b border-rule bg-strip px-4 py-2 text-[13px] text-ink-2">
            Latest, {event.name}
          </p>
          <ul className="-mb-px grid sm:grid-cols-[repeat(2,auto)]">
            {latest.map((pick) => (
              <li
                key={`${pick.stageId}-${pick.round}-${pick.team}-${pick.opponent}`}
                // Centred, with one text width, so a wider cell has equal room on both sides and the
                // logos still line up; a lone last pick takes the whole row.
                className="flex items-center justify-center gap-2.5 border-b border-rule px-4 py-2.5 sm:odd:border-r sm:odd:last:col-span-2 sm:odd:last:border-r-0"
              >
                <span className="num w-[58px] shrink-0 whitespace-nowrap text-sm font-semibold">
                  {pick.units === undefined ? (
                    <span className="text-ink-3">to play</span>
                  ) : pick.units > 0 ? (
                    <span className="text-win">✓ +{pick.units.toFixed(2)}</span>
                  ) : (
                    <span className="text-loss">✗ −1.00</span>
                  )}
                </span>
                <TeamLogo teamId={pick.team} />
                <span className="w-[150px] min-w-0">
                  <span className="block truncate text-sm">
                    <b className="font-semibold">{teamName(light, pick.team)}</b>{' '}
                    <span className="text-ink-3">vs {teamName(light, pick.opponent)}</span>
                  </span>
                  <span className="num block text-xs text-ink-3">
                    <span className="block">
                      {matchLabel(
                        light.config,
                        light.results.matches,
                        pick.stageId,
                        pick.round,
                        pick.team,
                      )}
                    </span>
                    <span className="block whitespace-nowrap">
                      model <b className="font-semibold text-accent">{pct(pick.model)}</b> · market{' '}
                      {pct(pick.market)}
                    </span>
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p className="mt-2 text-center">
        <a
          href={eventHref(event.id, { tab: 'market' })}
          className="inline-flex min-h-6 items-center whitespace-nowrap text-sm text-ink-3 hover:text-ink max-lg:min-h-11"
        >
          Market odds →
        </a>
      </p>
    </section>
  )
}
