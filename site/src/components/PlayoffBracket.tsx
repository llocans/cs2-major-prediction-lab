import { useState } from 'react'
import type { BracketMatch } from '../../../engine/playoffs/bracket.ts'
import { pct } from '../lib/format.ts'
import { PHONE, useMediaQuery } from '../lib/useMediaQuery.ts'
import type { Pick } from '../lib/verdict.ts'
import { PickMark } from './PickMark.tsx'
import { RoundButtons } from './RoundButtons.tsx'
import { TeamLogo } from './TeamLogo.tsx'

/** How a decided match was decided. */
export type MatchKind = 'real' | 'override'

interface Props {
  matches: BracketMatch[]
  rounds: number
  /** Real or override, keyed by pair; undecided matches are absent. */
  kinds: Map<string, MatchKind>
  /** Real series score "2-1" (teamA first), keyed by pair. */
  scores: Map<string, string>
  /** Probability that teamA wins an open match, keyed by pair. */
  pending: Map<string, number>
  /** The model's saved pick for finished matches, keyed "round|a|b" (absent before the seeds). */
  picks?: Map<string, Pick>
  /** When a match is or was played, keyed by pair, in the visitor's time zone. */
  times?: Map<string, string>
  /** The event's team name (design.md: full names in the playoff bracket, as in its table). */
  name: (teamId: string) => string
  seedOf: (teamId: string) => number | undefined
  /** Absent: no what-ifs (e.g. before the seeds are known). */
  onPick?: (match: BracketMatch, winner: string) => void
  /** Note shown under the final, e.g. an unverified veto. */
  finalNote?: string
  /** Team ids are seed slots ("1".."8"), not teams: an empty circle instead of a logo. */
  slotsOnly?: boolean
}

/**
 * Column width and gap. Three columns and two gaps fit the page at 1024 px (945 px beside a classic
 * scrollbar) without scrolling; from 1280 px they are wider, as on the canvas.
 */
const NARROW = { column: 280, gap: 44 }
const WIDE = { column: 340, gap: 60 }
/** A card: a header naming the match, then one row per team, with a line above each. */
const HEADER = 30
const ROW = 40
/** A team row on a phone: the whole row is the what-if button. */
const PHONE_ROW = 44
/** The final's card is a little larger than the others, with a neutral edge and a "Final" tag. */
const FINAL_ROW = ROW + 6
const FINAL_UNIT = HEADER + 2 * (FINAL_ROW + 1) + 4
const UNIT = HEADER + 2 * (ROW + 1) + 2
const ROW_GAP = 20
/** Always kept under the final, so the third-place match never moves when the note shows. */
const NOTE = 20
const THIRD_GAP = 36

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

function roundName(round: number, rounds: number): string {
  if (round === rounds) return 'Final'
  if (round === rounds - 1) return 'Semifinals'
  if (round === rounds - 2) return 'Quarterfinals'
  return `Round ${round}`
}

const isFinal = (match: BracketMatch, rounds: number) => match.round === rounds && !match.thirdPlace

function matchName(match: BracketMatch, rounds: number): string {
  if (match.thirdPlace) return 'Third place'
  if (match.round === rounds) return 'Final'
  const one = roundName(match.round, rounds).replace(/s$/, '')
  return `${one} ${match.index + 1}`
}

/**
 * Single-elimination bracket (canvas `EvPlayoffs`): first round on the left, the final (and third
 * place) on the right, joined by lines. On a phone, one round at a time.
 */
export function PlayoffBracket(props: Props) {
  const phone = useMediaQuery(PHONE)
  return phone ? <OneRound {...props} /> : <Columns {...props} />
}

