import type { ReactNode } from 'react'
import type { EventData, EventSummary } from '../lib/data.ts'
import { teamName, teamShortName } from '../lib/data.ts'
import { dayMonth } from '../lib/event-list.ts'
import { pct } from '../lib/format.ts'
import type { oddsBeforeStages, Standing } from '../lib/overview.ts'
import { useVariant } from '../lib/variants.ts'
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
    <ChampionFrame summary={summary} winner={final.winner}>
      {(onArt) => (
        <>
          <div className="flex min-w-0 flex-[999_1_480px] items-center gap-5 lg:gap-7">
            <TeamLogo teamId={final.winner} size="xl" onDark={onArt} />
            <div className="min-w-0">
              <p
                className={`font-display text-sm font-bold uppercase tracking-[0.14em] ${onArt ? 'text-banner-gold' : 'text-gold'}`}
              >
                Champion
              </p>
              <p className="mt-1.5 font-display text-5xl font-bold uppercase leading-none lg:mt-2.5 lg:text-[64px]">
                {champion}
              </p>
              <p className={`num mt-1.5 text-[15px] ${onArt ? 'text-banner-ink-2' : 'text-ink-2'}`}>
                Beat {teamName(event, final.loser)} {final.mapsWon}–{final.mapsLost} in the final
                {final.playedAt && ` on ${dayMonth(final.playedAt.slice(0, 10))}`}
              </p>
            </div>
          </div>
          {said.length > 0 && (
            <div
              className={`min-w-0 flex-[1_1_340px] md:border-l md:pl-7 ${onArt ? 'border-banner-rule' : 'border-rule-2'}`}
            >
              <p className={`mb-2.5 text-[13px] ${onArt ? 'text-banner-ink-3' : 'text-ink-3'}`}>
                {champion}'s title chance, as the model saw it
              </p>
              <div className="grid grid-cols-2 gap-3">
                {said.map(({ stage, p, favourite }) => (
                  <div key={stage.id}>
                    <p
                      className={`num font-display text-[32px] font-bold leading-none ${onArt ? 'text-banner-accent' : 'text-accent'}`}
                    >
                      {pct(p, 1)}
                    </p>
                    <p className={`mt-1 text-[13px] ${onArt ? 'text-banner-ink-3' : 'text-ink-3'}`}>
                      <span className="whitespace-nowrap">
                        before{' '}
                        {stage.type === 'swiss' ? stage.name : `the ${stage.name.toLowerCase()}`}
                      </span>
                      {favourite && <span className="block">our top pick</span>}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </ChampionFrame>
  )
}

/**
 * The champion's frame, one of three (`?champ=`): a gold edge and a faint gold wash; the event's
 * art behind it (dark in both themes); or the winner's logo faint and oversized behind it. Gold is
 * the first place's metal (design.md, "Colours").
 */
function ChampionFrame(props: {
  summary: EventSummary
  winner: string
  children: (onArt: boolean) => ReactNode
}) {
  const champ = useVariant('champ')
  const base =
    'relative flex flex-wrap items-center gap-x-12 gap-y-7 overflow-hidden rounded-md border-t-[3px] px-5 py-6 lg:px-8 lg:py-8'
  if (champ === 'b' && props.summary.look.banner) {
    return (
      <section className={`${base} border-banner-gold bg-banner text-banner-ink`}>
        <img
          src={`art/${props.summary.look.banner}`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: props.summary.look.bannerPosition ?? '50% 50%' }}
        />
        <div className="banner-layer absolute inset-0" />
        <div className="grain absolute inset-0" />
        <div className="relative flex w-full flex-wrap items-center gap-x-12 gap-y-7">
          {props.children(true)}
        </div>
      </section>
    )
  }
  if (champ === 'c') {
    return (
      <section className={`${base} border-gold bg-paper-2`}>
        <TeamLogo
          teamId={props.winner}
          size="mark"
          className="watermark absolute -bottom-16 left-[38%] md:-bottom-20"
        />
        <div className="relative flex w-full flex-wrap items-center gap-x-12 gap-y-7">
          {props.children(false)}
        </div>
      </section>
    )
  }
  return (
    <section
      className={`${base} border-gold bg-[color-mix(in_srgb,var(--color-gold)_7%,var(--color-paper-2))]`}
    >
      {props.children(false)}
    </section>
  )
}

const HEIGHT = ['h-[200px]', 'h-[150px]', 'h-[110px]', 'h-[76px]']

/**
 * The final standings (canvas `EvOverviewDone`): a podium in the order 2nd, 1st, 3rd, 4th, then
 * the 5th-8th places as logos and names, without boxes. Real results: ink, the champion's step in the win colour.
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
            <ul className="grid grid-cols-4 gap-x-2.5 gap-y-6 sm:grid-cols-2">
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
