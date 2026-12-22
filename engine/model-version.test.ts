import { describe, expect, it } from 'vitest'
import latest from '../data/model/params.json' with { type: 'json' }
import { ModelParams } from '../data/schemas/model.ts'
import {
  assertRatingSets,
  assertSharedRatingRules,
  DEFAULT_RATING_SET,
  eventRatingSets,
  paramsByVersion,
  ratingSetOf,
  stageVersions,
} from './model-version.ts'

// A version in the default set, whatever params.json is now.
const { ratingSet: _set, ratingBuild: _build, ...params } = ModelParams.parse(latest)
const v1 = ModelParams.parse({ ...params, version: '1.0.0' })
const v2 = ModelParams.parse({ ...params, version: '2.0.0', veto: { temperature: 10 } })
const all = [v2, v1]

describe('stageVersions', () => {
  it('uses the latest params when a stage names no version', () => {
    expect(stageVersions({ id: 's' }, v2, all)).toEqual({ main: v2, alongside: [] })
  })

  it('picks the named version and the versions scored alongside it', () => {
    const stage = { id: 's', model: { version: '2.0.0', alongside: ['1.0.0'] } }
    expect(stageVersions(stage, v2, all)).toEqual({ main: v2, alongside: [v1] })
    expect(stageVersions({ id: 's', model: { version: '1.0.0' } }, v2, all).main).toBe(v1)
  })

  it('rejects unknown, repeated and self-alongside versions', () => {
    expect(() => paramsByVersion(all, '9.9.9')).toThrow(/No model params for version 9.9.9/)
    const repeated = { id: 's', model: { version: '2.0.0', alongside: ['1.0.0', '1.0.0'] } }
    expect(() => stageVersions(repeated, v2, all)).toThrow(/listed twice/)
    const self = { id: 's', model: { version: '2.0.0', alongside: ['2.0.0'] } }
    expect(() => stageVersions(self, v2, all)).toThrow(/alongside itself/)
  })

  it('only lets versions with the same rating rules run alongside each other', () => {
    expect(() => assertSharedRatingRules(v2, v1)).not.toThrow()
    const otherK = ModelParams.parse({
      ...params,
      version: '3.0.0',
      update: { ...params.update, k: 30 },
    })
    expect(() => assertSharedRatingRules(v2, otherK)).toThrow(/rating rules differ/)
    const otherStart = ModelParams.parse({
      ...params,
      version: '3.0.0',
      ratingStart: { carryFrom: 'earlier' },
    })
    expect(() => assertSharedRatingRules(v2, otherStart)).toThrow(/rating rules differ/)
  })
})

describe('rating sets', () => {
  const otherRules = ModelParams.parse({
    ...params,
    version: '3.0.0',
    ratingSet: '3',
    update: { ...params.update, k: 30 },
  })

  it('puts a version without ratingSet in the default set', () => {
    expect(ratingSetOf(v1)).toBe(DEFAULT_RATING_SET)
    expect(ratingSetOf(otherRules)).toBe('3')
  })

  it('lets a version with its own set rate teams differently and still run alongside', () => {
    const stage = { id: 's', model: { version: '3.0.0', alongside: ['2.0.0', '1.0.0'] } }
    const known = [otherRules, v2, v1]
    expect(stageVersions(stage, otherRules, known).alongside).toEqual([v2, v1])
    expect(() => assertRatingSets(known)).not.toThrow()
  })

  it('refuses two versions in one set with different rating rules', () => {
    const sameSet = ModelParams.parse({ ...params, version: '3.1.0', ratingSet: '3' })
    expect(() => assertRatingSets([otherRules, sameSet])).toThrow(/give one of them its own/)
    const stage = { id: 's', model: { version: '3.0.0', alongside: ['3.1.0'] } }
    expect(() => stageVersions(stage, otherRules, [otherRules, sameSet])).toThrow(/rules differ/)
  })

  it('refuses "default" as a set name', () => {
    expect(() => ModelParams.parse({ ...params, ratingSet: 'default' })).toThrow()
  })

  it('lists every set an event uses, the given stage first', () => {
    const stages = [
      { id: 's2', model: { version: '2.0.0', alongside: ['1.0.0'] } },
      { id: 's3', model: { version: '3.0.0', alongside: ['2.0.0'] } },
    ]
    const known = [otherRules, v2, v1]
    const sets = eventRatingSets(stages, otherRules, known)
    expect([...sets.keys()]).toEqual([DEFAULT_RATING_SET, '3'])
    expect(sets.get(DEFAULT_RATING_SET)).toBe(v2)
    expect([...eventRatingSets(stages, otherRules, known, 's3').keys()]).toEqual([
      '3',
      DEFAULT_RATING_SET,
    ])
  })

  it('reports, not throws, a broken later stage while another stage logs results', () => {
    const stages = [
      { id: 's2', model: { version: '2.0.0' } },
      { id: 's3', model: { version: '9.9.9' } },
    ]
    const problems: string[] = []
    const sets = eventRatingSets(stages, v2, all, 's2', (m) => problems.push(m))
    expect([...sets.keys()]).toEqual([DEFAULT_RATING_SET])
    expect(problems).toEqual([expect.stringMatching(/^s3: .*9\.9\.9/)])
    expect(() => eventRatingSets(stages, v2, all, 's3', () => {})).toThrow(/9\.9\.9/)
    expect(() => eventRatingSets(stages, v2, all)).toThrow(/9\.9\.9/)
  })
})
