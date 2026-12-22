import { type ReactNode, useEffect, useState } from 'react'
import configJson from '../../../data/events/pgl-major-singapore-2026/config.json'
import resultsJson from '../../../data/events/pgl-major-singapore-2026/results.json'
import teamsJson from '../../../data/events/pgl-major-singapore-2026/teams.json'
import { EventConfig, EventResults, EventTeams, Snapshot } from '../../../data/schemas/index.ts'
import { SectionHeader } from '../components/Page.tsx'
import { PlayoffOddsTable } from '../components/PlayoffOddsTable.tsx'
import { type EventData, eventSummaries, loadEvent, teamShortName } from '../lib/data.ts'
import { OpenEvent } from '../lib/event-context.ts'
import { eventHighlights } from '../lib/event-highlights.ts'
import { type EventSummary, fullSummary } from '../lib/event-summary.ts'
import { playoffStart } from '../lib/playoff-start.ts'
import { PlayoffsPage } from '../pages/PlayoffsPage.tsx'

/**
 * PGL Singapore with every result in, whatever date the preview states are cut at: the
 * event as the site loads it, its results and snapshots read again whole.
 */
const config = EventConfig.parse(configJson)
const results = EventResults.parse(resultsJson)
const snapshots = Object.values(
  import.meta.glob('../../../data/events/pgl-major-singapore-2026/snapshots/*.json', {
    eager: true,
    import: 'default',
  }),
).map((raw) => Snapshot.parse(raw))
const stage = config.stages.find((s) => s.type === 'single-elimination')
const noQuery = new URLSearchParams()

/** Home between two events, with our real numbers up to the Major's last match. */
export const betweenEvents: {
  live: EventSummary[]
  upcoming: EventSummary[]
  finished: EventSummary[]
} = {
  live: [],
  upcoming: eventSummaries.flatMap((e) =>
    e.id === 'blast-bounty-winter-2027' ? [{ ...e, status: 'upcoming' as const }] : [],
  ),
  finished: [fullSummary({ config, results, teams: EventTeams.parse(teamsJson) }, '2026-12-22')],
}
export const majorNumbers = eventHighlights({ config, results, snapshots })

function Finished({ children }: { children: (event: EventData) => ReactNode }) {
  const [event, setEvent] = useState<EventData>()
  useEffect(() => {
    void loadEvent(config.id).then((e) =>
      setEvent({
        ...e,
        results,
        snapshots: snapshots,
      }),
    )
  }, [])
  return event ? <OpenEvent.Provider value={event}>{children(event)}</OpenEvent.Provider> : null
}

/** The real Playoffs page, showing only its bracket or only its table. */
const Playoffs = ({ className, pickKey }: { className: string; pickKey?: ReactNode }) => (
  <div className={className}>
    <Finished>
      {(event) =>
        stage && <PlayoffsPage event={event} stage={stage} query={noQuery} pickKey={pickKey} />
      }
    </Finished>
  </div>
)

export const Bracket = ({ plain, pickKey }: { plain?: boolean; pickKey?: ReactNode }) => (
  <Playoffs
    className={`[&_section.max-w-4xl]:hidden ${plain ? '[&_.line-through]:no-underline' : ''}`}
    pickKey={pickKey}
  />
)

export const Probabilities = () => (
  <Playoffs className="[&_[aria-label='Playoff_bracket']]:hidden" />
)

export const BracketKey = () => (
  <>
    <b className="font-semibold text-ink-2">74%</b> AI's chance for its favourite, before the match:{' '}
    <span className="text-win">✓</span> that team won, <span className="text-loss">✗</span> it lost
  </>
)

/** The frozen chances from before the first playoff match, and how far each team went. */
export const BeforePlayoffs = () => (
  <Finished>
    {(event) => {
      const start = playoffStart(event.snapshots, stage?.id ?? '')
      const played = results.matches.filter((m) => m.stageId === stage?.id)
      const wins = (id: string) => played.filter((m) => m.winner === id).length
      const matches = (id: string) => played.filter((m) => [m.teamA, m.teamB].includes(id)).length
      const last = Math.max(...played.map((m) => m.round))
      const final = played.find((m) => m.round === last && wins(m.winner) === 3)
      const lostFinal = final && (final.winner === final.teamA ? final.teamB : final.teamA)
      // Eight teams: three wins take the title; the third-place match gives a semifinalist a third.
      const went = (id: string) =>
        wins(id) === 3
          ? 'Champion'
          : matches(id) === 1
            ? 'Quarterfinal'
            : lostFinal === id
              ? 'Final'
              : 'Semifinal'
      const rows = [...(start?.values() ?? [])].sort((a, b) => b.pTitle - a.pTitle)
      return (
        <section className="max-w-4xl">
          <SectionHeader
            title="AI's chances before the playoffs"
            aside="Saved before the first match, next to how far each team went"
          />
          <PlayoffOddsTable
            tagOnPhones
            tagLabel="Finished"
            columns={[
              { label: 'Semis', title: 'Reaches the semifinals' },
              { label: 'Final', title: 'Reaches the final' },
              { label: 'Title', title: 'Wins the Major', strong: true },
            ]}
            rows={rows.map((t) => ({
              teamId: t.teamId,
              tag: went(t.teamId),
              values: [t.pSemifinal, t.pFinal, t.pTitle],
            }))}
            name={(id) => teamShortName(event, id)}
          />
        </section>
      )
    }}
  </Finished>
)