function Columns(props: Props) {
  const { matches, rounds, finalNote } = props
  const { column: COLUMN, gap: GAP } = useMediaQuery('(min-width: 1280px)') ? WIDE : NARROW
  const firstRound = matches.filter((m) => m.round === 1 && !m.thirdPlace).length
  const top = (round: number, index: number): number => {
    if (round === 1) return index * (UNIT + ROW_GAP)
    return (top(round - 1, index * 2) + top(round - 1, index * 2 + 1)) / 2
  }
  const left = (round: number) => (round - 1) * (COLUMN + GAP)
  const finalTop = top(rounds, 0)
  const third = matches.find((m) => m.thirdPlace)
  const thirdTop = finalTop + UNIT + NOTE + THIRD_GAP
  // The larger final card stays centred on the line that leads into it.
  const finalRise = (FINAL_UNIT - UNIT) / 2
  const width = rounds * COLUMN + (rounds - 1) * GAP
  const height = Math.max(top(1, firstRound - 1) + UNIT, third ? thirdTop + UNIT : 0) + 4

  const lines = matches
    .filter((m) => !m.thirdPlace && m.round < rounds)
    .map((m) => {
      const x1 = left(m.round) + COLUMN
      const y1 = top(m.round, m.index) + UNIT / 2
      const x2 = left(m.round + 1)
      const y2 = top(m.round + 1, Math.floor(m.index / 2)) + UNIT / 2
      const mid = x1 + GAP / 2
      const decidedForReal =
        m.teamA !== undefined &&
        m.teamB !== undefined &&
        props.kinds.get(pairKey(m.teamA, m.teamB)) === 'real'
      return { d: `M${x1},${y1} H${mid} V${y2} H${x2}`, dashed: !decidedForReal }
    })

  const place = (m: BracketMatch, y: number) => (
    <div
      key={`${m.round}-${m.index}-${m.thirdPlace ? 'third' : ''}`}
      className="absolute"
      style={{ left: left(m.round), top: y, width: COLUMN }}
    >
      <MatchCard {...props} match={m} {...(isFinal(m, rounds) ? { row: FINAL_ROW } : {})} />
    </div>
  )

  return (
    <div className="overflow-x-auto pb-2" data-scrolls>
      <div className="relative" style={{ width, height }}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          {lines.map((line) => (
            <path
              key={line.d}
              d={line.d}
              fill="none"
              stroke="var(--rule-2)"
              strokeWidth={1.5}
              strokeDasharray={line.dashed ? '4 4' : undefined}
            />
          ))}
        </svg>
        {matches
          .filter((m) => !m.thirdPlace)
          .map((m) => place(m, top(m.round, m.index) - (m.round === rounds ? finalRise : 0)))}
        {finalNote && (
          <p
            className="absolute text-[11px] leading-tight text-ink-3"
            style={{ left: left(rounds), top: finalTop + UNIT + finalRise + 4, width: COLUMN }}
          >
            {finalNote}
          </p>
        )}
        {third && place(third, thirdTop)}
      </div>
    </div>
  )
}

const SHORT_ROUND: Record<string, string> = { Quarterfinals: 'Quarters', Semifinals: 'Semis' }

