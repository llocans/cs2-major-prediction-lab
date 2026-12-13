import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import benchmarksJson from '../../../data/events/pgl-major-singapore-2026/benchmarks.json'
import configJson from '../../../data/events/pgl-major-singapore-2026/config.json'
import resultsJson from '../../../data/events/pgl-major-singapore-2026/results.json'
import teamsJson from '../../../data/events/pgl-major-singapore-2026/teams.json'
import {
  Benchmarks,
  EventConfig,
  EventResults,
  EventTeams,
  Snapshot,
} from '../../../data/schemas/index.ts'
import { eventAccuracy } from './accuracy.ts'
import { eventHighlights } from './event-highlights.ts'
import { parseAsOf, resultsAsOf, snapshotsAsOf } from './preview.ts'

const config = EventConfig.parse(configJson)
const results = EventResults.parse(resultsJson)
const participants = EventTeams.parse(teamsJson).participants
const benchmarks = Benchmarks.parse(benchmarksJson).entries
const load = (folder: string) => {
  const dir = new URL(`../../../data/events/pgl-major-singapore-2026/${folder}/`, import.meta.url)
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.json'))
    .map((f) => Snapshot.parse(JSON.parse(readFileSync(new URL(f, dir), 'utf8'))))
}
const all = load('snapshots')
const alongside = load('snapshots/alongside')
const snapshots = all.filter((s) => !alongside.some((a) => JSON.stringify(a) === JSON.stringify(s)))

const whole = eventAccuracy({
  config,
  participants,
  results: results.matches,
  snapshots,
  alongsideSnapshots: alongside,
  benchmarks,
})

describe('eventAccuracy', () => {
  it('counts the same favourites as the home page', () => {
    const highlights = eventHighlights({ config, results, snapshots, benchmarks })
    expect(whole.scored).toBe(highlights.scored)
    expect(whole.favouriteWon).toBe(highlights.favouriteWon)
    expect(whole.toPlay).toBe(0)
  })

  it('has one square per match of every stage', () => {
    for (const stage of whole.stages) {
      const squares = stage.rounds.reduce((n, r) => n + r.matches.length, 0) + stage.unpredicted
      expect(squares).toBe(results.matches.filter((m) => m.stageId === stage.stage.id).length)
    }
  })

  it('puts the favourite first, with maps won and the older versions on the same side', () => {
    const final = whole.stages.at(-1)?.rounds.at(-1)
    for (const match of final?.matches ?? []) {
      expect(match.p).toBeGreaterThanOrEqual(0.5)
      expect(match.older).toHaveLength(3)
      const [won, lost] = match.winner === match.favourite ? [0, 1] : [1, 0]
      expect(match.maps?.[won]).toBeGreaterThan(match.maps?.[lost] ?? 9)
    }
  })

  it('tells the final from the third-place match', () => {
    const final = whole.stages.at(-1)?.rounds.at(-1)
    expect(final?.matches.map((m) => [m.tag, [m.favourite, m.other].sort()])).toEqual(
      expect.arrayContaining([
        ['Final', ['furia', 'navi']],
        ['3rd place', expect.arrayContaining(['g2'])],
      ]),
    )
  })

  it('splits who we expected to advance into the top places, from lower and the rest', () => {
    const stage3 = whole.stages.find((s) => s.stage.id === 'stage-3')
    const expected = stage3?.expected
    expect(expected?.next).toBe('Playoffs')
    expect(expected?.top).toHaveLength(8)
    const made = [...(expected?.top ?? []), ...(expected?.fromLower ?? [])].filter(
      (t) => t.advanced,
    )
    expect(made).toHaveLength(8)
    expect(expected?.rest.every((t) => !t.advanced)).toBe(true)
  })

  it('lists the five smallest chances that won, smallest first', () => {
    expect(whole.surprises).toHaveLength(5)
    const chances = whole.surprises.map((s) => s.pWinner)
    expect(chances).toEqual([...chances].sort((a, b) => a - b))
  })

  it('shows the playoffs as empty squares before the quarterfinals are played', () => {
    const asOf = parseAsOf('pgl-major-singapore-2026/playoffs-r1')
    const live = eventAccuracy({
      config,
      participants,
      results: resultsAsOf(config, results.matches, asOf),
      snapshots: snapshotsAsOf(config, snapshots, asOf),
      alongsideSnapshots: snapshotsAsOf(config, alongside, asOf),
      benchmarks,
    })
    const playoffs = live.stages.at(-1)
    expect(playoffs).toMatchObject({ scored: 0, favouriteWon: 0, toPlay: 8, unpredicted: 4 })
    expect(playoffs?.rounds[0]?.matches.every((m) => m.kind === 'open')).toBe(true)
    expect(playoffs?.expected).toBeUndefined()
  })
})
