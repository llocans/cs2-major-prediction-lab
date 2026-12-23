import type { StageAccuracy } from '../lib/accuracy.ts'
import { eventToday } from '../lib/data.ts'
import { pct } from '../lib/format.ts'
import { stageBoxes } from '../lib/overview.ts'
import { eventHref } from '../lib/router.ts'
import { versionName } from '../lib/track.ts'
import type { TrackedEvent } from '../pages/TrackRecordPage.tsx'
import { ScrollTable, STICKY } from './ScrollTable.tsx'
import { SQUARE } from './SquareLegend.tsx'

/** Live red, and ink on the hovered row: red on its lighter ground is under 4.5:1 in the dark theme. */
const LIVE = 'text-live group-hover:text-ink'

/** "Live · Playoffs", "Finished" or "Backtest · not run yet", with its colour. */
function status({ summary, data, accuracy }: TrackedEvent): [string, string] {
  if (summary.backtest) {
    return [accuracy.scored > 0 ? 'Backtest' : 'Backtest · not run yet', 'text-ink-3']
  }
  if (summary.status !== 'live') return ['Finished', 'text-win']
  const current = stageBoxes(data.config, data.results.matches, eventToday(data.config)).find(
    (box) => box.state !== 'finished',
  )
  return [current ? `Live · ${current.stage.name}` : 'Live', LIVE]
}

/**
 * One event on the Track record page (canvas `TrackRecordB`, row "stage per line"): its numbers and
 * a line of squares per stage. Open, its stages as a table (`TrackEventOpen`).
 */
export function TrackEventRow(props: {
  event: TrackedEvent
  /** Squares in the largest stage of any event: every line uses its scale. */
  widest: number
  open: boolean
  onToggle: (row: Element) => void
  /** Lab, "track-squares". */
  squares?: 'line' | 'wrap' | 'tall'
}) {
  const { event, widest, open, onToggle, squares = 'line' } = props
  const { summary, accuracy } = event
  const [label, colour] = status(event)
  const { scored, favouriteWon, brier, market } = accuracy
  const id = `event-detail-${summary.id}`
  const edge = summary.status === 'live' ? 'var(--color-live)' : summary.look.colour
  return (
    <div
      className="rounded-md border border-l-[3px] border-rule bg-panel"
      style={{ borderLeftColor: edge }}
    >
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          data-event={summary.id}
          onClick={(e) => onToggle(e.currentTarget)}
          className="group grid w-full grid-cols-[minmax(0,1fr)_14px] items-center gap-x-4 gap-y-4 px-4 py-4 text-left hover:over-hover focus-visible:-outline-offset-2 sm:px-5 md:grid-cols-[220px_minmax(0,1fr)_16px] md:gap-x-8"
        >
          <span className="col-start-1 flex flex-col gap-2.5">
            <span className="flex flex-col gap-1">
              <span className="text-[17px] font-semibold">{summary.name}</span>
              <span className={`text-xs font-semibold ${colour}`}>{label}</span>
            </span>
            <span className="flex flex-wrap items-baseline gap-x-6 gap-y-1 md:flex-col">
              <span className="flex items-baseline gap-2">
                <span className="num font-display text-[30px] font-bold leading-none">
                  {scored ? pct(favouriteWon / scored) : 'TBA'}
                </span>
                <span className="num text-xs text-ink-3">
                  {scored ? `favourite won ${favouriteWon} of ${scored}` : 'favourite won'}
                </span>
              </span>
              <span className="flex items-baseline gap-2">
                <span
                  className={`num font-display text-[22px] font-bold leading-none ${brier === undefined ? 'text-ink-4' : 'text-accent'}`}
                >
                  {brier === undefined ? 'TBA' : brier.toFixed(3)}
                </span>
                <span className="num text-xs text-ink-3">
                  error ·{' '}
                  {!market
                    ? 'market TBA'
                    : market.matches === scored
                      ? `market ${market.market.toFixed(3)}`
                      : `on ${market.matches} with odds: model ${market.model.toFixed(3)}, market ${market.market.toFixed(3)}`}
                </span>
              </span>
            </span>
          </span>
          <span className="col-span-2 row-start-2 flex min-w-0 flex-col gap-2.5 md:col-span-1 md:col-start-2 md:row-start-1">
            {accuracy.stages.map((stage) =>
              squares === 'line' ? (
                <StageLine key={stage.stage.id} stage={stage} widest={widest} />
              ) : (
                <StageLineNarrow
                  key={stage.stage.id}
                  stage={stage}
                  widest={widest}
                  tall={squares === 'tall'}
                />
              ),
            )}
          </span>
          <span
            className={`col-start-2 row-start-1 text-lg text-ink-4 md:col-start-3 ${open ? 'rotate-90' : ''}`}
            aria-hidden="true"
          >
            ›
          </span>
        </button>
      </h3>
      {open && <StageTable id={id} event={event} />}
    </div>
  )
}

