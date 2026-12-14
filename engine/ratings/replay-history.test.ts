import { describe, expect, it } from 'vitest'
import params from '../../data/model/params.json' with { type: 'json' }
import { ModelParams, type Ratings } from '../../data/schemas/model.ts'
import type { MatchResult } from '../../data/schemas/results.ts'
import { catchUpRatings } from './catch-up.ts'
import { checkChain, compareRatings, earlierPoints } from './replay-history.ts'

const p = ModelParams.parse(params)
const team = (rating: number) => ({
  rating,
  rd: 60,
  maps: { mirage: { offset: 5, rd: 50, n: 10 } },
  sources: [{ name: 'test', retrievedAt: '2026-11-20' }],
})
const prior: Ratings = {
  schemaVersion: 1,
  asOf: '2026-11-29T12:00:00.000Z',
  reason: 'prior',
  teams: { a: team(1600), b: team(1500), c: team(1450) },
  applied: [],
}
const result = (id: string, teamA: string, teamB: string, winner: string): MatchResult => ({
  id,
  stageId: 'stage-1',
  round: 1,
  teamA,
  teamB,
  format: 'bo1',
  maps: [{ map: 'mirage', scoreA: winner === teamA ? 13 : 7, scoreB: winner === teamA ? 7 : 13 }],
  winner,
  source: { name: 'test', retrievedAt: '2026-11-24' },
})
const results = [
  result('m1', 'a', 'b', 'b'),
  result('m2', 'b', 'c', 'b'),
  result('m3', 'a', 'c', 'a'),
  result('m4', 'b', 'a', 'a'),
]
const marker = { source: 'results.json', model: p.version, madeAt: '2026-12-14' }
// The set started mid-event: its first saved point applied m1-m3 at once, then m4 live.
const firstSaved = catchUpRatings(prior, results.slice(0, 3), p, [], '2026-11-29T12:00:00.000Z')
const secondSaved = catchUpRatings(firstSaved, results, p, [], '2026-11-30T08:00:00.000Z')
const loggedAt = new Map([
  ['m1', '2026-11-24T05:00:00.000Z'],
  ['m2', '2026-11-24T05:00:00.000Z'],
  ['m3', '2026-11-25T07:00:00.000Z'],
])

describe('checkChain', () => {
  it('replays every saved point exactly from the prior', () => {
    const checks = checkChain(prior, [firstSaved, secondSaved], results, p, [])
    expect(checks.map((c) => c.maxDiff)).toEqual([0, 0])
  })

  it('reports where a saved point differs', () => {
    const edited = structuredClone(secondSaved)
    const b = edited.teams.b
    if (b) b.rating += 0.3
    const [, check] = checkChain(prior, [firstSaved, edited], results, p, [])
    expect(check?.maxDiff).toBeCloseTo(0.3)
    expect(check?.where).toBe('b rating')
  })

  it('flags a point that lists an unknown result', () => {
    const odd = { ...firstSaved, applied: ['m1', 'mx'] }
    expect(checkChain(prior, [odd], results, p, [])[0]?.where).toBe('unknown result mx')
  })
})

describe('compareRatings', () => {
  it('flags a team or map on one side only', () => {
    const fewer = { ...prior, teams: { a: team(1600), b: team(1500) } }
    expect(compareRatings(prior, fewer).maxDiff).toBe(Number.POSITIVE_INFINITY)
  })
})

describe('earlierPoints', () => {
  const points = earlierPoints(
    prior,
    '2026-11-21T16:00:00.000Z',
    ['m1', 'm2', 'm3'],
    results,
    loggedAt,
    p,
    [],
    marker,
  )

  it('starts with the prior and gives one point per poll, results of one poll together', () => {
    expect(points.map((point) => point.asOf)).toEqual([
      '2026-11-21T16:00:00.000Z',
      '2026-11-24T05:00:00.000Z',
      '2026-11-25T07:00:00.000Z',
    ])
    expect(points.map((point) => point.applied)).toEqual([[], ['m1', 'm2'], ['m1', 'm2', 'm3']])
    expect(points[0]?.teams).toEqual(prior.teams)
    expect(points.map((point) => point.reason)).toEqual([
      'prior (replay)',
      'log-result 2 results (replay)',
      'log-result m3 (replay)',
    ])
  })

  it('marks every point as a replay', () => {
    expect(points.every((point) => point.replay === marker)).toBe(true)
  })

  it('ends exactly at the first saved point', () => {
    expect(points.at(-1)?.teams).toEqual(firstSaved.teams)
  })

  it('refuses a result without a log time, or times that go backwards', () => {
    const run = (times: Map<string, string>) =>
      earlierPoints(prior, '2026-11-21T16:00:00.000Z', ['m1', 'm3'], results, times, p, [], marker)
    expect(() => run(new Map([['m1', '2026-11-24T05:00:00.000Z']]))).toThrow(
      'No log time for result m3',
    )
    expect(() =>
      run(
        new Map([
          ['m1', '2026-11-24T05:00:00.000Z'],
          ['m3', '2026-11-23T05:00:00.000Z'],
        ]),
      ),
    ).toThrow('is not after')
  })
})
