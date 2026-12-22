import { describe, expect, it } from 'vitest'
import { EventConfig, type MatchResult, type PlayoffStage } from '../../data/schemas/index.ts'
import { readJson, repoPath } from './files.ts'
import { placeInBracket } from './log-results.ts'

// The real PGL Singapore playoff stage: 1v8, 4v5, 2v7, 3v6; Bo3, Bo5 final, Bo3 third place.
const stage = readJson(
  repoPath('data/events/pgl-major-singapore-2026/config.json'),
  EventConfig,
).stages.find((s): s is PlayoffStage => s.id === 'playoffs')
if (!stage) throw new Error('no playoffs stage')
const seeds = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8']
const source = { name: 'made-up page', retrievedAt: '2026-12-10' }

/** A result as a page gives it: its own round number and format, which config replaces. */
function result(winner: string, loser: string, won = 2, lost = 0): MatchResult {
  const maps = [
    ...Array.from({ length: won }, () => ({ map: 'mirage', scoreA: 13, scoreB: 5 })),
    ...Array.from({ length: lost }, () => ({ map: 'nuke', scoreA: 5, scoreB: 13 })),
  ]
  return {
    id: `page-${winner}-${loser}`,
    stageId: 'playoffs',
    round: 9,
    teamA: winner,
    teamB: loser,
    format: 'bo1',
    maps,
    winner,
    source,
  }
}
const quarterFinals = [
  result('s1', 's8'),
  result('s4', 's5'),
  result('s2', 's7'),
  result('s3', 's6'),
]

describe('placeInBracket', () => {
  it("gives each result its slot's round, format and id, in bracket order", () => {
    const { logged, held } = placeInBracket(seeds, stage, [], [...quarterFinals].reverse(), '')
    expect(held).toEqual([])
    expect(logged.map((m) => `${m.id} r${m.round} ${m.format}`)).toEqual([
      'playoffs-r1-s1-s8 r1 bo3',
      'playoffs-r1-s4-s5 r1 bo3',
      'playoffs-r1-s2-s7 r1 bo3',
      'playoffs-r1-s3-s6 r1 bo3',
    ])
  })

  it("starts the ids with the event's prefix", () => {
    const [first] = placeInBracket(seeds, stage, [], quarterFinals, 'next-event/').logged
    expect(first?.id).toBe('next-event/playoffs-r1-s1-s8')
  })

  it('holds a final shown as finished at 2-0 (a Bo5 needs 3 maps)', () => {
    const existing = placeInBracket(seeds, stage, [], quarterFinals, '').logged
    const semis = placeInBracket(
      seeds,
      stage,
      existing,
      [result('s1', 's4'), result('s2', 's3')],
      '',
    )
    expect(semis.logged.map((m) => m.round)).toEqual([2, 2])
    const final = placeInBracket(
      seeds,
      stage,
      [...existing, ...semis.logged],
      [result('s1', 's2'), result('s4', 's3')],
      '',
    )
    expect(final.held).toEqual(['s1 v s2: 2 maps do not decide a bo5'])
    // The third-place match (Bo3) is logged; the final waits for its third map.
    expect(final.logged.map((m) => m.id)).toEqual(['playoffs-r3-s3-s4-third'])
  })

  it('holds an undecided series and every match of a later round', () => {
    const { logged, held } = placeInBracket(
      seeds,
      stage,
      [],
      [
        result('s1', 's8', 1, 0),
        result('s4', 's5'),
        result('s2', 's7'),
        result('s3', 's6'),
        result('s2', 's3'),
        result('s1', 's4'),
      ],
      '',
    )
    expect(held).toEqual([
      's1 v s8: 1 maps do not decide a bo3',
      's2 v s3: waits for an earlier match',
      's1 v s4: waits for an earlier match',
    ])
    expect(logged.map((m) => m.id)).toEqual([
      'playoffs-r1-s4-s5',
      'playoffs-r1-s2-s7',
      'playoffs-r1-s3-s6',
    ])
  })

  it('rejects a pair no slot can hold, naming the expected first-round pairs', () => {
    expect(() => placeInBracket(seeds, stage, [], [result('s1', 's2')], '')).toThrow(
      /Expected first-round pairs from our seeding: s1 v s8, s4 v s5, s2 v s7, s3 v s6/,
    )
  })
})
