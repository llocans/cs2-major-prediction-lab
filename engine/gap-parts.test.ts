import { describe, expect, it } from 'vitest'
import type { VetoProcedure } from '../data/schemas/event-config.ts'
import type { ModelParams, Modifier, Ratings } from '../data/schemas/model.ts'
import { type GapChances, gapChances, pickReason } from './gap-parts.ts'
import { buildMatchModel } from './match-model.ts'
import { seriesWinChance } from './series.ts'

const params: ModelParams = {
  schemaVersion: 1,
  version: 'test',
  scale: 400,
  prior: {
    base: 1500,
    vrsCenter: 1500,
    perVrsPoint: 0.6,
    rd: 60,
    coldStartRd: 110,
    coldStartSeries: 8,
  },
  maps: { shrinkMaps: 12, maxOffset: 120, newMapRd: 120, unplayedPenalty: 40, unplayedMinMaps: 15 },
  update: { k: 24, formatWeight: { bo1: 0.75, bo3: 1, bo5: 1 }, roundDiffWeight: 0.5, minRd: 45 },
  veto: { temperature: 25 },
  sim: { runs: 1000, seed: 1 },
  modifiers: { maxAbs: 40 },
  retuneCapPerStage: 0.1,
}
const pool = ['ancient', 'anubis', 'cache', 'dust2', 'inferno', 'mirage', 'nuke']
const source = { name: 'test', retrievedAt: '2026-12-01' }
const bo3: VetoProcedure = {
  steps: [
    { team: 'A', action: 'ban', count: 1 },
    { team: 'B', action: 'ban', count: 1 },
    { team: 'A', action: 'pick', count: 1 },
    { team: 'B', action: 'pick', count: 1 },
    { team: 'B', action: 'ban', count: 1 },
    { team: 'A', action: 'ban', count: 1 },
  ],
  source,
}
const veto = { bo3 }

function ratings(values: Record<string, { rating: number; offsets?: number[] }>): Ratings {
  return {
    schemaVersion: 1,
    asOf: '2026-12-01T00:00:00Z',
    reason: 'test',
    teams: Object.fromEntries(
      Object.entries(values).map(([id, { rating, offsets = [] }]) => [
        id,
        {
          rating,
          rd: 60,
          maps: Object.fromEntries(
            pool.map((map, i) => [map, { offset: offsets[i] ?? 0, rd: 60, n: 10 }]),
          ),
          sources: [source],
        },
      ]),
    ),
  }
}

const modifier: Modifier = {
  id: 'm1',
  teamId: 'b',
  delta: -20,
  reason: 'stand-in for the event',
  source,
  createdAt: '2026-11-30',
  expires: '2026-12-10',
}

const now = ratings({
  a: { rating: 1600, offsets: [60, -40, 20, 0, 0, 0, 0] },
  b: { rating: 1540, offsets: [-60, 40, 0, 0, 0, 0, 0] },
})
const inputs = {
  ratings: now,
  preEvent: { a: { rating: 1580 }, b: { rating: 1560 } },
  modifiers: [modifier],
  params,
  mapPool: pool,
  veto,
  today: '2026-12-01',
}

describe('gapChances', () => {
  const chances = gapChances('a', 'b', 'bo3', inputs)

  it('ends at the full model', () => {
    const full = buildMatchModel(now, [modifier], params, pool, '2026-12-01')
    expect(chances.news).toBeCloseTo(seriesWinChance('a', 'b', 'bo3', full, veto), 12)
  })

  it('adds one part per layer', () => {
    // Pre-event gap 20, after results 60: the results layer moves toward a.
    expect(chances.rating).toBeGreaterThan(0.5)
    expect(chances.results).toBeGreaterThan(chances.rating)
    // b loses 20 points to the modifier: the news layer moves toward a again.
    expect(chances.news).toBeGreaterThan(chances.maps)
  })

  it('leaves a layer unchanged when its part is absent', () => {
    const plain = gapChances('a', 'b', 'bo3', {
      ...inputs,
      ratings: ratings({ a: { rating: 1580 }, b: { rating: 1560 } }),
      modifiers: [],
    })
    expect(plain.results).toBeCloseTo(plain.rating, 12)
    expect(plain.maps).toBeCloseTo(plain.results, 12)
    expect(plain.news).toBeCloseTo(plain.maps, 12)
  })

  it('ignores modifiers that were not active that day', () => {
    const later = gapChances('a', 'b', 'bo3', { ...inputs, today: '2026-12-11' })
    expect(later.news).toBeCloseTo(later.maps, 12)
  })

  it('needs a pre-event rating for both teams', () => {
    expect(() =>
      gapChances('a', 'b', 'bo3', { ...inputs, preEvent: { a: { rating: 1500 } } }),
    ).toThrow(/pre-event rating for team "b"/)
  })
})

describe('pickReason', () => {
  const chances: GapChances = { rating: 0.6, results: 0.66, maps: 0.64, news: 0.7 }

  it('names the layer from which the pick clears the edge for good', () => {
    // Market 0.55: the rating alone clears 5 pp and every later layer stays clear.
    expect(pickReason(chances, true, 0.55, 0.05)).toBe('rating')
    // Market 0.58: the rating does not clear (2 pp), results does and the rest stay clear.
    expect(pickReason(chances, true, 0.58, 0.05)).toBe('results')
    // Market 0.6: results clears (6 pp), maps does not (4 pp), news does: news made the pick.
    expect(pickReason(chances, true, 0.6, 0.05)).toBe('news')
  })

  it('works for the second team', () => {
    // teamB's chances are 0.4, 0.34, 0.36, 0.3. Against a market of 0.3 the full model has no
    // edge at all: no pick, so no reason.
    expect(pickReason(chances, false, 0.3, 0.05)).toBeUndefined()
    expect(pickReason(chances, false, 0.2, 0.05)).toBe('rating')
  })

  it('counts an edge that prints as 5.0 pp', () => {
    expect(
      pickReason({ rating: 0.55, results: 0.55, maps: 0.55, news: 0.55 }, true, 0.5, 0.05),
    ).toBe('rating')
  })
})
