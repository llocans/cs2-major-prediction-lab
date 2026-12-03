import { describe, expect, it } from 'vitest'
import type { VetoProcedure } from '../data/schemas/event-config.ts'
import type { ModelParams, Modifier, Ratings } from '../data/schemas/model.ts'
import {
  type GapChances,
  type GapTerm,
  gapChances,
  gapTerms,
  pickReason,
  reasonTags,
} from './gap-parts.ts'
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

describe('gapTerms', () => {
  const chances: GapChances = { rating: 0.6, results: 0.66, maps: 0.64, news: 0.7 }

  it('splits the gap into parts that add up to model minus market', () => {
    const terms = gapTerms(chances, true, 0.55)
    expect(terms.map((t) => t.part)).toEqual(['rating', 'results', 'maps', 'news'])
    const values = terms.map((t) => t.value)
    for (const [got, want] of values.map((v, i) => [v, [0.05, 0.06, -0.02, 0.06][i]])) {
      expect(got).toBeCloseTo(want ?? Number.NaN, 12)
    }
    expect(values.reduce((a, b) => a + b, 0)).toBeCloseTo(0.7 - 0.55, 12)
  })

  it('works for the second team', () => {
    // teamB's chances are 0.4, 0.34, 0.36, 0.3 against a market of 0.2.
    const values = gapTerms(chances, false, 0.2).map((t) => t.value)
    for (const [got, want] of values.map((v, i) => [v, [0.2, -0.06, 0.02, -0.06][i]])) {
      expect(got).toBeCloseTo(want ?? Number.NaN, 12)
    }
  })
})

describe('reasonTags', () => {
  const term = (part: GapTerm['part'], value: number): GapTerm => ({ part, value })

  it('keeps parts of 3+ points, strongest first, and parts that take 3+ away', () => {
    const tags = reasonTags([
      term('rating', 0.05),
      term('results', -0.1),
      term('maps', 0.02),
      term('news', 0.12),
    ])
    expect(tags.pros.map((t) => t.part)).toEqual(['news', 'rating'])
    expect(tags.cons.map((t) => t.part)).toEqual(['results'])
  })

  it('counts a part that prints as 3 points', () => {
    // 0.58 − 0.55 and 0.35 − 0.38 fall a hair short of ±0.03 in floating point.
    const tags = reasonTags([
      term('rating', 0.58 - 0.55),
      term('results', 0.01),
      term('maps', 0.35 - 0.38),
      term('news', -0.029),
    ])
    expect(tags.pros.map((t) => t.part)).toEqual(['rating'])
    expect(tags.cons.map((t) => t.part)).toEqual(['maps'])
  })

  it('still shows the strongest part when every part is small', () => {
    const tags = reasonTags([
      term('rating', 0.02),
      term('results', 0.025),
      term('maps', -0.029),
      term('news', 0.01),
    ])
    expect(tags).toEqual({ pros: [term('results', 0.025)], cons: [] })
  })

  it('shows nothing toward a side no part favours', () => {
    expect(reasonTags([term('rating', -0.01), term('news', -0.04)])).toEqual({
      pros: [],
      cons: [term('news', -0.04)],
    })
  })
})

describe('pickReason', () => {
  const chances: GapChances = { rating: 0.6, results: 0.66, maps: 0.64, news: 0.7 }

  it('names the part that adds the most to the gap', () => {
    // Market 0.5: the rating adds 10 points, results 6, maps −2, news 6.
    expect(pickReason(chances, true, 0.5)).toBe('rating')
    // Market 0.58, news at 0.69: the rating adds 2, results 6, maps −2, news 5.
    expect(pickReason({ ...chances, news: 0.69 }, true, 0.58)).toBe('results')
    // Market 0.62: the rating takes 2 away, news adds the most among the rest.
    expect(pickReason({ ...chances, news: 0.74 }, true, 0.62)).toBe('news')
  })

  it('works for the second team', () => {
    expect(pickReason(chances, false, 0.2)).toBe('rating')
  })

  it('has no reason when no part adds anything', () => {
    expect(
      pickReason({ rating: 0.5, results: 0.48, maps: 0.48, news: 0.48 }, true, 0.5),
    ).toBeUndefined()
  })
})
