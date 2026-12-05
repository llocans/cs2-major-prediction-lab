import { describe, expect, it } from 'vitest'
import type { SyncStatus } from '../../../data/schemas/sync.ts'
import { LATE_DAYS as POLLER_LATE_DAYS } from '../../../scripts/lib/pick-stage.ts'
import { formatAgo, freshness, LATE_DAYS, nearestQuarterHour } from './freshness.ts'

const stage = { start: '2026-11-24', end: '2026-11-27' }
const at = (iso: string) => Date.parse(iso)
const sync = (checkedAt: string, outcome: SyncStatus['outcome'] = 'checked'): SyncStatus => ({
  schemaVersion: 1,
  eventId: 'e',
  checkedAt,
  outcome,
})

describe('freshness', () => {
  it('is Live with the next check during the stage', () => {
    const f = freshness(at('2026-11-24T06:04:00Z'), sync('2026-11-24T06:00:00Z'), stage)
    expect(f.label).toBe('Live')
    expect(f.detail).toBe('Checked 4 min ago, next in about 11 min')
  })

  it('adds the last new result when known', () => {
    const now = at('2026-11-24T06:04:00Z')
    const f = freshness(now, sync('2026-11-24T06:00:00Z'), stage, false, '2026-11-24T05:24:00Z')
    expect(f.detail).toBe('Checked 4 min ago, next in about 11 min · last new result 40 min ago')
  })

  it('is a Problem when no update arrived for too long during the stage', () => {
    const f = freshness(at('2026-11-24T09:04:00Z'), sync('2026-11-24T06:00:00Z'), stage)
    expect(f.label).toBe('Problem')
    expect(f.detail).toBe('No update for 3 h 4 min.')
    expect(f.followUp).toBe('Next check in about 11 min. Odds may be out of date.')
  })

  it('is Waiting before the stage', () => {
    expect(freshness(at('2026-11-21T20:00:00Z'), undefined, stage)).toMatchObject({
      label: 'Waiting',
      detail: 'Automatic result checks start 23 Nov.',
    })
  })

  it('says results are still coming in past the dates while the poller checks late', () => {
    const f = freshness(at('2026-12-01T12:05:00Z'), sync('2026-12-01T12:00:00Z'), stage)
    expect(f).toMatchObject({
      label: 'Waiting',
      detail:
        'Stage ended 27 Nov, results still coming in. Checked 5 min ago, next in about 10 min.',
    })
  })

  it('is a Problem past the dates when the late checks stop arriving or have ended', () => {
    const stale = freshness(at('2026-12-01T12:00:00Z'), sync('2026-11-28T10:00:00Z'), stage)
    expect(stale.label).toBe('Problem')
    // The poller checks late through 4 Dec (27 Nov + 7 days), not after.
    const lastDay = freshness(at('2026-12-04T23:50:00Z'), sync('2026-12-04T23:45:00Z'), stage)
    expect(lastDay.label).toBe('Waiting')
    expect(
      freshness(at('2026-12-05T00:10:00Z'), sync('2026-12-04T23:45:00Z'), stage),
    ).toMatchObject({
      label: 'Problem',
      detail: 'Stage ended 27 Nov, results still missing. Automatic checks have stopped.',
    })
  })

  it('keeps the late window in step with the poller', () => {
    expect(LATE_DAYS).toBe(POLLER_LATE_DAYS)
  })

  it('is a Problem when the last check failed or none arrived during the stage', () => {
    const failed = { ...sync('2026-11-24T05:59:00Z', 'error'), message: 'HTTP 503' }
    expect(freshness(at('2026-11-24T06:00:00Z'), failed, stage).detail).toContain('HTTP 503')
    expect(freshness(at('2026-11-24T06:00:00Z'), undefined, stage).label).toBe('Problem')
  })

  it('says when a failed check is retried, while the poller is still expected to run', () => {
    const failed = { ...sync('2026-11-24T05:52:00Z', 'error'), message: 'HTTP 503' }
    expect(freshness(at('2026-11-24T06:00:00Z'), failed, stage)).toMatchObject({
      detail: 'The last automatic check failed 8 min ago: HTTP 503.',
      followUp: 'Next check in about 7 min. Odds may be out of date.',
    })
    expect(freshness(at('2026-11-24T06:20:00Z'), failed, stage).followUp).toBe(
      'Next check any moment. Odds may be out of date.',
    )
    expect(freshness(at('2026-11-24T07:00:00Z'), failed, stage).followUp).toBe(
      'Odds may be out of date.',
    )
  })

  it('formats durations', () => {
    expect(formatAgo(0)).toBe('just now')
    expect(formatAgo(125)).toBe('2 h 5 min ago')
  })
})

describe('freshness on a finished stage', () => {
  it('is Final even while the poller still runs', () => {
    const stage = { start: '2026-11-24', end: '2026-11-27' }
    const now = Date.parse('2026-11-27T18:00:00Z')
    expect(freshness(now, undefined, stage, true)).toMatchObject({ state: 'final', label: 'Final' })
  })
})

describe('nearestQuarterHour', () => {
  it('rounds to the nearest 15 minutes', () => {
    expect(nearestQuarterHour('2026-11-27T15:02:30Z')).toBe('2026-11-27T15:00:00.000Z')
    expect(nearestQuarterHour('2026-11-27T15:08:00Z')).toBe('2026-11-27T15:15:00.000Z')
  })
})
