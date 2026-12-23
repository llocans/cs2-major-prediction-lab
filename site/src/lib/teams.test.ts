import { describe, expect, it } from 'vitest'
import type { EventConfig, MatchResult } from '../../../data/schemas/index.ts'
import {
  bestAndWorst,
  mapStrengths,
  matchLabel,
  moveBaseline,
  rankByRating,
  ratingScale,
  ratingSeries,
  teamResults,
  teamRoad,
} from './teams.ts'

const config = {
  id: 'event',
  stages: [
    { id: 'stage-1', name: 'Stage 1', type: 'swiss', start: '2026-11-24' },
    {
      id: 'playoffs',
      name: 'Playoffs',
      type: 'single-elimination',
      start: '2026-12-10',
      bracket: [1, 2, 3, 4],
      thirdPlaceDecider: true,
    },
  ],
} as unknown as EventConfig

const match = (
  stageId: string,
  round: number,
  teamA: string,
  teamB: string,
  winner: string,
  maps: Array<[number, number]> = [[13, 5]],
): MatchResult =>
  ({
    id: `${stageId}-r${round}-${teamA}-${teamB}`,
    stageId,
    round,
    teamA,
    teamB,
    winner,
    format: maps.length === 1 ? 'bo1' : 'bo3',
    maps: maps.map(([scoreA, scoreB]) => ({ map: 'nuke', scoreA, scoreB })),
  }) as unknown as MatchResult

const results = [
  match('playoffs', 2, 'a', 'b', 'b', [
    [13, 5],
    [5, 13],
    [4, 13],
  ]),
  match('stage-1', 1, 'a', 'c', 'a'),
  match('playoffs', 3, 'a', 'd', 'a', [
    [13, 5],
    [13, 7],
  ]),
]

describe('ratings', () => {
  const history = [
    { asOf: '2026-11-20T00:00:00Z', added: [], ratings: { a: 1500, b: 1600 } },
    { asOf: '2026-11-25T00:00:00Z', added: ['m1'], ratings: { a: 1520, b: 1600 } },
    { asOf: '2026-11-26T00:00:00Z', added: ['other'], ratings: { a: 1520, b: 1590 } },
  ]

  it('ranks by rating, ties by id', () => {
    expect([...rankByRating({ b: 2, a: 2, c: 3 })]).toEqual([
      ['c', 1],
      ['a', 2],
      ['b', 3],
    ])
  })

  it('counts moves from before the event, else from the first ratings saved', () => {
    expect(moveBaseline(history, '2026-11-24')?.asOf).toBe('2026-11-20T00:00:00Z')
    expect(moveBaseline(history, '2026-11-01')?.asOf).toBe('2026-11-20T00:00:00Z')
    expect(moveBaseline([], '2026-11-24')).toBeUndefined()
  })

  it("follows a team's rating after its own results only", () => {
    expect(ratingSeries(history, history[0], 'a', new Set(['m1']))).toEqual([
      { rating: 1500 },
      { rating: 1520, matchId: 'm1' },
    ])
    expect(ratingSeries(history, undefined, 'a', new Set())).toEqual([])
  })
})

describe('results and road', () => {
  it('lists results in the order played', () => {
    const events = [{ config, results: { matches: results } as never }]
    expect(teamResults('a', events).map((r) => [r.opponent, r.won])).toEqual([
      ['c', true],
      ['b', false],
      ['d', true],
    ])
  })

  it('names the third-place match by who lost before it', () => {
    expect(matchLabel(config, results, 'playoffs', 3, 'a')).toBe('3rd place')
    expect(matchLabel(config, results, 'playoffs', 3, 'd')).toBe('Final')
    expect(matchLabel(config, results, 'playoffs', 2, 'a')).toBe('Semifinal')
    expect(matchLabel(config, results, 'stage-1', 2, 'a')).toBe('Stage 1 · R2')
  })

  it('gives each match the chance before it, the score and the matches to play', () => {
    const snapshots = [
      { stageId: 'stage-1', beforeRound: 1, matches: [{ teamA: 'c', teamB: 'a', pA: 0.25 }] },
    ] as never
    const road = teamRoad('a', config, results, snapshots, [
      { stageId: 'playoffs', round: 3, teamA: 'e', teamB: 'a', format: 'bo3', pA: 0.4 },
    ])
    expect(road.map((m) => [m.p, m.result?.won, m.result?.score])).toEqual([
      [0.75, true, '13-5'],
      [undefined, false, '1-2'],
      [undefined, true, '2-0'],
      [0.6, undefined, undefined],
    ])
  })
})

describe('maps', () => {
  const pool = [
    { id: 'nuke', name: 'Nuke' },
    { id: 'mirage', name: 'Mirage' },
    { id: 'cache', name: 'Cache' },
  ]

  it('sorts best first and leaves a map without data blank', () => {
    const maps = mapStrengths(
      pool,
      { nuke: { offset: -5, n: 3 }, mirage: { offset: 20, n: 1 }, cache: { offset: 0, n: 0 } },
      { nuke: { won: 2, played: 5 } },
    )
    expect(maps.map((m) => [m.map, m.offset, m.record])).toEqual([
      ['mirage', 20, undefined],
      ['nuke', -5, { won: 2, lost: 3 }],
      ['cache', undefined, undefined],
    ])
    expect(bestAndWorst(maps)).toMatchObject({ best: { map: 'mirage' }, worst: { map: 'nuke' } })
    expect(bestAndWorst(mapStrengths(pool, undefined, undefined))).toBeUndefined()
  })
})

describe('ratingScale', () => {
  it('is one scale for every team, rounded out to hundreds', () => {
    const history = [
      { asOf: '2026-11-29T00:00:00Z', added: [], ratings: { a: 1342, b: 1718 } },
      { asOf: '2026-11-30T00:00:00Z', added: [], ratings: { a: 1288, b: 1730 } },
    ]
    expect(ratingScale(history)).toEqual({ floor: 1200, ceiling: 1800 })
    expect(ratingScale([])).toEqual({ floor: 0, ceiling: 100 })
  })
})
