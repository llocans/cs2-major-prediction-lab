import { useLayoutEffect, useMemo, useRef } from 'react'
import { marketVerdict, StageDetail } from '../components/AccuracyStage.tsx'
import { CalibrationDots } from '../components/CalibrationDots.tsx'
import { Page, SectionHeader } from '../components/Page.tsx'
import { TeamLogo } from '../components/TeamLogo.tsx'
import {
  type Accuracy,
  type AccuracyMatch,
  eventAccuracy,
  type StageAccuracy,
  type Surprise,
} from '../lib/accuracy.ts'
import { type EventData, teamName, teamShortName } from '../lib/data.ts'
import { pct } from '../lib/format.ts'
import type { Square } from '../lib/overview.ts'
import { setQuery } from '../lib/router.ts'

const SQUARE: Record<Square, string> = {
  won: 'bg-win',
  close: 'bg-loss-close',
  upset: 'bg-upset',
  open: 'border-[1.5px] border-ink-4',
}

/**
 * The event's Accuracy tab (canvas `EvAccuracyB`, `PhAccuracy`): predictions saved before each
 * round against what happened. A click on a stage row opens it below (`?stage=<id>`).
 */
export function AccuracyPage({ event, query }: { event: EventData; query: URLSearchParams }) {
  const accuracy = useMemo(
    () =>
      eventAccuracy({
        config: event.config,
        participants: event.teams.participants,
        results: event.results.matches,
        snapshots: event.snapshots,
        alongsideSnapshots: event.alongsideSnapshots,
        benchmarks: event.benchmarks,
      }),
    [event],
  )
  const open = query.get('stage')
  // Closing the stage open above would move the clicked row away: keep it where it was.
  const anchor = useRef<{ row: Element; top: number }>(undefined)
  useLayoutEffect(() => {
    const kept = anchor.current
    anchor.current = undefined
    if (kept) window.scrollBy(0, kept.row.getBoundingClientRect().top - kept.top)
  })
  const toggle = (id: string, row: Element) => {
    anchor.current = { row, top: row.getBoundingClientRect().top }
    const next = new URLSearchParams(query)
    if (open === id) next.delete('stage')
    else next.set('stage', id)
    setQuery(next)
  }
  return (
    <Page className="pb-4">
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-end">
        <Headline accuracy={accuracy} />
        <Market accuracy={accuracy} />
      </div>

      <section>
        <SectionHeader
          title="Every prediction"
          aside="One square per match, in the order played. Open a stage for its matches."
        />
        <p className="mb-3 max-w-prose text-[13px] text-ink-3">
          Every prediction is saved before its round starts and never edited.
        </p>
        <div className="flex flex-col gap-0.5 overflow-hidden rounded-md border border-rule bg-rule">
          {accuracy.stages.map((stage) => (
            <StageRow
              key={stage.stage.id}
              event={event}
              stage={stage}
              open={open === stage.stage.id}
              onToggle={(row) => toggle(stage.stage.id, row)}
            />
          ))}
        </div>
        <Legend />
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Were the percentages honest?">
          <p className="mb-3 text-[13px] text-ink-3">
            When we made a team favourite, how often did it win? The closer the two dots, the more
            honest. Small groups say little.
          </p>
          {accuracy.calibration.length > 0 ? (
            <CalibrationDots bins={accuracy.calibration} />
          ) : (
            <p className="text-sm text-ink-3">TBA: no match scored yet.</p>
          )}
        </Card>
        <Surprises event={event} surprises={accuracy.surprises} />
      </div>
    </Page>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-rule bg-paper-2 px-5 py-[18px]">
      <h2 className="mb-1.5 font-display text-[19px] font-bold uppercase tracking-[0.02em]">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Headline({ accuracy }: { accuracy: Accuracy }) {
  const { scored, favouriteWon } = accuracy
  return (
    <div>
      <p className="mb-3 text-xs uppercase tracking-[0.06em] text-ink-3">How did the model do?</p>
      <p className="num font-display text-[76px] font-bold leading-none lg:text-[96px]">
        {scored ? favouriteWon : 'TBA'}
        {scored > 0 && <span className="text-ink-4"> / {scored}</span>}
      </p>
      <p className="mt-3 max-w-[520px] text-base leading-snug text-ink-2 sm:text-lg">
        {scored ? (
          <>
            matches won by the team the model favoured. That is{' '}
            <b className="text-accent">{pct(favouriteWon / scored)}</b>, where guessing gets about
            50%.
          </>
        ) : (
          'No match with a saved prediction has been played yet.'
        )}
      </p>
    </div>
  )
}

/** Model, market and coin flip on one scale of average error; lower (left) is better. */
function Market({ accuracy }: { accuracy: Accuracy }) {
  const { market, brier } = accuracy
  const model = market?.model ?? brier
  if (model === undefined) return null
  const values = [model, 0.25, ...(market ? [market.market] : [])]
  // Room at both ends so no label is cut off.
  const low = Math.min(0.2, Math.min(...values) - 0.015)
  const high = Math.max(0.26, Math.max(...values) + 0.015)
  const at = (v: number) => `${((v - low) / (high - low)) * 100}%`
  const mark = 'num absolute -translate-x-1/2 whitespace-nowrap text-center text-xs'
  return (
    <Card title={market ? 'Model vs bookmakers' : 'Model vs coin flip'}>
      {market && <p className="num text-xs text-ink-4">{market.matches} matches with odds</p>}
      <div className="relative mx-1.5 mt-3 h-[76px]">
        <span className="absolute inset-x-0 top-[27px] h-0.5 bg-rule-2" />
        <span className={`${mark} top-0 font-semibold text-accent`} style={{ left: at(model) }}>
          Model {model.toFixed(3)}
          <span className="mx-auto mt-[5px] block size-3 rounded-full bg-accent" />
        </span>
        {market && (
          <span className={`${mark} top-[23px] text-ink-2`} style={{ left: at(market.market) }}>
            <span className="mx-auto block size-2.5 rounded-full bg-ink-2" />
            <span className="mt-1 block">Market {market.market.toFixed(3)}</span>
          </span>
        )}
        <span
          className="absolute top-5 h-[34px] w-0.5 -translate-x-1/2 bg-ink-3"
          style={{ left: at(0.25) }}
        />
        <span className={`${mark} top-[56px] text-ink-3`} style={{ left: at(0.25) }}>
          Coin flip 0.250
        </span>
      </div>
      <p className="flex justify-between text-xs text-ink-4">
        <span>better</span>
        <span>worse</span>
      </p>
      <p className="mt-2.5 text-[13px] text-ink-3">
        Brier score: the average error of our percentages; 0 is perfect, lower is better.
        {market &&
          ` ${marketVerdict(market.model, market.market)}${accuracy.toPlay > 0 ? ' so far' : ''}.`}
      </p>
    </Card>
  )
}

/** What a square says on hover. */
function squareTitle(event: EventData, match: AccuracyMatch): string {
  const favourite = teamName(event, match.favourite)
  const said = `${favourite} v ${teamName(event, match.other)}: we said ${favourite} ${pct(match.p)}`
  return match.winner ? `${said}, ${teamName(event, match.winner)} won` : `${said}, to play`
}

const Mark = ({ kind, title }: { kind: Square; title?: string }) => (
  <span className={`box-border size-[18px] rounded-sm ${SQUARE[kind]}`} title={title} />
)

function StageRow(props: {
  event: EventData
  stage: StageAccuracy
  open: boolean
  onToggle: (row: Element) => void
}) {
  const { event, stage, open, onToggle } = props
  const { scored, favouriteWon, toPlay } = stage
  const id = `stage-detail-${stage.stage.id}`
  const squares = stage.rounds.map((round) => ({
    key: String(round.round),
    marks: round.matches.map((m) => ({
      key: `${m.favourite}-${m.other}`,
      kind: m.kind,
      title: squareTitle(event, m),
    })),
  }))
  if (stage.unpredicted > 0) {
    squares.push({
      key: 'rest',
      marks: Array.from({ length: stage.unpredicted }, (_, i) => ({
        key: String(i),
        kind: 'open' as const,
        title: 'To play',
      })),
    })
  }
  return (
    <div className="bg-paper-2" data-stage-row>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          data-stage={stage.stage.id}
          onClick={(e) => onToggle(e.currentTarget)}
          className="grid w-full grid-cols-[minmax(0,1fr)_auto_14px] items-center gap-x-4 gap-y-2.5 px-3.5 py-3.5 text-left hover:bg-paper-3 focus-visible:-outline-offset-2 sm:px-[18px] md:grid-cols-[110px_minmax(0,1fr)_120px_20px] md:gap-x-5"
        >
          <span className="font-display text-xl font-bold uppercase">{stage.stage.name}</span>
          <span
            className="col-span-3 row-start-2 flex flex-wrap gap-x-3 gap-y-2 md:col-span-1 md:col-start-2 md:row-start-1"
            role="img"
            aria-label={
              scored
                ? `The favourite won ${favouriteWon} of ${scored}${toPlay > 0 ? `; ${toPlay} to play` : ''}`
                : `${toPlay} matches to play`
            }
          >
            {squares.map((round) => (
              <span key={round.key} className="flex flex-wrap gap-[3px]">
                {round.marks.map((m) => (
                  <Mark key={m.key} kind={m.kind} title={m.title} />
                ))}
              </span>
            ))}
          </span>
          <span className="num text-right md:col-start-3" aria-hidden="true">
            <span className="font-display text-2xl font-bold leading-none">
              {scored ? pct(favouriteWon / scored) : 'TBA'}
            </span>
            <span className="block text-xs text-ink-3">
              {scored > 0 && `${favouriteWon} of ${scored}`}
              {toPlay > 0 && `${scored ? ' · ' : ''}${toPlay} to play`}
            </span>
          </span>
          <span
            className={`text-lg text-ink-4 md:col-start-4 ${open ? 'rotate-90' : ''}`}
            aria-hidden="true"
          >
            ›
          </span>
        </button>
      </h3>
      {open && (
        <div id={id} className="border-t border-rule-2 bg-paper px-3 pb-6 pt-5 sm:px-[18px]">
          <StageDetail event={event} stage={stage} />
          <button
            type="button"
            onClick={(e) => {
              const row = e.currentTarget.closest('[data-stage-row]')?.querySelector('button')
              if (!row) return
              onToggle(row)
              row.focus({ preventScroll: true })
              row.scrollIntoView({ block: 'nearest' })
            }}
            className="mt-5 min-h-11 rounded-sm border border-rule-2 px-4 text-sm text-ink-2 hover:text-ink"
          >
            Close {stage.stage.name}
          </button>
        </div>
      )}
    </div>
  )
}

function Legend() {
  const items: Array<[Square, string]> = [
    ['won', 'Favourite won'],
    ['close', 'Favourite lost a close one'],
    ['upset', 'Upset (winner had under 40%)'],
    ['open', 'To play'],
  ]
  return (
    <p className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-ink-3 sm:flex sm:flex-wrap">
      {items.map(([kind, text]) => (
        <span key={kind} className="inline-flex items-center gap-[7px]">
          <span className={`box-border size-3 shrink-0 rounded-sm ${SQUARE[kind]}`} />
          {text}
        </span>
      ))}
    </p>
  )
}

function Surprises({ event, surprises }: { event: EventData; surprises: Surprise[] }) {
  return (
    <Card title="Biggest surprises">
      <p className="mb-2 text-[13px] text-ink-3">The winners we gave the smallest chance.</p>
      {surprises.length === 0 && <p className="text-sm text-ink-3">TBA: none so far.</p>}
      <ul>
        {surprises.map((s) => (
          <li
            key={`${s.stageName}-${s.roundLabel}-${s.winner}`}
            className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-3 border-t border-rule py-2.5"
          >
            <span className="num font-display text-[22px] font-bold text-upset">
              {pct(s.pWinner)}
            </span>
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-[7px] text-sm">
                <TeamLogo teamId={s.winner} />
                <b className="font-semibold" title={teamName(event, s.winner)}>
                  {teamShortName(event, s.winner)}
                </b>
                <span className="text-ink-4">beat</span>
                <TeamLogo teamId={s.loser} />
                <span title={teamName(event, s.loser)}>{teamShortName(event, s.loser)}</span>
              </span>
              <span className="mt-0.5 block text-xs text-ink-4">
                {s.stageName === s.roundLabel ? s.stageName : `${s.stageName}, ${s.roundLabel}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