/**
 * The squares of a stage, grouped by round, with "favourite won / played" right after them (never in
 * a column at the row's far end). Squares keep one size across stages: each row's width is its
 * share of the widest stage, measured without the count's room (`COUNT_ROOM`).
 */
function StageLine({ stage, widest }: { stage: StageAccuracy; widest: number }) {
  const groups = stage.rounds.map((round) => ({
    key: String(round.round),
    kinds: round.matches.map((m) => m.kind),
  }))
  if (stage.unpredicted > 0) {
    groups.push({ key: 'rest', kinds: Array.from({ length: stage.unpredicted }, () => 'open') })
  }
  const total = groups.reduce((n, g) => n + g.kinds.length, 0)
  const count = stage.scored > 0 ? `${stage.favouriteWon}/${stage.scored}` : 'TBA'
  return (
    <span className="grid grid-cols-1 items-center gap-x-3.5 gap-y-1 md:grid-cols-[78px_minmax(0,1fr)]">
      <span className="text-xs uppercase tracking-[0.05em] text-ink-3">{stage.stage.name}</span>
      <span
        className="flex items-center gap-2.5"
        role="img"
        aria-label={
          stage.scored > 0
            ? `${stage.stage.name}: the favourite won ${stage.favouriteWon} of ${stage.scored}`
            : `${stage.stage.name}: no scored matches yet`
        }
      >
        <span
          className="flex shrink-0 gap-[3px] md:gap-1.5"
          style={{ width: `calc((100% - ${COUNT_ROOM}px) * ${total / widest})` }}
        >
          {groups.map((group) => (
            <span
              key={group.key}
              className="flex min-w-0 gap-px md:gap-0.5"
              style={{ flex: `${group.kinds.length} 1 0` }}
            >
              {group.kinds.map((kind, i) => (
                <span
                  // biome-ignore lint/suspicious/noArrayIndexKey: squares are fixed and in order.
                  key={i}
                  className={`box-border h-3 min-w-0 flex-1 rounded-[1px] md:rounded-sm ${SQUARE[kind]}`}
                />
              ))}
            </span>
          ))}
        </span>
        <span className="num whitespace-nowrap text-xs text-ink-2" aria-hidden="true">
          {count}
        </span>
      </span>
    </span>
  )
}

/** Lab: the count beside the stage's name, so the squares get the whole width. */
function StageLineNarrow(props: { stage: StageAccuracy; widest: number; tall: boolean }) {
  const { stage, widest, tall } = props
  const total = stage.rounds.reduce((n, r) => n + r.matches.length, 0)
  return (
    <span className="flex flex-col gap-1.5">
      <span className="flex items-baseline gap-2 text-xs">
        <span className="uppercase tracking-[0.05em] text-ink-3">{stage.stage.name}</span>
        <span className="num font-semibold text-ink-2">
          {stage.favouriteWon}/{stage.scored}
        </span>
      </span>
      <span
        className={tall ? 'flex gap-1' : 'flex flex-wrap gap-x-2.5 gap-y-1'}
        style={tall ? { width: `${(total / widest) * 100}%` } : undefined}
      >
        {stage.rounds.map((round) => (
          <span
            key={round.round}
            className={`flex ${tall ? 'gap-px' : 'gap-0.5'}`}
            style={tall ? { flex: `${round.matches.length} 1 0` } : undefined}
          >
            {round.matches.map((m) => (
              <span
                key={`${m.favourite}-${m.other}`}
                className={`box-border rounded-sm ${tall ? 'h-5 min-w-0 flex-1' : 'size-3.5'} ${SQUARE[m.kind]}`}
              />
            ))}
          </span>
        ))}
      </span>
    </span>
  )
}

