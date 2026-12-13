import type { EventData, EventSummary } from '../lib/data.ts'
import { teamName, teamShortName } from '../lib/data.ts'
import { monthDay } from '../lib/event-list.ts'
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
  return (
    <section className="flex flex-wrap items-center gap-x-12 gap-y-7">
      <div className="flex min-w-0 flex-[999_1_480px] items-center gap-5 lg:gap-7">
        <TeamLogo teamId={final.winner} size="xl" />
        <div className="min-w-0">
          <p className="text-sm text-ink-3">Champion</p>
          <p className="mt-1.5 font-display text-5xl font-bold uppercase leading-none lg:mt-2.5 lg:text-[64px]">
            {champion}
          </p>
          <p className="num mt-1.5 text-[15px] text-ink-2">
            Beat {teamName(event, final.loser)} {final.mapsWon}–{final.mapsLost} in the final
            {final.playedAt && ` on ${monthDay(final.playedAt.slice(0, 10))}`}
          </p>
        </div>
      </div>
      {said.length > 0 && (
        <div className="min-w-0 flex-[1_1_340px] border-rule-2 md:border-l md:pl-7">
          <p className="mb-2.5 text-[13px] text-ink-3">
            {champion}'s title chance, as the model saw it
          </p>
          <div className="grid grid-cols-2 gap-3">
            {said.map(({ stage, p, favourite }) => (
              <div key={stage.id}>
                <p className="num font-display text-[32px] font-bold leading-none text-accent">
                  {pct(p, 1)}
                </p>
                <p className="mt-1 text-[13px] text-ink-3">
                  <span className="whitespace-nowrap">
                    before {stage.type === 'swiss' ? stage.name : `the ${stage.name.toLowerCase()}`}
                  </span>
                  {favourite && <span className="block">our top pick</span>}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

const HEIGHT = ['h-[200px]', 'h-[150px]', 'h-[110px]', 'h-[76px]']

/**
 * The final standings (canvas `EvOverviewDone`): a podium in the order 2nd, 1st, 3rd, 4th, then
 * the 5th-8th places as tiles. Real results: ink, the champion's step in the win colour.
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
                className={`flex w-full justify-center rounded-t-md border-t-[3px] pt-3.5 ${HEIGHT[rank]} ${rank === 0 ? 'border-win bg-[color-mix(in_srgb,var(--color-win)_9%,var(--color-paper-2))]' : 'border-rule-2 bg-paper-2'}`}
              >
                <span
                  className={`num font-display font-bold ${rank === 0 ? 'text-[32px] sm:text-[44px]' : 'text-2xl sm:text-[32px]'}`}
                >
                  {label}
                </span>
              </span>
            </li>
          ))}
        </ol>
        {tiles && (
          <div className="min-w-0 flex-[1_1_280px]">
            <p className="num mb-2.5 text-center font-display text-xl font-bold">{tiles.label}</p>
            <ul className="grid grid-cols-4 gap-2.5 sm:grid-cols-2">
              {tiles.teams.map((teamId) => (
                <li
                  key={teamId}
                  className="flex aspect-square flex-col items-center justify-center gap-2 rounded-md bg-paper-2 p-2 sm:gap-2.5"
                >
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
