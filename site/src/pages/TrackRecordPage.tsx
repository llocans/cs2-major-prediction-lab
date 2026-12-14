import { useEffect, useState } from 'react'
import { marketVerdict } from '../components/AccuracyStage.tsx'
import { CalibrationDots } from '../components/CalibrationDots.tsx'
import { Page, SectionHeader } from '../components/Page.tsx'
import { SquareLegend } from '../components/SquareLegend.tsx'
import { TrackEventRow } from '../components/TrackEvent.tsx'
import { VersionBars } from '../components/VersionBars.tsx'
import { type Accuracy, eventAccuracy } from '../lib/accuracy.ts'
import { type EventData, type EventSummary, eventSummaries, loadEvent } from '../lib/data.ts'
import { pct } from '../lib/format.ts'
import { type TrackTotals, trackTotals } from '../lib/track.ts'
import { useOpenRow } from '../lib/use-open-row.ts'
import { PlaceholderPage } from './PlaceholderPage.tsx'

/** Events with a record to show: simulated ones that have started, and backtests. */
const listed = eventSummaries.filter(
  (e) => e.kind === 'full' && (e.backtest || e.status !== 'upcoming'),
)

export interface TrackedEvent {
  summary: EventSummary
  data: EventData
  accuracy: Accuracy
  backtest?: boolean
}

const track = async (summary: EventSummary): Promise<TrackedEvent> => {
  const data = await loadEvent(summary.id)
  const accuracy = eventAccuracy({
    config: data.config,
    participants: data.teams.participants,
    results: data.results.matches,
    snapshots: data.snapshots,
    alongsideSnapshots: data.alongsideSnapshots,
    benchmarks: data.benchmarks,
  })
  return { summary, data, accuracy, backtest: summary.backtest }
}

/**
 * The model's record at every event (canvas `TrackRecordB`): predictions saved before each round
 * against what happened, with the same scoring as each event's Accuracy tab. A click on an event
 * opens its stages below it (`?event=<id>`).
 */
export function TrackRecordPage({ query }: { query: URLSearchParams }) {
  const [state, setState] = useState<{ events?: TrackedEvent[]; error?: string }>({})
  useEffect(() => {
    let live = true
    Promise.all(listed.map(track)).then(
      (events) => live && setState({ events }),
      (error: unknown) => live && setState({ error: String(error) }),
    )
    return () => {
      live = false
    }
  }, [])
  if (state.error) {
    return <PlaceholderPage title="Could not load the record" description={state.error} />
  }
  if (!state.events) return null
  return <Record events={state.events} query={query} />
}

function Record({ events, query }: { events: TrackedEvent[]; query: URLSearchParams }) {
  const [open, toggle] = useOpenRow(query, 'event')
  const totals = trackTotals(events)
  // One scale for every row of squares: the largest stage of any event fills its line.
  const widest = Math.max(
    1,
    ...events.flatMap((e) => e.accuracy.stages.map((s) => s.scored + s.toPlay)),
  )
  return (
    <Page className="pb-4">
      <Headline totals={totals} />

      <section>
        <SectionHeader title="By event" aside="Open an event for its stages." />
        <div className="flex flex-col gap-2.5">
          {events.map((event) => (
            <TrackEventRow
              key={event.summary.id}
              event={event}
              widest={widest}
              open={open === event.summary.id}
              onToggle={(row) => toggle(event.summary.id, row)}
            />
          ))}
        </div>
        <SquareLegend />
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card title="Do new model versions help?" aside="every version on the same matches">
          <VersionBars events={events} />
        </Card>
        <Card title="Were the percentages honest?" aside="all events">
          <p className="mb-3 text-[13px] text-ink-3">
            When we made a team favourite, how often did it win? The closer the two dots, the more
            honest. Small groups say little.
          </p>
          {totals.calibration.length > 0 ? (
            <CalibrationDots bins={totals.calibration} />
          ) : (
            <p className="text-sm text-ink-3">TBA: no match scored yet.</p>
          )}
        </Card>
      </div>
    </Page>
  )
}

function Card(props: { title: string; aside: string; children: React.ReactNode }) {
  const { title, aside, children } = props
  return (
    <section className="rounded-md border border-rule bg-paper-2 px-5 py-[18px]">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="brand-tick font-display text-[19px] font-bold uppercase tracking-[0.02em]">
          {title}
        </h2>
        <span className="text-xs text-ink-4">{aside}</span>
      </div>
      {children}
    </section>
  )
}

function Headline({ totals }: { totals: TrackTotals }) {
  const { events, scored, favouriteWon, brier, market } = totals
  return (
    <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4">
      <Figure
        wide
        label="Favourite won"
        value={
          scored ? (
            <>
              {favouriteWon}
              <span className="text-ink-4"> / {scored}</span>
            </>
          ) : (
            'TBA'
          )
        }
        note={
          scored
            ? `${pct(favouriteWon / scored)} over ${events} ${events === 1 ? 'event' : 'events'}. Guessing gets about 50%.`
            : 'No match with a saved prediction has been played yet.'
        }
      />
      <Figure
        label="Average error (Brier)"
        value={
          brier === undefined ? 'TBA' : <span className="text-accent">{brier.toFixed(3)}</span>
        }
        note="0 is perfect; always saying 50% scores 0.250. Lower is better."
      />
      <Figure
        label="Vs the bookmakers"
        value={
          market ? (
            <>
              <span className="text-accent">{market.model.toFixed(3)}</span>{' '}
              <span className="whitespace-nowrap text-lg text-ink-3 md:text-[28px]">
                vs {market.market.toFixed(3)}
              </span>
            </>
          ) : (
            'TBA'
          )
        }
        note={
          market
            ? `Model vs market error on the ${market.matches} matches with odds. ${marketVerdict(market.model, market.market)}.`
            : 'No bookmaker odds logged yet.'
        }
      />
    </div>
  )
}

function Figure(props: {
  label: string
  value: React.ReactNode
  note: string
  /** The whole row on a phone. */
  wide?: boolean
}) {
  const { label, value, note, wide } = props
  return (
    <div
      className={`rounded-md border border-rule bg-paper-2 px-3 py-3 md:px-5 md:py-[18px] ${wide ? 'max-md:col-span-2' : ''}`}
    >
      <p className="text-xs uppercase tracking-[0.06em] text-ink-4">{label}</p>
      <p className="num mt-1.5 font-display text-[34px] font-bold leading-none md:mt-2.5 md:text-[56px]">
        {value}
      </p>
      <p className="num mt-1.5 text-xs text-ink-3 md:mt-2 md:text-[13px]">{note}</p>
    </div>
  )
}
