/**
 * What the variants page shows (`#/lab`; how to use it: `.claude/skills/ui-review/SKILL.md`,
 * "Variants"). One entry per open choice, two to four variants each, built from the site's real
 * components on frozen data. Remove an entry once the choice is made.
 */
import { type ReactNode, use } from 'react'
import { type CardMarks, StageDetail } from '../components/AccuracyStage.tsx'
import { SquareLegend } from '../components/SquareLegend.tsx'
import { TrackEventRow } from '../components/TrackEvent.tsx'
import { eventAccuracy } from '../lib/accuracy.ts'
import { eventSummaries, loadEvent } from '../lib/data.ts'

/** The widths the site is checked at. */
export type LabWidth = 1440 | 1024 | 375

export interface Variant {
  /** What it does, in a few words; the page letters them A, B, C, D. */
  name: string
  render: () => ReactNode
}

export interface Experiment {
  /** In the address: `#/lab/<id>`. */
  id: string
  title: string
  /** The question the variants answer. */
  question: string
  /** The width it opens at. */
  width: LabWidth
  variants: [Variant, Variant, Variant?, Variant?]
}

const EVENT = 'pgl-major-singapore-2026'
const singapore = loadEvent(EVENT).then((data) => ({
  data,
  accuracy: eventAccuracy({
    config: data.config,
    participants: data.teams.participants,
    results: data.results.matches,
    snapshots: data.snapshots,
    alongsideSnapshots: data.alongsideSnapshots,
    benchmarks: data.benchmarks,
  }),
}))

/** Stage 3, the first four matches of each round, on the page's panel. */
function Cards({ marks }: { marks: CardMarks }) {
  const { data, accuracy } = use(singapore)
  const stage = accuracy.stages.find((s) => s.stage.id === 'stage-3')
  if (!stage) return null
  const rounds = stage.rounds.map((r) => ({ ...r, matches: r.matches.slice(0, 4) }))
  return (
    <div className="rounded-md border border-rule bg-panel px-3 py-5 sm:px-[18px]">
      <StageDetail event={data} stage={{ ...stage, rounds }} marks={marks} />
    </div>
  )
}

function Track({ squares }: { squares: 'line' | 'wrap' | 'tall' }) {
  const { data, accuracy } = use(singapore)
  const summary = eventSummaries.find((e) => e.id === EVENT)
  if (!summary) return null
  return (
    <>
      <TrackEventRow
        event={{ summary, data, accuracy }}
        widest={33}
        open={false}
        onToggle={() => {}}
        squares={squares}
      />
      <SquareLegend />
    </>
  )
}

export const experiments: Experiment[] = [
  {
    id: 'accuracy-cards',
    title: 'Accuracy: match cards',
    question: 'How should a card show a right pick, a close loss and an upset?',
    width: 1440,
    variants: [
      { name: 'Today', render: () => <Cards marks="edge" /> },
      {
        name: '✓ ✗ as in the brackets, red outline on an upset',
        render: () => <Cards marks="chip-outline" />,
      },
      {
        name: '✓ ✗ as in the brackets, solid red on an upset',
        render: () => <Cards marks="chip-filled" />,
      },
      { name: 'The square from the row above', render: () => <Cards marks="square" /> },
    ],
  },
  {
    id: 'track-squares',
    title: 'Track record: squares on a phone',
    question: 'How should the squares fit a phone?',
    width: 375,
    variants: [
      { name: 'Today', render: () => <Track squares="line" /> },
      { name: 'Two lines, bigger squares', render: () => <Track squares="wrap" /> },
      { name: 'One line, tall bars', render: () => <Track squares="tall" /> },
    ],
  },
]
