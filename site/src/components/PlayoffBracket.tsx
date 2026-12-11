import type { BracketMatch } from '../../../engine/playoffs/bracket.ts'
import { pct } from '../lib/format.ts'
import type { Pick } from '../lib/verdict.ts'
import { PickMark } from './PickMark.tsx'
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
  name: (teamId: string) => string
  /** Short name for the bracket slots (design.md: short names in tight spots). */
  short: (teamId: string) => string
  seedOf: (teamId: string) => number | undefined
  /** Absent: no what-ifs (e.g. before the seeds are known). */
  onPick?: (match: BracketMatch, winner: string) => void
  /** Note shown under the final, e.g. an unverified veto. */
  finalNote?: string
  /** Team ids are seed slots ("1".."8"), not teams: an empty circle instead of a logo. */
  slotsOnly?: boolean
}

/** Column, gap and card size as in the Swiss bracket (`bracket-layout.ts`), so the pages match. */
const COLUMN = 212
const GAP = 40
const MATCH = 54
/** Each match sits in a small panel whose header names it ("Semifinal 2") and its format. */
const MATCH_HEADER = 24
const BORDER = 1
/** Under the card, as on its sides (4 px inset plus the border). */
const PAD_BOTTOM = 4
const UNIT = BORDER + MATCH_HEADER + MATCH + PAD_BOTTOM + BORDER
/** Where a connector meets a card: the middle of the card, inside the panel. */
const CARD_MIDDLE = BORDER + MATCH_HEADER + MATCH / 2
const ROW_GAP = 16
/** Always kept under the final, so the third-place match never moves when the note shows. */
const NOTE = 20
const THIRD_GAP = 40

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

function roundName(round: number, rounds: number): string {
  if (round === rounds) return 'Final'
  if (round === rounds - 1) return 'Semifinals'
  if (round === rounds - 2) return 'Quarterfinals'
  return `Round ${round}`
}

function matchName(match: BracketMatch, rounds: number): string {
  if (match.thirdPlace) return 'Third place'
  if (match.round === rounds) return 'Final'
  const one = roundName(match.round, rounds).replace(/s$/, '')
  return `${one} ${match.index + 1}`
}

/**
 * Single-elimination bracket: first round on the left, the final (and third place) on the right.
 * Each match is a small panel naming it (so no round labels above the columns), around the same
 * card as the Swiss bracket.
 */
