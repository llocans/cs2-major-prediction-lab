import type { CSSProperties } from 'react'
import { pct } from '../lib/format.ts'
import type { PredictionRow, Square } from '../lib/overview.ts'
import { eventHref } from '../lib/router.ts'
import { SectionHeader } from './Page.tsx'

const SQUARE: Record<Square, string> = {
  won: 'bg-win-mark',
  close: 'square-close',
  upset: 'square-upset',
  open: 'border border-ink-4',
}

/** One match as a square (design.md, "Brackets and squares"). */
const Mark = (props: { kind: Square; className?: string; style?: CSSProperties }) => (
  <span
    className={`rounded-[1px] ${SQUARE[props.kind]} ${props.className ?? ''}`}
    style={props.style}
  />
)

/**
 * "Model's predictions" (canvas `EvOverview`, `EvOverviewDone`, `EvBacktest`): how often the team
 * the model favoured won, in all and per stage, with one square per match in round order; matches
 * still to play are empty squares, so each stage shows whole. `rows` without a scored match read
 * TBA (a backtest not run yet).
 */
export function ModelRecord(props: {
  eventId: string
  rows: PredictionRow[]
  /** A backtest not run yet: its empty squares are not "to play" but not run. */
  backtest?: boolean
}) {
  const { eventId, rows, backtest = false } = props
  const openText = backtest ? 'not run yet' : 'to play'
  const count = (row: PredictionRow) =>
    row.scored > 0 ? `${row.favouriteWon} of ${row.scored}` : backtest ? 'TBA' : '–'
  const scored = rows.reduce((sum, r) => sum + r.scored, 0)
  const won = rows.reduce((sum, r) => sum + r.favouriteWon, 0)
  // Every square the same size on every row: 10 px, smaller only when the largest stage would not
  // fit its row (a phone).
  const most = Math.max(1, ...rows.map((r) => r.rounds.reduce((n, round) => n + round.length, 0)))
  const roundGaps = Math.max(0, ...rows.map((r) => r.rounds.length - 1))
  // Measured against the row's squares cell (a CSS container), so every row's squares are the same
  // size while each row's count sits right after its own last square. On wider screens the count
  // shares the cell (`--count-room`); on a phone it sits above the squares.
  const square = `min(10px, calc((100cqw - var(--count-room) - ${(most - 1) * 2 + roundGaps * 4}px) / ${most}))`
  // One label column for every row, wide enough for the longest stage name ("Group stage").
  const label = Math.max(64, ...rows.map((r) => r.stage.name.length * 7))
  const track = most * 10 + (most - 1) * 2 + roundGaps * 4
  return (
    <section>
      <SectionHeader title="Model's predictions" />
      <div className="grid gap-x-7 gap-y-4 md:grid-cols-[200px_minmax(0,1fr)] md:items-center">
        <div>
          <p
            className={`num whitespace-nowrap font-display text-[44px] font-bold leading-none ${scored === 0 ? 'text-ink-4' : ''}`}
          >
            {scored === 0 ? 'TBA' : `${won} of ${scored}`}
          </p>
          <p className="mt-1.5 text-[13px] text-ink-3">
            matches won by the team the model favoured
            {scored > 0 && ` (${pct(won / scored)})`}
          </p>
        </div>
        <div>
          {rows.map((row) => (
            <div
              key={row.stage.id}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 py-[5px] md:grid-cols-[var(--label)_minmax(0,calc(var(--track)+72px))] md:gap-x-4"
              style={{ '--track': `${track}px`, '--label': `${label}px` } as CSSProperties}
            >
              <span className="text-[13px] text-ink-3">{row.stage.name}</span>
              <span className="num text-right text-[13px] md:hidden">{count(row)}</span>
              <div className="@container col-span-2 flex items-center gap-3 [--count-room:0px] md:col-span-1 md:[--count-room:72px]">
                <span
                  className="flex gap-0.5"
                  role="img"
                  aria-label={
                    row.scored > 0
                      ? `${row.stage.name}: the favourite won ${row.favouriteWon} of ${row.scored}`
                      : `${row.stage.name}: no scored matches yet`
                  }
                >
                  {row.rounds.flatMap((round, i) =>
                    round.map((kind, j) => (
                      <Mark
                        // biome-ignore lint/suspicious/noArrayIndexKey: squares are fixed and in order.
                        key={`${i}-${j}`}
                        kind={kind}
                        // A wider gap between rounds.
                        className={`shrink-0 ${i > 0 && j === 0 ? 'ml-1' : ''}`}
                        style={{ width: square, aspectRatio: '1' }}
                      />
                    )),
                  )}
                </span>
                <span
                  className="num hidden whitespace-nowrap text-[13px] md:inline"
                  aria-hidden="true"
                >
                  {count(row)}
                </span>
              </div>
            </div>
          ))}
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-4">
            <span>One square per match:</span>
            <Legend kind="won" text="the favourite won" />
            <Legend kind="close" text="lost a close one" />
            <Legend kind="upset" text="an upset" />
            <Legend kind="open" text={openText} />
            <a
              href={eventHref(eventId, { tab: 'accuracy' })}
              className="inline-block py-1 text-ink-3 hover:text-ink max-lg:inline-flex max-lg:min-h-11 max-lg:items-center max-lg:-my-2.5"
            >
              Accuracy →
            </a>
          </p>
        </div>
      </div>
    </section>
  )
}

const Legend = ({ kind, text }: { kind: Square; text: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <Mark kind={kind} className="size-2.5" />
    {text}
  </span>
)
