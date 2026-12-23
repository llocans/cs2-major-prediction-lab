import type { CSSProperties } from 'react'
import type { EventData } from '../lib/data.ts'
import { teamName, teamShortName } from '../lib/data.ts'
import { dayMonth } from '../lib/event-list.ts'
import { kickoffLabel, pct } from '../lib/format.ts'
import { type TitleRace as Race, roundLabel, type TitleContender } from '../lib/overview.ts'
import { eventHref } from '../lib/router.ts'
import { SectionHeader } from './Page.tsx'
import { TeamLogo } from './TeamLogo.tsx'

/** Big cards for the favourites; the rest share a box of small tiles. */
const CARDS = 3
const TILES = 4

/**
 * "Who wins the Major?" (canvas `OvTitleC2`): the three favourites as big cards (title chance, the
 * path to it, the next match), the other teams still in it as a box of up to four tiles (teams on
 * the same chance share one). Shrinks as teams drop out: at the semifinals four cards, at the final
 * two.
 */
export function TitleRace({ event, race }: { event: EventData; race: Race }) {
  const { teams, snapshot } = race
  const stage = event.config.stages.find((s) => s.id === snapshot.stageId)
  // A box for a single team would stand almost empty: at the semifinals it gets a card too.
  const cards = teams.slice(0, teams.length === CARDS + 1 ? CARDS + 1 : CARDS)
  const rest = teams.slice(cards.length)
  const cols = { '--cols': cards.length + (rest.length > 0 ? 1 : 0) } as CSSProperties
  const major = event.config.tier.publisher === 'Major'
  const saved = stage
    ? `saved before ${stage.type === 'swiss' ? `${stage.name} round ${snapshot.beforeRound}` : `the ${roundLabel(stage, snapshot.beforeRound).toLowerCase()}`}, ${dayMonth(snapshot.createdAt.slice(0, 10))}`
    : `saved ${dayMonth(snapshot.createdAt.slice(0, 10))}`
  const playoffs = event.config.stages.find((s) => s.type === 'single-elimination')
  return (
    <section>
      <SectionHeader
        title={major ? 'Who wins the Major?' : 'Who wins it?'}
        aside="Chance to win the title · its path · next match"
      />
      <div
        style={cols}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]"
      >
        {cards.map((team) => (
          <Card key={team.teamId} event={event} team={team} stageId={snapshot.stageId} />
        ))}
        {rest.length > 0 && <Others event={event} teams={rest} />}
      </div>
      <p className="mt-3.5 max-w-prose text-xs text-ink-4">
        Chances from the model, {saved}; teams knocked out since are left out.{' '}
        {playoffs && (
          <a
            href={eventHref(event.config.id, { tab: 'playoffs' })}
            className="inline-block py-1 text-ink-3 hover:text-ink"
          >
            The Playoffs page keeps the full table →
          </a>
        )}
      </p>
    </section>
  )
}

/** "seed 1" in the playoffs, the record in a Swiss stage. */
function subline(event: EventData, teamId: string, stageId: string): string | undefined {
  const stage = event.config.stages.find((s) => s.id === stageId)
  const participant = event.teams.participants.find((p) => p.teamId === teamId)
  if (stage?.type === 'single-elimination') {
    const seed = participant?.advancedSeeds?.[stageId]
    return seed ? `seed ${seed}` : undefined
  }
  return stage?.name
}

function Card(props: { event: EventData; team: TitleContender; stageId: string }) {
  const { event, team, stageId } = props
  const sub = subline(event, team.teamId, stageId)
  return (
    <div className="flex flex-col gap-3.5 rounded-lg border border-rule border-t-[3px] border-t-rule-2 bg-panel p-[18px]">
      <div className="flex items-center gap-3">
        <TeamLogo teamId={team.teamId} size="lg" />
        <div className="min-w-0">
          <p className="font-display text-2xl font-bold uppercase leading-none">
            {teamName(event, team.teamId)}
          </p>
          {sub && <p className="mt-1 text-xs text-ink-4">{sub}</p>}
        </div>
      </div>
      <p className="num font-display text-[56px] font-bold leading-none text-accent lg:text-[64px]">
        {pct(team.pTitle)}
      </p>
      {team.path.length > 1 && (
        <div className="flex gap-2.5">
          {team.path.map((step) => (
            <div key={step.label} className="min-w-0 flex-1">
              <p className="text-xs uppercase tracking-[0.05em] text-ink-4">{step.label}</p>
              <p
                className={`num mt-0.5 font-display text-xl font-bold leading-none ${step.label === 'Title' ? 'text-accent' : ''}`}
              >
                {pct(step.p)}
              </p>
              <div className="mt-1.5 h-1 bg-track">
                <div className="h-1 bg-accent-mark" style={{ width: `${100 * step.p}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="mt-auto border-t border-rule pt-2.5 text-[13px] text-ink-2">
        {team.next ? (
          <>
            Next: vs {teamShortName(event, team.next.opponent)}
            {team.next.startsAt && ` · ${kickoffLabel(team.next.startsAt, new Date())}`} ·{' '}
            <span className="num font-semibold text-accent">{pct(team.next.p)}</span>
          </>
        ) : (
          'Next match TBA'
        )}
      </p>
    </div>
  )
}

/** The teams after the favourites, grouped by the chance shown: at most four tiles. */
function Others({ event, teams }: { event: EventData; teams: TitleContender[] }) {
  const groups: TitleContender[][] = []
  for (const team of teams) {
    const last = groups.at(-1)
    if (last && pct(last[0]?.pTitle ?? 0) === pct(team.pTitle)) last.push(team)
    else groups.push([team])
  }
  // More than four chances: the lowest ones share the last tile.
  const tiles =
    groups.length > TILES ? [...groups.slice(0, TILES - 1), groups.slice(TILES - 1).flat()] : groups
  return (
    <div className="flex flex-col rounded-lg border border-rule border-t-[3px] border-t-rule-2 bg-panel p-3">
      <div className="grid flex-1 grid-cols-2 gap-2">
        {tiles.map((tile) => (
          <Tile key={tile.map((t) => t.teamId).join('-')} event={event} teams={tile} />
        ))}
      </div>
    </div>
  )
}

function Tile({ event, teams }: { event: EventData; teams: TitleContender[] }) {
  const [top] = teams
  if (!top) return null
  const same = teams.every((t) => pct(t.pTitle) === pct(top.pTitle))
  const names =
    teams.length > 3
      ? `${teams.length} teams`
      : teams.map((t) => teamShortName(event, t.teamId)).join(' · ')
  const next = teams.flatMap((t) => (t.next ? [t.next] : []))
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-md border border-rule bg-box p-2.5">
      <div className="flex flex-wrap gap-1.5">
        {teams.slice(0, 6).map((t) => (
          <TeamLogo key={t.teamId} teamId={t.teamId} />
        ))}
      </div>
      <p
        className="text-sm font-semibold leading-snug"
        title={teams.map((t) => teamName(event, t.teamId)).join(', ')}
      >
        {names}
      </p>
      <p className="num font-display text-[28px] font-bold leading-none text-accent">
        {same ? pct(top.pTitle) : `≤${pct(top.pTitle)}`}
        {same && teams.length > 1 && (
          <span className="font-sans text-[13px] font-normal text-ink-3"> each</span>
        )}
      </p>
      {teams.length <= 2 && next.length === teams.length && (
        <p className="text-xs leading-snug text-ink-4">
          vs {next.map((n) => teamShortName(event, n.opponent)).join(', ')} ·{' '}
          {next.map((n) => pct(n.p)).join(', ')}
        </p>
      )}
    </div>
  )
}