export function PlayoffBracket(props: Props) {
  const { matches, rounds, finalNote } = props
  const firstRound = matches.filter((m) => m.round === 1 && !m.thirdPlace).length
  const top = (round: number, index: number): number => {
    if (round === 1) return index * (UNIT + ROW_GAP)
    return (top(round - 1, index * 2) + top(round - 1, index * 2 + 1)) / 2
  }
  const left = (round: number) => (round - 1) * (COLUMN + GAP)
  const finalTop = top(rounds, 0)
  const third = matches.find((m) => m.thirdPlace)
  const thirdTop = finalTop + UNIT + NOTE + THIRD_GAP
  const width = rounds * COLUMN + (rounds - 1) * GAP
  const height = Math.max(top(1, firstRound - 1) + UNIT, third ? thirdTop + UNIT : 0) + 4

  const lines = matches
    .filter((m) => !m.thirdPlace && m.round < rounds)
    .map((m) => {
      const x1 = left(m.round) + COLUMN
      const y1 = top(m.round, m.index) + CARD_MIDDLE
      const x2 = left(m.round + 1)
      const y2 = top(m.round + 1, Math.floor(m.index / 2)) + CARD_MIDDLE
      const mid = x1 + GAP / 2
      const decidedForReal =
        m.teamA !== undefined &&
        m.teamB !== undefined &&
        props.kinds.get(pairKey(m.teamA, m.teamB)) === 'real'
      return { d: `M${x1},${y1} H${mid} V${y2} H${x2}`, dashed: !decidedForReal }
    })

  const place = (m: BracketMatch, y: number) => (
    // A group, not a landmark: eight match regions would crowd a screen reader's landmark list.
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for form controls, not a match.
    <div
      key={`${m.round}-${m.index}-${m.thirdPlace ? 'third' : ''}`}
      role="group"
      className="absolute flex flex-col rounded-md border border-rule bg-paper-2"
      style={{ left: left(m.round), top: y, width: COLUMN, height: UNIT }}
      aria-label={matchName(m, rounds)}
    >
      <header
        className="flex shrink-0 items-center gap-2 px-2 font-display"
        style={{ height: MATCH_HEADER }}
      >
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-2">
          {matchName(m, rounds)}
        </span>
        <span className="ml-auto text-xs font-semibold uppercase tracking-wider text-ink-3">
          {m.format}
        </span>
      </header>
      <div className="px-1">
        <MatchBox match={m} {...props} />
      </div>
    </div>
  )

  return (
    <section className="overflow-x-auto pb-2" aria-label="Playoff bracket" data-scrolls>
      <div className="relative" style={{ width, height }}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          {lines.map((line) => (
            <path
              key={line.d}
              d={line.d}
              fill="none"
              stroke="var(--rule)"
              strokeWidth={1}
              strokeDasharray={line.dashed ? '3 3' : undefined}
            />
          ))}
        </svg>
        {matches.filter((m) => !m.thirdPlace).map((m) => place(m, top(m.round, m.index)))}
        {finalNote && (
          <p
            className="absolute text-[11px] leading-tight text-ink-3"
            style={{ left: left(rounds), top: finalTop + UNIT + 4, width: COLUMN }}
          >
            {finalNote}
          </p>
        )}
        {third && place(third, thirdTop)}
      </div>
    </section>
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

/** One match card, styled like the Swiss bracket's: 20 px logos, short names, score or chance. */
function MatchBox(props: Props & { match: BracketMatch }) {
  const { match, matches, kinds, scores, pending, picks, name, short, seedOf, onPick, slotsOnly } =
    props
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

  return (
    <div
      className="grid overflow-hidden rounded-sm border border-rule bg-paper"
      style={{ height: MATCH, gridTemplateRows: '1fr 1fr' }}
    >
      {sides.map(({ team, p, score }, index) => {
        const won = team !== undefined && match.winner === team
        const lost = match.winner !== undefined && !won
        const seed = team === undefined ? undefined : seedOf(team)
        return (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: the two sides of a match.
            key={index}
            className={[
              'flex items-center gap-1.5 px-2 text-sm leading-none',
              index === 0 ? 'border-b border-rule' : '',
              // A dashed outline marks a what-if win (a guess, not a result), as in the Swiss bracket.
              won && kind === 'override'
                ? 'outline-[1.5px] outline-dashed outline-accent -outline-offset-2'
                : '',
            ].join(' ')}
          >
            <span className="num w-3 shrink-0 text-right text-[11px] text-ink-3">{seed ?? ''}</span>
            {team !== undefined && !slotsOnly ? (
              <TeamLogo teamId={team} size="md" />
            ) : (
              <span className="flex h-5 w-6 shrink-0 justify-center" aria-hidden="true">
                <span className="h-5 w-5 rounded-full border border-rule" />
              </span>
            )}
            <span
              className={[
                'min-w-0 flex-1 truncate',
                team === undefined
                  ? 'text-ink-3'
                  : won
                    ? 'font-semibold text-ink'
                    : lost
                      ? 'text-ink-3'
                      : 'text-ink',
              ].join(' ')}
              title={team === undefined ? undefined : name(team)}
            >
              {team === undefined ? 'TBD' : short(team)}
            </span>
            {pick && pick.team === team && <PickMark pick={pick} />}
            {kind === 'real' ? (
              <span
                className={`num min-w-4 text-right text-sm ${won ? 'font-semibold text-ink' : 'text-ink-3'}`}
              >
                {score}
              </span>
            ) : team !== undefined && match.teamA && match.teamB && onPick ? (
              <button
                type="button"
                onClick={() => onPick(match, team)}
                aria-pressed={kind === 'override' && won}
                aria-label={
                  kind === 'override' && won
                    ? `${name(team)} forced to win; clear the override`
                    : `Force ${name(team)} to win${p === undefined || kind === 'override' ? '' : ` (now ${pct(p)})`}`
                }
                // A what-if win is the viewer's own pick, not a prediction: it never pulses.
                data-keep-accent={kind === 'override' || undefined}
                className={[
                  'num -mr-1 self-stretch rounded-sm px-1 text-xs',
                  kind === 'override'
                    ? won
                      ? 'font-semibold text-accent'
                      : 'text-ink-3'
                    : 'text-accent hover:bg-accent-soft',
                ].join(' ')}
                title={kind === 'override' && won ? 'Clear override' : `Force ${name(team)} to win`}
              >
                {kind === 'override' ? (won ? 'W*' : 'L') : p === undefined ? '…' : pct(p)}
              </button>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
