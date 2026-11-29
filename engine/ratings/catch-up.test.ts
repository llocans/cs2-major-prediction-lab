import { describe, expect, it } from 'vitest'
import params from '../../data/model/params.json' with { type: 'json' }
import { ModelParams, type Ratings } from '../../data/schemas/model.ts'
import type { MatchResult } from '../../data/schemas/results.ts'
import { catchUpRatings } from './catch-up.ts'
import { updateRatings } from './update.ts'

const p = ModelParams.parse(params)
const team = (rating: number) => ({
  rating,
  rd: 60,
  maps: {},
  sources: [{ name: 'test', retrievedAt: '2026-11-20' }],
})
const prior: Ratings = {
  schemaVersion: 1,
  asOf: '2026-11-20T00:00:00.000Z',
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
  playedAt: '2026-11-24T10:00:00.000Z',
  source: { name: 'test', retrievedAt: '2026-11-24' },
})
const results = [result('m1', 'a', 'b', 'b'), result('m2', 'b', 'c', 'b')]
const asOf = '2026-11-25T00:00:00.000Z'

describe('catchUpRatings', () => {
  it('applies every result in order, like the live update, and lists them', () => {
    const caughtUp = catchUpRatings(prior, results, p, [], asOf)
    let live = updateRatings(prior, results[0] as MatchResult, p, asOf, 'x')
    live = updateRatings(live, results[1] as MatchResult, p, asOf, 'x')
    expect(caughtUp.teams).toEqual(live.teams)
    expect(caughtUp.applied).toEqual(['m1', 'm2'])
  })

  it('skips results it already applied, so a second run changes nothing', () => {
    const once = catchUpRatings(prior, results, p, [], asOf)
    expect(catchUpRatings(once, results, p, [], asOf)).toBe(once)
  })

  it('catches up on a result it missed', () => {
    const first = catchUpRatings(prior, results.slice(0, 1), p, [], asOf)
    const healed = catchUpRatings(first, results, p, [], asOf)
    expect(healed.teams).toEqual(catchUpRatings(prior, results, p, [], asOf).teams)
    expect(healed.applied).toEqual(['m1', 'm2'])
  })

  it('leaves its input untouched', () => {
    const copy = structuredClone(prior)
    catchUpRatings(prior, results, p, [], asOf)
    expect(prior).toEqual(copy)
  })
})
