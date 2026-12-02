import { describe, expect, it } from 'vitest'
import type { VetoProcedure } from '../data/schemas/event-config.ts'
import type { ModelParams, Ratings } from '../data/schemas/model.ts'
import { buildMatchModel } from './match-model.ts'
import { createRng } from './rng.ts'
import {
  playSeries,
  seriesWinChance,
  seriesWinProbability,
  seriesWinProbabilityWithForm,
  withForm,
} from './series.ts'
import { simulateSwiss } from './simulate-swiss.ts'
import { modelsByRun } from './strength-draws.ts'

const source = { name: 'test', retrievedAt: '2026-12-02' }
const step = (team: 'A' | 'B', action: 'ban' | 'pick', count = 1) => ({ team, action, count })
const bo1: VetoProcedure = {
  steps: [step('A', 'ban', 2), step('B', 'ban', 3), step('A', 'ban')],
  source,
}
const bo3: VetoProcedure = {
  steps: [
    step('A', 'ban'),
    step('B', 'ban'),
    step('A', 'pick'),
    step('B', 'pick'),
    step('B', 'ban'),
    step('A', 'ban'),
  ],
  source,
}
const pool = ['ancient', 'anubis', 'cache', 'dust2', 'inferno', 'mirage', 'nuke']
const base: ModelParams = {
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
  sim: { runs: 2000, seed: 7 },
  modifiers: { maxAbs: 40 },
  retuneCapPerStage: 0.1,
}
const ratingsFor = (values: Record<string, number>, rd = 60): Ratings => ({
  schemaVersion: 1,
  asOf: '2026-12-02T00:00:00Z',
  reason: 'test',
  teams: Object.fromEntries(
    Object.entries(values).map(([id, rating]) => [id, { rating, rd, maps: {}, sources: [source] }]),
  ),
})
/** 0.75 logit (cs2pickems.com's fitted day form) in rating points on the 400 scale. */
const SD_075_LOGIT = (0.75 * 400) / Math.LN10

describe('day form', () => {
  it('leaves a map chance alone without form and is symmetric between the teams', () => {
    expect(withForm(0.63, 0, 400)).toBe(0.63)
    expect(withForm(0.63, 50, 400) + withForm(0.37, -50, 400)).toBeCloseTo(1, 12)
    expect(withForm(0.63, 50, 400)).toBeGreaterThan(0.63)
  })

  it('is the independent-maps series chance when off', () => {
    const maps = [0.6, 0.55, 0.7]
    expect(seriesWinProbabilityWithForm(maps, 'bo3', 0, 400)).toBe(
      seriesWinProbability(maps, 'bo3'),
    )
  })

  it('pulls a Bo3 favourite toward 50% and leaves an even match even', () => {
    // A 65% map favourite: 71.8% with independent maps, about 68.0% with a shared form of 0.75 logit.
    const p = seriesWinProbabilityWithForm([0.65, 0.65, 0.65], 'bo3', SD_075_LOGIT, 400)
    expect(p).toBeCloseTo(0.68, 2)
    expect(p).toBeLessThan(seriesWinProbability([0.65, 0.65, 0.65], 'bo3'))
    expect(seriesWinProbabilityWithForm([0.5, 0.5, 0.5], 'bo3', SD_075_LOGIT, 400)).toBeCloseTo(
      0.5,
      12,
    )
  })

  it('gives the exact match odds that the played series reproduce', () => {
    const params = { ...base, sim: { ...base.sim, dayForm: { sd: SD_075_LOGIT } } }
    const model = buildMatchModel(ratingsFor({ x: 1600, y: 1500 }), [], params, pool, '2026-12-02')
    const veto = { bo1, bo3 }
    for (const format of ['bo1', 'bo3'] as const) {
      const exact = seriesWinChance('x', 'y', format, model, veto)
      const rng = createRng(11)
      const runs = 40_000
      let wins = 0
      for (let i = 0; i < runs; i++) {
        if (playSeries('x', 'y', format, model, veto, rng).winner === 'x') wins++
      }
      const se = Math.sqrt((exact * (1 - exact)) / runs)
      expect(Math.abs(wins / runs - exact)).toBeLessThan(4 * se)
    }
  })
})

describe('strength draws', () => {
  const ratings = ratingsFor({ a: 1600, b: 1550, c: 1500, d: 1450 }, 80)
  const on = { ...base, sim: { ...base.sim, strengthDraws: { every: 25 } } }

  it('uses the model as it is when off', () => {
    const model = buildMatchModel(ratings, [], base, pool, '2026-12-02')
    const models = modelsByRun(model, 1)
    expect(models(0)).toBe(model)
    expect(models(999)).toBe(model)
  })

  it('draws once per batch, the same draws for the same seed and run', () => {
    const model = buildMatchModel(ratings, [], on, pool, '2026-12-02')
    const first = modelsByRun(model, 5)
    const again = modelsByRun(model, 5)
    expect(first(0)).toBe(first(24))
    expect(first(25)).not.toBe(first(24))
    // A second stream (simulate-event's later stages) sees the same strengths for the same run.
    for (const run of [3, 30, 77]) {
      expect(again(run).strength('a', 'mirage')).toBe(first(run).strength('a', 'mirage'))
    }
    expect(first(0).rd('a')).toBe(0)
  })

  it('draws around the rating with its rd', () => {
    const model = buildMatchModel(ratings, [], on, pool, '2026-12-02')
    const models = modelsByRun(model, 9)
    const draws = Array.from({ length: 4000 }, (_, i) => models(i * 25).strength('a', 'nuke'))
    const mean = draws.reduce((s, x) => s + x, 0) / draws.length
    const sd = Math.sqrt(draws.reduce((s, x) => s + (x - mean) ** 2, 0) / draws.length)
    expect(mean).toBeCloseTo(1600, -1)
    expect(sd).toBeGreaterThan(74)
    expect(sd).toBeLessThan(86)
  })

  it('keeps exact match odds and a deterministic Swiss run', () => {
    const teams = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`t${i}`, 1700 - i * 15]))
    const model = buildMatchModel(ratingsFor(teams, 80), [], on, pool, '2026-12-02')
    const input = {
      seeds: Object.keys(teams),
      rules: {
        winsToAdvance: 3,
        lossesToEliminate: 3,
        initialPairing: Array.from({ length: 8 }, (_, i) => [i + 1, i + 9] as [number, number]),
      },
      format: { default: 'bo1', decider: 'bo3' } as const,
      veto: { bo1, bo3 },
      model,
      played: [],
      runs: 600,
      seed: 4,
    }
    const one = simulateSwiss(input)
    expect(simulateSwiss(input)).toEqual(one)
    const plain = buildMatchModel(ratingsFor(teams, 80), [], base, pool, '2026-12-02')
    const match = one.upcoming[0]
    if (!match) throw new Error('no upcoming match')
    expect(match.pA).toBe(
      seriesWinChance(match.teamA, match.teamB, match.format, plain, input.veto),
    )
  })
})
