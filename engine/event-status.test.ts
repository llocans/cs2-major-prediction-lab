import { describe, expect, it } from 'vitest'
import { bracketMatchCount, dateInZone, eventStatus, simulationDay } from './event-status.ts'

const event = { start: '2026-11-24', end: '2026-12-13' }

describe('eventStatus', () => {
  it('is upcoming before the first day', () => {
    expect(eventStatus(event, '2026-11-23')).toBe('upcoming')
  })

  it('is live from the first day to the last, both included', () => {
    expect(eventStatus(event, '2026-11-24')).toBe('live')
    expect(eventStatus(event, '2026-12-13')).toBe('live')
  })

  it('is finished after the last day', () => {
    expect(eventStatus(event, '2026-12-14')).toBe('finished')
  })

  it('is finished on the last day once the last match is logged', () => {
    expect(eventStatus({ ...event, lastMatchPlayed: true }, '2026-12-13')).toBe('finished')
  })

  it('stays upcoming before the start even with a stray result flag', () => {
    expect(eventStatus({ ...event, lastMatchPlayed: true }, '2026-11-01')).toBe('upcoming')
  })
})

describe('bracketMatchCount', () => {
  it('counts an 8-team bracket with and without a third-place decider', () => {
    expect(bracketMatchCount(4, false)).toBe(7)
    expect(bracketMatchCount(4, true)).toBe(8)
  })
})

describe('dateInZone', () => {
  it('gives the date in the event time zone, not UTC', () => {
    const now = new Date('2026-12-13T17:30:00Z')
    expect(dateInZone(now, 'Asia/Singapore')).toBe('2026-12-14')
    expect(dateInZone(now, 'UTC')).toBe('2026-12-13')
  })
})

describe('simulationDay', () => {
  const stages = [{ end: '2026-12-06' }, { end: '2026-12-13' }]
  it('is today until the event ends, then its last day', () => {
    expect(simulationDay(stages, '2026-12-01')).toBe('2026-12-01')
    expect(simulationDay(stages, '2026-12-13')).toBe('2026-12-13')
    expect(simulationDay(stages, '2026-12-23')).toBe('2026-12-13')
  })
})
