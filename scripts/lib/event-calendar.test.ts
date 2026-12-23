import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { daysTo, firstSnapshotFrom, lastDueCheck } from './event-calendar.ts'
import { repoPath } from './files.ts'

const span = { start: '2027-01-17', end: '2027-01-24' }
const due = (now: string) => lastDueCheck(span, new Date(now))?.toISOString().slice(0, 13)

describe('lastDueCheck', () => {
  it('starts 14 days before, then daily from 7 days before', () => {
    expect(due('2027-01-03T05:59:00Z')).toBeUndefined()
    expect(due('2027-01-03T06:00:00Z')).toBe('2027-01-03T06')
    // Missed that day: still due the days after.
    expect(due('2027-01-09T12:00:00Z')).toBe('2027-01-03T06')
    expect(due('2027-01-10T06:30:00Z')).toBe('2027-01-10T06')
    expect(due('2027-01-13T23:00:00Z')).toBe('2027-01-13T06')
  })

  it('runs morning and evening from 3 days before to the last day', () => {
    expect(due('2027-01-14T18:00:00Z')).toBe('2027-01-14T18')
    expect(due('2027-01-16T19:59:00Z')).toBe('2027-01-16T18')
    expect(due('2027-01-24T07:00:00Z')).toBe('2027-01-24T06')
    expect(due('2027-01-25T00:00:00Z')).toBeUndefined()
  })
})

describe('firstSnapshotFrom', () => {
  it('is 20:00 UTC the day before, after the last check', () => {
    const from = firstSnapshotFrom(span.start)
    expect(from.toISOString()).toBe('2027-01-16T20:00:00.000Z')
    expect(due(from.toISOString())).toBe('2027-01-16T18')
    expect(daysTo(span.start, from)).toBe(1)
  })
})

describe('event-check workflow', () => {
  it('fires in every month: no event has to be added', () => {
    const workflow = readFileSync(repoPath('.github/workflows/event-check.yml'), 'utf8')
    expect(/cron: "\S+ \* \* \* \*"/.test(workflow)).toBe(true)
  })
})
