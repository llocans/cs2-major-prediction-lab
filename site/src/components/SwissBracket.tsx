import { type ReactNode, useState } from 'react'
import type { MatchFormat } from '../../../data/schemas/common.ts'
import type { BracketMatch, BracketRound } from '../../../engine/swiss/bracket.ts'
import { pct } from '../lib/format.ts'
import { PHONE, useMediaQuery } from '../lib/useMediaQuery.ts'
import type { Pick } from '../lib/verdict.ts'
import {
  bracketSize,
  bracketSlots,
  type GroupSlot,
  LAYOUT,
  type ResultSlot,
  resultColumns,
  type Slot,
} from './bracket-layout.ts'
import { PickMark } from './PickMark.tsx'
import { RoundButtons } from './RoundButtons.tsx'
import { Connectors, target } from './SwissConnectors.tsx'
import { TeamLogo } from './TeamLogo.tsx'

interface Props {
  rounds: BracketRound[]
  /** Probability that teamA wins, for pending matches, keyed "a|b". */
  pending: Map<string, number>
  scores: Map<string, string>
  /** The model's saved pick for finished matches, keyed "round|a|b". */
  picks: Map<string, Pick>
  selected?: string
  name: (teamId: string) => string
  /** Short name (e.g. "NIP"): the bracket's label for a team; the full name shows on hover. */
  short: (teamId: string) => string
  /** Match format of a record group (e.g. bo3 for 2-0), also before its pairings are known. */
  formatFor: (wins: number, losses: number) => MatchFormat
  winsToAdvance: number
  lossesToEliminate: number
  /** The market's chance that `team` beats `opponent` in a round and its source, if logged (hover). */
  market?: (
    round: number,
    team: string,
    opponent: string,
  ) => { p: number; source?: string } | undefined
  onPick: (match: BracketMatch, winner: string) => void
  onSelect: (teamId: string) => void
}

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

export function SwissBracket(props: Props) {
  const { rounds, pending, scores, picks, selected, name, short, market, onPick, onSelect } = props
  const slots = bracketSlots(16, rounds.length, props.winsToAdvance, props.lossesToEliminate)
  const finals = finalRecords(rounds, props.winsToAdvance, props.lossesToEliminate)
  const phone = useMediaQuery(PHONE)

  const row = (match: BracketMatch) => (
    <MatchRow
      key={pairKey(match.teamA, match.teamB)}
      match={match}
      pA={pending.get(pairKey(match.teamA, match.teamB))}
      score={scores.get(`${match.round}|${pairKey(match.teamA, match.teamB)}`)}
      pick={picks.get(`${match.round}|${pairKey(match.teamA, match.teamB)}`)}
      selected={selected}
      name={name}
      short={short}
      market={market}
      onPick={onPick}
      onSelect={onSelect}
    />
  )
  const box = (slot: Slot, placed: boolean, footer?: ReactNode) =>
    slot.kind === 'result' ? (
      <ResultBox
        key={`${slot.round}-${slot.outcome}`}
        slot={slot}
        placed={placed}
        finals={finals}
        selected={selected}
        name={name}
        short={short}
        onSelect={onSelect}
      />
    ) : (
      <Group
        key={`${slot.round}-${slot.wins}-${slot.losses}`}
        slot={slot}
        placed={placed}
        rounds={rounds}
        format={props.formatFor(slot.wins, slot.losses)}
        lossesToEliminate={props.lossesToEliminate}
        winsToAdvance={props.winsToAdvance}
        render={row}
        footer={footer}
      />
    )

  if (phone) return <OneRound rounds={rounds} slots={slots} box={box} />

  const { width, height } = bracketSize(slots)
  return (
    <div className="overflow-x-auto pb-2" data-scrolls>
      <div className="relative" style={{ width, height }}>
        <Connectors slots={slots} rounds={rounds} />
        {rounds.map((round) => (
          <div
            key={round.round}
            className="absolute font-display text-xs font-semibold uppercase tracking-wider text-ink-3"
            style={{ left: (round.round - 1) * (LAYOUT.columnWidth + LAYOUT.columnGap), top: 0 }}
          >
            Round {round.round}
          </div>
        ))}
        {slots.map((slot) => box(slot, true))}
      </div>
    </div>
  )
}

