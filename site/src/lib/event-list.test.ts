import { describe, expect, it } from 'vitest'
import { countdown, dateRange, groupEvents } from './event-list.ts'
import type { EventSummary } from './event-summary.ts'

const event = (id: string, status: EventSummary['status'], start: string): EventSummary => ({
  id,
  name: id,
  organizer: 'X',
  start,
  end: start,
  teamCount: 16,
  status,
  kind: 'full',
  location: { city: 'C', country: 'K' },
  tier: { liquipedia: 'S-Tier' },
  look: { colour: '#9b7bff', mark: 'X' },
  detailsSource: [{ name: 't', retrievedAt: '2026-12-13' }],
})

describe('groupEvents', () => {
  it('puts live first, upcoming soonest first, finished newest first, and drops empty groups', () => {
    const groups = groupEvents([
      event('old', 'finished', '2025-06-01'),
      event('later', 'upcoming', '2027-03-01'),
      event('newer', 'finished', '2026-11-24'),
      event('soon', 'upcoming', '2027-01-14'),
    ])
    expect(groups.map((g) => [g.label, g.events.map((e) => e.id)])).toEqual([
      ['Upcoming', ['soon', 'later']],
      ['Finished', ['newer', 'old']],
    ])
  })
})

describe('dateRange', () => {
  it.each([
    ['2026-11-24', '2026-12-13', 'Nov 24 – Dec 13'],
    ['2027-01-14', '2027-01-24', 'Jan 14–24'],
    ['2026-12-28', '2027-01-04', 'Dec 28, 2026 – Jan 4, 2027'],
  ])('%s to %s', (start, end, expected) => {
    expect(dateRange(start, end)).toBe(expected)
  })
})

describe('countdown', () => {
  it.each([
    ['2027-01-14', '2026-12-12', 'in 33 days'],
    ['2026-12-14', '2026-12-13', 'tomorrow'],
    ['2026-12-13', '2026-12-13', 'today'],
  ])('%s from %s', (start, today, expected) => {
    expect(countdown(start, today)).toBe(expected)
  })
})
