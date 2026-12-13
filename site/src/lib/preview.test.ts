import { describe, expect, it } from 'vitest'
import configJson from '../../../data/events/pgl-major-singapore-2026/config.json'
import resultsJson from '../../../data/events/pgl-major-singapore-2026/results.json'
import { EventConfig, EventResults } from '../../../data/schemas/index.ts'
import { parseAsOf, resultsAsOf, todayAsOf } from './preview.ts'

const config = EventConfig.parse(configJson)
const results = EventResults.parse(resultsJson).matches

describe('preview cut', () => {
  it('parses "<event>/<stage>-r<round>" and nothing else', () => {
    expect(parseAsOf('pgl-major-singapore-2026/playoffs-r1')).toEqual({
      eventId: 'pgl-major-singapore-2026',
      stageId: 'playoffs',
      beforeRound: 1,
    })
    expect(parseAsOf(undefined)).toBeUndefined()
    expect(parseAsOf('playoffs-r1')).toBeUndefined()
  })

  it('keeps the results known before the round, and its day', () => {
    const asOf = parseAsOf('pgl-major-singapore-2026/stage-3-r2')
    const kept = resultsAsOf(config, results, asOf)
    // Stages 1 and 2 (33 each) and Stage 3 round 1 (8).
    expect(kept).toHaveLength(74)
    // Stage 3 round 2 was played on Dec 3 (config rounds).
    expect(todayAsOf(config, asOf)).toBe('2026-12-03')
  })

  it('leaves other events and an unset cut alone', () => {
    expect(resultsAsOf(config, results, undefined)).toHaveLength(results.length)
    expect(resultsAsOf(config, results, parseAsOf('other-event/stage-1-r1'))).toHaveLength(
      results.length,
    )
  })
})