/**
 * Phone (canvas `PhStage`): one round at a time, its groups under each other, each saying where its
 * winners and losers go. Opens on the latest round with matches.
 */
function OneRound(props: {
  rounds: BracketRound[]
  slots: Slot[]
  box: (slot: Slot, placed: boolean, footer?: ReactNode) => ReactNode
}) {
  const { rounds, slots, box } = props
  const [picked, setPicked] = useState<number>()
  const latest = rounds.filter((r) => r.groups.some((g) => g.matches.length > 0)).at(-1)?.round ?? 1
  const round = picked ?? latest
  const goesTo = (from: GroupSlot, win: boolean) => {
    const to = target(slots, from, from.wins + (win ? 1 : 0), from.losses + (win ? 0 : 1))
    if (!to) return ''
    return to.kind === 'group' ? `${to.wins}-${to.losses}` : to.outcome
  }
  return (
    <div>
      <RoundButtons
        rounds={rounds.map((r) => ({
          round: r.round,
          text: String(r.round),
          label: `Round ${r.round}`,
        }))}
        selected={round}
        onSelect={setPicked}
      />
      <div className="flex flex-col gap-3">
        {slots
          .filter((slot) => slot.round === round)
          .sort((a, b) => a.y - b.y)
          .map((slot) =>
            box(
              slot,
              false,
              slot.kind === 'group' ? (
                <p className="flex flex-wrap gap-x-4 px-3 pb-2 text-xs text-ink-3">
                  <span>
                    <span className="text-win" aria-hidden="true">
                      ↗{' '}
                    </span>
                    winners to {goesTo(slot, true)}
                  </span>
                  <span>
                    <span className="text-loss" aria-hidden="true">
                      ↘{' '}
                    </span>
                    losers to {goesTo(slot, false)}
                  </span>
                </p>
              ) : undefined,
            ),
          )}
      </div>
    </div>
  )
}

function Group(props: {
  slot: GroupSlot
  rounds: BracketRound[]
  format: MatchFormat
  winsToAdvance: number
  lossesToEliminate: number
  render: (match: BracketMatch) => ReactNode
  /** At its place in the drawn bracket; else one of a phone's stacked boxes. */
  placed: boolean
  footer?: ReactNode
}) {
  const { slot, rounds, format, winsToAdvance, lossesToEliminate, render, placed, footer } = props
  const record = `${slot.wins}-${slot.losses}`
  const group = rounds.find((r) => r.round === slot.round)?.groups.find((g) => g.record === record)
  const forPlayoffs = slot.wins === winsToAdvance - 1
  const elimination = slot.losses === lossesToEliminate - 1
  const tag =
    forPlayoffs && elimination
      ? 'decider'
      : forPlayoffs
        ? 'to advance'
        : elimination
          ? 'elimination'
          : ''
  return (
    <section
      className={`flex flex-col rounded-md border border-rule bg-panel ${group ? '' : 'border-dashed'} ${placed ? 'absolute' : ''}`}
      style={
        placed
          ? { left: slot.x, top: slot.y, width: LAYOUT.columnWidth, height: slot.height }
          : undefined
      }
      aria-label={`${record} group`}
      // As tall as the matches that will fill it, so the bracket never moves.
      data-spread={group ? undefined : 'a group not drawn yet: its matches will fill it'}
    >
      <header
        className="flex shrink-0 items-center gap-2 rounded-t-md border-b border-rule bg-strip px-2 font-display"
        style={{ height: LAYOUT.headerHeight }}
      >
        <span className="num text-base font-bold text-ink">{record}</span>
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">{format}</span>
        <span className="ml-auto text-xs font-semibold uppercase tracking-wider text-ink-3">
          {tag}
        </span>
      </header>
      <div className="flex flex-col" style={{ gap: LAYOUT.matchGap, padding: LAYOUT.panelPadding }}>
        {group ? (
          group.matches.map(render)
        ) : (
          // Not drawn yet: how many matches, and when they will be known (canvas `EvStageLive`).
          <p
            className="text-xs text-ink-3"
            style={placed ? { minHeight: slot.height - LAYOUT.headerHeight - 40 } : undefined}
          >
            {slot.size / 2} match{slot.size === 2 ? '' : 'es'},{' '}
            {slot.round > 1 ? `drawn after round ${slot.round - 1}` : 'not drawn yet'}
          </p>
        )}
      </div>
      {footer}
    </section>
  )
}