/** Phone: one round's cards under each other; the last one holds the third-place match too. */
function OneRound(props: Props) {
  const { matches, rounds, finalNote } = props
  const [picked, setPicked] = useState<number>()
  // Opens on the first round that still has a match to play, else on the final.
  const open = matches.find((m) => !m.thirdPlace && m.winner === undefined)?.round ?? rounds
  const round = picked ?? open
  const shown = matches
    .filter((m) => (m.thirdPlace ? round === rounds : m.round === round))
    .sort((a, b) => Number(a.thirdPlace ?? false) - Number(b.thirdPlace ?? false))
  return (
    <div>
      <RoundButtons
        rounds={Array.from({ length: rounds }, (_, i) => {
          const full = roundName(i + 1, rounds)
          return { round: i + 1, text: SHORT_ROUND[full] ?? full, label: full }
        })}
        selected={round}
        onSelect={setPicked}
      />
      <div className="flex flex-col gap-3">
        {shown.map((m) => (
          <div key={`${m.round}-${m.index}-${m.thirdPlace ? 'third' : ''}`}>
            <MatchCard {...props} match={m} row={PHONE_ROW} />
            {!m.thirdPlace && m.round < rounds && (
              <p className="mt-1 text-xs text-ink-3">
                Winner to{' '}
                {m.round + 1 === rounds
                  ? 'the final'
                  : `${roundName(m.round + 1, rounds)
                      .replace(/s$/, '')
                      .toLowerCase()} ${Math.floor(m.index / 2) + 1}`}
              </p>
            )}
            {!m.thirdPlace && m.round === rounds && finalNote && (
              <p className="mt-1 text-xs text-ink-3">{finalNote}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * The teams to show in a match. Once both are known, the higher seed first (the engine's order).
 * Before that, whichever team is already through, in the slot of the match it came from.
 */
function shownTeams(match: BracketMatch, all: readonly BracketMatch[]): Array<string | undefined> {
  if (match.teamA !== undefined && match.teamB !== undefined) return [match.teamA, match.teamB]
  if (match.round === 1) return [undefined, undefined]
  const feeder = (index: number) =>
    all.find((m) => !m.thirdPlace && m.round === match.round - 1 && m.index === index)
  const [top, bottom] = match.thirdPlace ? [0, 1] : [match.index * 2, match.index * 2 + 1]
  const through = (m: BracketMatch | undefined) =>
    m?.winner === undefined
      ? undefined
      : match.thirdPlace
        ? m.winner === m.teamA
          ? m.teamB
          : m.teamA
        : m.winner
  return [through(feeder(top)), through(feeder(bottom))]
}

/**
 * One match: its name, format and time, then both teams with seed, logo and score or chance. A
 * team still to play is one button that forces its win.
 */
function MatchCard(props: Props & { match: BracketMatch; row?: number }) {
  const { row = ROW } = props
  const { match, matches, rounds, kinds, scores, pending, picks, times } = props
  const { name, seedOf, onPick, slotsOnly } = props
  const key = match.teamA && match.teamB ? pairKey(match.teamA, match.teamB) : ''
  const kind = kinds.get(key)
  const pick = kind === 'real' ? picks?.get(`${match.round}|${key}`) : undefined
  const pA = pending.get(key)
  const [scoreA, scoreB] = (scores.get(key) ?? '').split('-')
  const [first, second] = shownTeams(match, matches)
  const sides = [
    { team: first, p: pA, score: scoreA },
    { team: second, p: pA === undefined ? undefined : 1 - pA, score: scoreB },
  ]
  const time = slotsOnly
    ? undefined
    : (times?.get(key) ?? (kind === 'real' ? undefined : 'Time TBA'))

  return (
    // A group, not a landmark: eight match regions would crowd a screen reader's landmark list.
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for form controls, not a match.
    <div
      role="group"
      aria-label={matchName(match, rounds)}
      className={`overflow-hidden rounded-md bg-panel ${isFinal(match, rounds) ? 'border-2 border-ink-3' : 'border border-rule'}`}
    >
      <p className="flex items-center gap-2 px-3 font-display" style={{ height: HEADER }}>
        {isFinal(match, rounds) ? (
          <span className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wider text-ink-3">
            <span className="rounded-sm bg-ink px-1.5 font-bold text-page">Final</span>
            {match.format}
          </span>
        ) : (
          <span className="truncate text-[13px] font-semibold uppercase tracking-wider text-ink-3">
            {matchName(match, rounds)} · {match.format}
          </span>
        )}
        {time && <span className="num ml-auto shrink-0 font-sans text-xs text-ink-3">{time}</span>}
      </p>
      {sides.map(({ team, p, score }, index) => {
        const won = team !== undefined && match.winner === team
        const lost = match.winner !== undefined && !won
        const seed = team === undefined ? undefined : seedOf(team)
        const forced = kind === 'override'
        const open =
          kind !== 'real' && team !== undefined && match.teamA && match.teamB && onPick
            ? onPick
            : undefined
        const className = [
          'flex w-full items-center gap-2.5 border-t border-rule px-3 text-left text-sm leading-none',
          // A dashed outline marks a what-if win (a guess, not a result), as in the Swiss bracket.
          // Under keyboard focus the ring takes its place.
          won && forced
            ? 'outline-[1.5px] outline-dashed outline-accent -outline-offset-2 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-ink'
            : '',
          open ? 'cursor-pointer hover:bg-accent-soft' : '',
        ].join(' ')
        const content = (
          <>
            <span className="num w-3 shrink-0 text-right text-xs text-ink-3">{seed ?? ''}</span>
            {team !== undefined && !slotsOnly ? (
              <TeamLogo teamId={team} size="md" />
            ) : (
              <span className="flex h-5 w-6 shrink-0 justify-center" aria-hidden="true">
                <span className="h-5 w-5 rounded-full border border-dashed border-rule-2" />
              </span>
            )}
            <span
              className={[
                'min-w-0 flex-1 truncate',
                team === undefined || lost
                  ? 'text-ink-3'
                  : won
                    ? 'font-semibold text-ink'
                    : 'text-ink',
              ].join(' ')}
              title={team === undefined ? undefined : name(team)}
            >
              {team === undefined ? 'TBD' : name(team)}
            </span>
            {pick && pick.team === team && <PickMark pick={pick} />}
            {kind === 'real' ? (
              <span
                className={`num min-w-4 text-right font-display text-xl font-semibold ${won ? 'text-ink' : 'text-ink-3'}`}
              >
                {score}
              </span>
            ) : open ? (
              <span
                // A what-if win is the viewer's own pick, not a prediction: it never pulses.
                data-keep-accent={forced || undefined}
                className={`num text-right font-display text-xl font-semibold ${
                  forced
                    ? won
                      ? 'text-accent'
                      : 'text-ink-3'
                    : // Both sides' chances are the model's: orange, the underdog's too.
                      'text-accent'
                }`}
              >
                {forced ? (won ? 'W*' : 'L') : p === undefined ? '…' : pct(p)}
              </span>
            ) : null}
          </>
        )
        return open && team !== undefined ? (
          <button
            // biome-ignore lint/suspicious/noArrayIndexKey: the two sides of a match.
            key={index}
            type="button"
            className={className}
            style={{ height: row + 1 }}
            onClick={() => open(match, team)}
            aria-pressed={forced && won}
            aria-label={
              forced && won
                ? `${name(team)} forced to win; clear the override`
                : `Force ${name(team)} to win${p === undefined || forced ? '' : ` (now ${pct(p)})`}`
            }
            title={forced && won ? 'Clear override' : `Force ${name(team)} to win`}
          >
            {content}
          </button>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: the two sides of a match.
          <div key={index} className={className} style={{ height: row + 1 }}>
            {content}
          </div>
        )
      })}
    </div>
  )
}
