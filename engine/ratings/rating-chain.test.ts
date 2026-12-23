import { describe, expect, it } from 'vitest'
import type { ModelParams, Ratings } from '../../data/schemas/model.ts'
import { mergeRatingChain, ratingSetChain } from './rating-chain.ts'

const version = (name: string, set?: string, from?: string) =>
  ({
    version: name,
    ...(set ? { ratingSet: set } : {}),
    ...(from ? { ratingStart: { carryFrom: from } } : {}),
  }) as ModelParams
const ratings = (asOf: string, teams: Record<string, number>): Ratings => ({
  schemaVersion: 1,
  asOf,
  reason: 'test',
  teams: Object.fromEntries(
    Object.entries(teams).map(([id, rating]) => [id, { rating, rd: 50, maps: {}, sources: [] }]),
  ),
})

describe('ratingSetChain', () => {
  const major = version('0.4.0', '0.4')
  const next = version('0.5.0', '0.5', '0.4')
  it('is the version’s own set when it starts fresh', () => {
    expect(ratingSetChain(major, [major, next])).toEqual(['0.4'])
    expect(ratingSetChain(version('0.2.0'), [])).toEqual(['default'])
  })
  it('goes back through every set it carries on from', () => {
    const third = version('0.6.0', '0.6', '0.5')
    expect(ratingSetChain(third, [major, next, third])).toEqual(['0.4', '0.5', '0.6'])
  })
  it('refuses a missing set and a circle', () => {
    expect(() => ratingSetChain(next, [next])).toThrow(/No model version for rating set 0.4/)
    const circle = version('0.4.0', '0.4', '0.5')
    expect(() => ratingSetChain(next, [next, circle])).toThrow(/carries over from itself/)
  })
})

describe('mergeRatingChain', () => {
  it('takes the newest rating of each team and keeps teams only an earlier set rated', () => {
    const merged = mergeRatingChain([
      ratings('2026-12-13T00:00:00.000Z', { furia: 1812, navi: 1700 }),
      ratings('2027-01-10T00:00:00.000Z', { furia: 1820, b8: 1470 }),
    ])
    expect(merged.asOf).toBe('2027-01-10T00:00:00.000Z')
    expect(Object.entries(merged.teams).map(([id, t]) => [id, t.rating])).toEqual([
      ['furia', 1820],
      ['navi', 1700],
      ['b8', 1470],
    ])
  })
})
