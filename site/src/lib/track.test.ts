import { describe, expect, it } from 'vitest'
import type { Accuracy, AccuracyMatch } from './accuracy.ts'
import { bestVersion, compareErrors, marketSide, trackTotals, zoomScale } from './track.ts'

const match = (p: number, won: boolean): AccuracyMatch => ({
  kind: won ? 'won' : 'close',
  favourite: 'a',
  other: 'b',
  p,
  format: 'bo3',
  reason: '',
  older: [],
  winner: won ? 'a' : 'b',
})

const accuracy = (matches: AccuracyMatch[], brier: number, market?: Accuracy['market']) =>
  ({
    scored: matches.length,
    favouriteWon: matches.filter((m) => m.kind === 'won').length,
    brier,
    market,
    stages: [{ rounds: [{ matches }] }],
  }) as unknown as Accuracy

describe('trackTotals', () => {
  const totals = trackTotals([
    {
      accuracy: accuracy([match(0.55, true), match(0.85, true), match(0.55, false)], 0.2, {
        matches: 2,
        model: 0.2,
        market: 0.22,
      }),
    },
    { accuracy: accuracy([match(0.65, false)], 0.4, { matches: 1, model: 0.4, market: 0.3 }) },
    { accuracy: accuracy([match(0.9, true)], 0.01), backtest: true },
    { accuracy: accuracy([], 0) },
  ])

  it('weights each event by its matches and leaves backtests out', () => {
    expect(totals).toMatchObject({ events: 2, scored: 4, favouriteWon: 2 })
    expect(totals.brier).toBeCloseTo(0.25)
    expect(totals.market?.matches).toBe(3)
    expect(totals.market?.model).toBeCloseTo((0.4 + 0.4) / 3)
    expect(totals.market?.market).toBeCloseTo((0.44 + 0.3) / 3)
  })

  it('bins every event together by the favourite’s chance', () => {
    expect(totals.calibration.map((b) => b.count)).toEqual([2, 1, 1])
    expect(totals.calibration[0]?.observed).toBe(0.5)
  })

  it('has nothing to say without a scored match', () => {
    expect(trackTotals([])).toMatchObject({ scored: 0, brier: undefined, market: undefined })
  })
})

describe('bestVersion', () => {
  const v = (version: string, brier: number) => ({
    version,
    role: 'alongside' as const,
    matches: 3,
    hits: 1,
    brier,
    bo1Map: { right: 0, of: 0 },
  })

  it('names the lowest error and the gap to the next, as the numbers print', () => {
    expect(bestVersion([v('0.1.0', 0.2094), v('0.2.0', 0.2071)])).toBe('v0.2 best, by 0.002')
  })

  it('reads errors that print the same as level', () => {
    expect(bestVersion([v('0.3.0', 0.2521), v('0.2.0', 0.2518), v('0.1.0', 0.3)])).toBe(
      'v0.2 and v0.3 level',
    )
    expect(compareErrors(0.2521, 0.2518)).toBe(0)
    expect(compareErrors(0.25, 0.251)).toBe(-1)
  })

  it('says nothing about a single version', () => {
    expect(bestVersion([v('0.1.0', 0.2)])).toBeUndefined()
  })
})

describe('marketSide', () => {
  it('calls 0.005 or less level, as the Accuracy tab does', () => {
    expect(marketSide(0.247, 0.248)).toBe(0)
    expect(marketSide(0.205, 0.217)).toBe(-1)
    expect(marketSide(0.244, 0.237)).toBe(1)
  })
})

describe('zoomScale', () => {
  it('leaves room below the smallest error and above the largest, in whole hundredths', () => {
    expect(zoomScale([0.25, 0.224, 0.231])).toEqual({ low: 0.2, high: 0.26 })
    expect(zoomScale([0.25, 0.205])).toEqual({ low: 0.18, high: 0.26 })
    expect(zoomScale([0.005])).toEqual({ low: 0, high: 0.01 })
  })
})