/** Room for the count after the squares: its widest text ("22/33") and the gap before it. */
const COUNT_ROOM = 48

function StageTable({ id, event }: { id: string; event: TrackedEvent }) {
  const { summary, data, accuracy } = event
  const boxes = stageBoxes(data.config, data.results.matches, eventToday(data.config))
  const head = 'border-b border-rule px-2.5 pb-2 align-bottom text-xs font-medium'
  const cell = 'num border-b border-rule px-2.5 py-2.5 text-right align-top'
  return (
    <div id={id} className="flex flex-col gap-3.5 border-t border-rule-2 px-4 py-4 sm:px-5">
      <ScrollTable>
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="bg-panel text-ink-4">
              <th className={`${head} ${STICKY} pl-0 text-left`}>Stage</th>
              <th className={`${head} text-right`}>Matches</th>
              <th className={`${head} text-right`}>Favourite won</th>
              <th className={`${head} text-right`}>Our error</th>
              <th className={`${head} text-right`}>Market (matches with odds)</th>
              <th className={`${head} text-right`}>Who goes through: our error</th>
              <th className={`${head} pr-0 text-right`}>Official version</th>
            </tr>
          </thead>
          <tbody>
            {accuracy.stages.map((stage, i) => {
              const { market, scored, favouriteWon, brier, expected, version } = stage
              const partial = market !== undefined && market.matches < scored
              const pending = stage.stage.type === 'swiss' && boxes[i]?.state !== 'finished'
              return (
                <tr key={stage.stage.id} className="bg-panel">
                  <th
                    scope="row"
                    className={`${STICKY} border-b border-rule py-2.5 pr-2.5 text-left align-top font-semibold`}
                  >
                    {stage.stage.name}
                  </th>
                  <td className={cell}>
                    {stage.toPlay > 0 ? `${scored} of ${scored + stage.toPlay}` : scored}
                  </td>
                  <td className={cell}>
                    {scored ? (
                      <>
                        <b>{favouriteWon}</b>{' '}
                        <span className="text-xs text-ink-4">({pct(favouriteWon / scored)})</span>
                      </>
                    ) : (
                      'TBA'
                    )}
                  </td>
                  <td className={`${cell} font-semibold`}>
                    {brier === undefined ? 'TBA' : brier.toFixed(3)}
                  </td>
                  <td className={cell}>
                    {market ? (
                      <>
                        {market.market.toFixed(3)}{' '}
                        <span className="text-xs text-ink-4">({market.matches})</span>
                        {partial && (
                          <span className={`block text-xs text-ink-4`}>
                            ours on these {market.model.toFixed(3)}
                          </span>
                        )}
                      </>
                    ) : (
                      'TBA'
                    )}
                  </td>
                  <td className={cell}>
                    {stage.stage.type === 'single-elimination'
                      ? 'n/a · knockout'
                      : expected
                        ? expected.brier.toFixed(3)
                        : pending
                          ? 'after the stage'
                          : scored === 0
                            ? 'TBA'
                            : '–'}
                  </td>
                  <td className={`${cell} pr-0`}>
                    {version
                      ? `${versionName(version)}${stage.olderVersions.length === 0 ? ' only' : ''}`
                      : 'TBA'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </ScrollTable>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="max-w-prose text-xs text-ink-4">
          Error = Brier, lower is better, coin flip 0.250.
        </p>
        <a
          href={eventHref(summary.id, { tab: 'accuracy' })}
          className="inline-block py-1 text-sm font-semibold text-ink underline underline-offset-2 max-lg:inline-flex max-lg:min-h-11 max-lg:items-center"
        >
          Open this event's Accuracy page →
        </a>
      </div>
    </div>
  )
}
