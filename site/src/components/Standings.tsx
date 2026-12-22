import type { EventData, EventSummary } from '../lib/data.ts'
import { teamName, teamShortName } from '../lib/data.ts'
import { dayMonth } from '../lib/event-list.ts'
import { pct } from '../lib/format.ts'
import type { oddsBeforeStages, Standing } from '../lib/overview.ts'
import { SectionHeader } from './Page.tsx'
import { TeamLogo } from './TeamLogo.tsx'

/**
 * A finished event's champion (canvas `EvOverviewDone`): who won and how the final went, and what
 * the model said about them before each stage. Without a final (a backtest not run yet) it reads
 * TBA.
 */
export function ChampionBlock(props: {
  event: EventData
  summary: EventSummary
  said: ReturnType<typeof oddsBeforeStages>
}) {
  const { event, summary, said } = props
  const final = summary.final
  if (!final) {
    return (
      <section className="flex items-center gap-4">
        <span
          className="size-14 rounded-full border border-dashed border-ink-4"
          aria-hidden="true"
        />
        <div>
          <p className="text-sm text-ink-3">Champion</p>
          <p className="font-display text-5xl font-bold uppercase leading-none text-ink-3">TBA</p>
        </div>
      </section>
    )
  }
  const champion = teamName(event, final.winner)
  // Gold is the first place's metal (design.md, "Colours"). The card is only as wide as what it
  // holds, so no gap opens between the name and the title chances on a wide screen, and centred:
  // it stands alone in its row (design.md, "Space"; round 5's reviewer).
  return (
    <section className="mx-auto flex w-fit max-w-full flex-wrap items-center gap-x-10 gap-y-6 rounded-md border-t-[3px] border-gold bg-[color-mix(in_srgb,var(--color-gold)_7%,var(--color-paper-2))] px-5 py-5 lg:px-7 lg:py-6">
      <div className="flex min-w-0 items-center gap-5 lg:gap-6">
        <TeamLogo teamId={final.winner} size="xl" />
        <div className="min-w-0">
          <p className="font-display text-sm font-bold uppercase tracking-[0.14em] text-gold">
            Champion
          </p>
          <p className="mt-1.5 font-display text-5xl font-bold uppercase leading-none lg:mt-2 lg:text-[64px]">
            {champion}
          </p>
          <p className="num mt-1.5 text-[15px] text-ink-2">
            Beat {teamName(event, final.loser)} {final.mapsWon}–{final.mapsLost} in the final
            {final.playedAt && ` on ${dayMonth(final.playedAt.slice(0, 10))}`}
          </p>
        </div>
      </div>
      {said.length > 0 && (
        <div className="min-w-0 border-rule-2 md:border-l md:pl-7">
          <p className="mb-2.5 text-[13px] text-ink-3">
            {champion}'s title chance, as the model saw it
          </p>
          <div className="flex gap-8">
            {said.map(({ stage, p, rank }) => (
              <div key={stage.id}>
                <p className="num font-display text-[32px] font-bold leading-none text-accent">
                  {pct(p, 1)}
                </p>
                <p className="mt-1 text-[13px] text-ink-3">
                  <span className="whitespace-nowrap">
                    before {stage.type === 'swiss' ? stage.name : `the ${stage.name.toLowerCase()}`}
                  </span>
                  {/* A second line under every chance, so the captions read evenly. */}
                  <span className="block whitespace-nowrap">
                    {rank === 1 ? 'our top pick' : `our ${ordinal(rank)} pick`}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

/** "2nd", "3rd", "11th". */
function ordinal(n: number): string {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
  return `${n}${tail}`
}

/** Gold, silver and bronze for the podium's top three (design.md, "Colours", metals); 4th plain. */
const METAL = [
  {
    text: 'text-gold',
    step: 'border-gold bg-[color-mix(in_srgb,var(--color-gold)_9%,var(--color-paper-2))]',
  },
  {
    text: 'text-silver',
    step: 'border-silver bg-[color-mix(in_srgb,var(--color-silver)_var(--silver-tint),var(--color-paper-2))]',
  },
  {
    text: 'text-bronze',
    step: 'border-bronze bg-[color-mix(in_srgb,var(--color-bronze)_7%,var(--color-paper-2))]',
  },
  { text: '', step: 'border-rule-2 bg-paper-2' },
]

const HEIGHT = ['h-[200px]', 'h-[150px]', 'h-[110px]', 'h-[76px]']

/**
 * The final standings (canvas `EvOverviewDone`): a podium in the order 2nd, 1st, 3rd, 4th, then
 * the 5th-8th places as logos and names, without boxes. The top three steps in gold, silver and
 * bronze.
 */
export function FinalStandings({ event, standings }: { event: EventData; standings: Standing[] }) {
  // The top four teams, one per step, with their place (3rd–4th twice without a third-place match).
  const top = standings
    .flatMap((s) => s.teams.map((teamId) => ({ teamId, label: s.label })))
    .slice(0, 4)
  if (top.length < 2) return null
  const order = [1, 0, 2, 3].flatMap((i) => (top[i] ? [{ ...top[i], rank: i }] : []))
  const tiles = standings.find((s) => s.label.startsWith('5th'))
  return (
    <section>
      <SectionHeader title="Final standings" />
      <div className="flex flex-wrap items-end gap-x-10 gap-y-8">
        <ol className="grid min-w-0 flex-[999_1_560px] grid-cols-4 items-end gap-2 border-b border-rule-2 sm:gap-2.5">
          {order.map(({ teamId, label, rank }) => (
            <li
              key={teamId}
              className="flex min-w-0 flex-col items-center justify-end gap-2.5"
              aria-label={`${label}: ${teamName(event, teamId)}`}
            >
              <TeamLogo teamId={teamId} size="lg" />
              <span
                className={`w-full text-center font-display font-bold uppercase leading-tight [overflow-wrap:anywhere] ${rank === 0 ? 'text-xl sm:text-[26px]' : 'text-base sm:text-xl'}`}
              >
                {teamName(event, teamId)}
              </span>
              <span
                // The step's height is the place, as in a chart.
                data-chart
                className={`flex w-full justify-center rounded-t-md border-t-[3px] pt-3.5 ${HEIGHT[rank]} ${METAL[rank]?.step}`}
              >
                <span
                  className={`num font-display font-bold ${METAL[rank]?.text} ${rank === 0 ? 'text-[32px] sm:text-[44px]' : 'text-2xl sm:text-[32px]'}`}
                >
                  {label}
                </span>
              </span>
            </li>
          ))}
        </ol>
        {tiles && (
          <div className="min-w-0 max-sm:w-full">
            <p className="num mb-3 text-center font-display text-xl font-bold">{tiles.label}</p>
            {/* Fixed narrow columns, so the four teams sit together rather than spread out. */}
            <ul className="grid grid-cols-4 gap-x-3 gap-y-5 sm:grid-cols-[repeat(2,96px)]">
              {tiles.teams.map((teamId) => (
                <li key={teamId} className="flex flex-col items-center gap-2 sm:gap-2.5">
                  <TeamLogo teamId={teamId} size="lg" />
                  <span className="text-center text-xs leading-tight [overflow-wrap:anywhere] sm:text-sm">
                    {teamShortName(event, teamId)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
