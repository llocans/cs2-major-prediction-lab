import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  Benchmarks,
  BookmakerOdds,
  EventConfig,
  EventResults,
  Snapshot,
} from '../../../data/schemas/index.ts'
import { eventHighlights } from './event-highlights.ts'

const dir = join(import.meta.dirname, '../../../data/events/pgl-major-singapore-2026')
const read = (file: string) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as unknown
const config = EventConfig.parse(read('config.json'))
const results = EventResults.parse(read('results.json'))
const benchmarks = Benchmarks.parse(read('benchmarks.json')).entries
const snapshots = readdirSync(join(dir, 'snapshots'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => Snapshot.parse(read(`snapshots/${f}`)))

describe('eventHighlights (PGL Singapore 2026)', () => {
  const highlights = eventHighlights({ config, results, snapshots, benchmarks })

  it('scores every stage like the Track record page', () => {
    expect(highlights.stages.map((s) => s.name)).toEqual([
      'Stage 1',
      'Stage 2',
      'Stage 3',
      'Playoffs',
    ])
    // Stage 1: favourite won 19 of 33 (Track record page, 2026-12-13).
    expect(highlights.stages[0]).toMatchObject({ scored: 33, favouriteWon: 19 })
    expect(highlights.scored).toBe(highlights.stages.reduce((n, s) => n + s.scored, 0))
  })

  it('counts the confident calls like the Track record calibration', () => {
    // Track record: 70-80% won 14 of 22, 80% and up 5 of 5.
    expect(highlights.confident).toMatchObject({ matches: 27, won: 19 })
    expect(highlights.confident.pSum / highlights.confident.matches).toBeCloseTo(0.762, 3)
  })

  it('adds up the value picks, newest first', () => {
    const odds = BookmakerOdds.parse(read('bookmaker-odds.json')).entries
    const { picks } = eventHighlights({ config, results, snapshots, benchmarks, odds })
    // Market odds page, per stage (2026-12-14): 8-8, 8-9, 12-9, 3-3; +3.1, +3.8, +4.3, +3.8 units.
    expect(picks.won).toBe(31)
    expect(picks.lost).toBe(29)
    expect(picks.units).toBeCloseTo(14.84, 2)
    expect(picks.latest).toHaveLength(6)
    expect(picks.latest.every((p) => p.stageId === 'playoffs')).toBe(true)
  })

  it('has no matches left to play once the final is logged', () => {
    expect(highlights.latest?.stageId).toBe('playoffs')
    expect(highlights.latest?.nextMatches).toEqual([])
  })

  it('lists the last round still to play before its results', () => {
    const before = eventHighlights({
      config,
      snapshots,
      results: {
        ...results,
        matches: results.matches.filter((m) => !(m.stageId === 'playoffs' && m.round === 3)),
      },
    })
    expect(before.latest?.nextMatches).toHaveLength(2)
    const odds = before.latest?.titleOdds ?? []
    expect(odds.length).toBeGreaterThan(0)
    expect(odds[0]?.p).toBeGreaterThanOrEqual(odds.at(-1)?.p ?? 0)
  })

  it('has no title odds while the snapshot covers only its own stage (Stage 2)', () => {
    const stage2 = eventHighlights({
      config,
      snapshots: snapshots.filter((s) => s.stageId === 'stage-1' || s.stageId === 'stage-2'),
      results: { ...results, matches: results.matches.filter((m) => m.stageId === 'stage-1') },
    })
    expect(stage2.latest?.stageId).toBe('stage-2')
    expect(stage2.latest?.titleOdds).toEqual([])
  })
})