function MatchRow(props: {
  match: BracketMatch
  pA: number | undefined
  score: string | undefined
  pick: Pick | undefined
  selected: string | undefined
  name: (teamId: string) => string
  short: (teamId: string) => string
  market?: (
    round: number,
    team: string,
    opponent: string,
  ) => { p: number; source?: string } | undefined
  onPick: (match: BracketMatch, winner: string) => void
  onSelect: (teamId: string) => void
}) {
  const { match, pA, score, pick, selected, name, short, market, onPick, onSelect } = props
  const phone = useMediaQuery(PHONE)
  const sides = [
    { team: match.teamA, p: pA },
    { team: match.teamB, p: pA === undefined ? undefined : 1 - pA },
  ]
  const [scoreA, scoreB] = (score ?? '').split('-')
  const done = match.kind !== 'pending'

  return (
    <div
      className="grid overflow-hidden rounded-sm border border-rule bg-box"
      // A phone's rows of a match still to play are taller than the drawn bracket's fixed box.
      style={{
        height: phone && match.kind !== 'real' ? undefined : LAYOUT.matchHeight,
        gridTemplateRows: '1fr 1fr',
      }}
    >
      {sides.map(({ team, p }, index) => {
        const won = match.winner === team
        const lost = done && !won
        const isSelected = selected === team
        const opponent = team === match.teamA ? match.teamB : match.teamA
        const quote = market?.(match.round, team, opponent)
        const marketText = quote
          ? `Market ${pct(quote.p)}${quote.source ? ` (${quote.source})` : ''}`
          : undefined
        const marketNote = quote
          ? ` · market ${pct(quote.p)}${quote.source ? ` (${quote.source})` : ''}`
          : ''
        return (
          <div
            key={team}
            className={[
              'flex items-center gap-1.5 px-2 text-sm leading-none',
              // On a phone a match still to play has taller rows: its % is a what-if button.
              phone && match.kind !== 'real' ? 'min-h-10' : '',
              index === 0 ? 'border-b border-rule' : '',
              // A soft tint marks the selected team; a dashed outline marks a what-if win (a guess,
              // not a result). A selected what-if winner shows both.
              isSelected ? 'bg-fill' : '',
              won && match.kind === 'override'
                ? 'outline-[1.5px] outline-dashed outline-accent -outline-offset-2'
                : '',
            ].join(' ')}
          >
            <TeamLogo teamId={team} size="md" />
            <button
              type="button"
              className={[
                '-ml-1 min-w-0 flex-1 self-stretch truncate pl-1 text-left focus-visible:-outline-offset-2!',
                won ? 'font-semibold text-ink' : lost ? 'text-ink-3' : 'text-ink',
              ].join(' ')}
              onClick={() => onSelect(team)}
              title={`Show ${name(team)}`}
            >
              {short(team)}
            </button>
            {match.kind === 'real' && pick?.team === team && <PickMark pick={pick} />}
            {match.kind === 'real' ? (
              <span
                className={`num min-w-4.5 text-right text-sm ${won ? 'font-semibold text-ink' : 'text-ink-3'}`}
                title={marketText}
              >
                {index === 0 ? scoreA : scoreB}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onPick(match, team)}
                // A what-if win is the viewer's own pick, not a prediction: it never pulses.
                data-keep-accent={match.kind === 'override' || undefined}
                className={[
                  'num -mr-1 self-stretch rounded-sm px-1 text-xs max-md:min-w-11 max-md:text-right max-md:text-sm',
                  match.kind === 'override'
                    ? won
                      ? 'font-semibold text-accent'
                      : 'text-ink-3'
                    : 'text-accent hover:bg-accent-soft',
                ].join(' ')}
                title={
                  match.kind === 'override' && won
                    ? 'Clear override'
                    : `Force ${name(team)} to win${marketNote}`
                }
              >
                {match.kind === 'override' ? (won ? 'W*' : 'L') : p === undefined ? '…' : pct(p)}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}

interface Final {
  team: string
  wins: number
  losses: number
  /** Reached through a what-if override, not only real results. */
  override: boolean
}

/** Teams that reached a final record (3 wins or 3 losses), in the order they got there. */
function finalRecords(rounds: BracketRound[], winsToAdvance: number, losses: number): Final[] {
  const tally = new Map<string, Final>()
  const done: Final[] = []
  for (const round of rounds) {
    for (const group of round.groups) {
      for (const match of group.matches) {
        if (!match.winner) continue
        for (const team of [match.teamA, match.teamB]) {
          const t = tally.get(team) ?? { team, wins: 0, losses: 0, override: false }
          if (team === match.winner) t.wins++
          else t.losses++
          if (match.kind === 'override') t.override = true
          tally.set(team, t)
          if (t.wins === winsToAdvance || t.losses === losses) done.push({ ...t })
        }
      }
    }
  }
  return done
}

function ResultBox(props: {
  slot: ResultSlot
  finals: Final[]
  selected: string | undefined
  name: (teamId: string) => string
  short: (teamId: string) => string
  onSelect: (teamId: string) => void
  placed: boolean
}) {
  const { slot, finals, selected, name, short, onSelect, placed } = props
  const advanced = slot.outcome === 'advanced'
  const columns = resultColumns(slot)
  const cells: Array<{ label: string; teams: Array<Final | undefined> }> =
    slot.records.length >= 2
      ? slot.records.map((r) => ({
          label: `${r.wins}-${r.losses}`,
          teams: fill(
            finals.filter((f) => f.wins === r.wins && f.losses === r.losses),
            r.size,
          ),
        }))
      : (() => {
          const r = slot.records[0]
          if (!r) return []
          const teams = fill(
            finals.filter((f) => f.wins === r.wins && f.losses === r.losses),
            r.size,
          )
          const perColumn = Math.ceil(r.size / columns)
          return Array.from({ length: columns }, (_, i) => ({
            label: i === 0 ? `${r.wins}-${r.losses}` : '',
            teams: teams.slice(i * perColumn, (i + 1) * perColumn),
          }))
        })()

  // Nobody there yet: a dashed box that says how many will land in it, and when.
  const empty = cells.every((cell) => cell.teams.every((team) => !team))
  const places = slot.records.reduce((sum, r) => sum + r.size, 0)
  const after = Math.max(...slot.records.map((r) => r.wins + r.losses))

  return (
    <section
      className={`rounded-md border px-2 ${advanced ? 'border-win/40 bg-win-soft' : 'border-loss/40 bg-loss-soft'} ${empty ? 'border-dashed' : ''} ${placed ? 'absolute' : 'pb-2'}`}
      style={
        placed
          ? { left: slot.x, top: slot.y, width: LAYOUT.columnWidth, height: slot.height }
          : undefined
      }
      aria-label={advanced ? 'Advanced' : 'Eliminated'}
    >
      <div
        className={`pt-2 font-display text-xs font-bold uppercase tracking-wider ${advanced ? 'text-win' : 'text-loss'}`}
      >
        {advanced ? 'Advanced' : 'Eliminated'}
      </div>
      {empty && (
        <p className="py-1 text-xs text-ink-3">
          {places} teams, after round {after}
        </p>
      )}
      <div
        className={`grid gap-x-1 ${empty ? 'hidden' : ''}`}
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {cells.map((cell, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: columns are fixed by the format.
          <div key={i} className="flex min-w-0 flex-col">
            <div
              className={`num h-[18px] font-display text-base font-bold ${advanced ? 'text-win' : 'text-loss'}`}
            >
              {cell.label}
            </div>
            {cell.teams.map((f, j) =>
              f ? (
                <button
                  key={f.team}
                  type="button"
                  onClick={() => onSelect(f.team)}
                  title={`Show ${name(f.team)}`}
                  className={[
                    'flex min-w-0 items-center gap-1.5 text-left text-sm',
                    f.override ? 'text-accent' : 'text-ink',
                    selected === f.team ? 'bg-fill' : '',
                  ].join(' ')}
                  style={{ height: LAYOUT.resultRow }}
                >
                  <TeamLogo teamId={f.team} size="md" />
                  <span className="truncate">{short(f.team)}</span>
                </button>
              ) : (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: empty places have no identity.
                  key={j}
                  className="flex items-center"
                  style={{ height: LAYOUT.resultRow }}
                >
                  <span
                    className={`h-5 w-5 rounded-full border ${advanced ? 'border-win/30' : 'border-loss/30'}`}
                  />
                </div>
              ),
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function fill<T>(items: T[], size: number): Array<T | undefined> {
  return Array.from({ length: size }, (_, i) => items[i])
}
