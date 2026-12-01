import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EventConfig } from '../../data/schemas/index.ts'
import { activeEvent, isEventWindowOpen, windowMonths } from './event-window.ts'
import { readJson, repoPath } from './files.ts'

// PGL Major Singapore 2026 stage dates.
const stages = [
  { start: '2026-11-24', end: '2026-11-27' },
  { start: '2026-11-28', end: '2026-12-01' },
  { start: '2026-12-02', end: '2026-12-06' },
  { start: '2026-12-10', end: '2026-12-13' },
]

describe('isEventWindowOpen', () => {
  it('opens 3 days before the first stage', () => {
    expect(isEventWindowOpen(stages, '2026-11-20')).toBe(false)
    expect(isEventWindowOpen(stages, '2026-11-21')).toBe(true)
  })

  it('stays open in the gap between Stage 3 and the playoffs', () => {
    for (const day of ['2026-12-07', '2026-12-08', '2026-12-09']) {
      expect(isEventWindowOpen(stages, day)).toBe(true)
    }
  })

  it('closes the day after the trailing day of the last stage', () => {
    expect(isEventWindowOpen(stages, '2026-12-14')).toBe(true)
    expect(isEventWindowOpen(stages, '2026-12-15')).toBe(false)
  })

  it('is closed for an event without stages', () => {
    expect(isEventWindowOpen([], '2026-11-25')).toBe(false)
  })
})

describe('activeEvent', () => {
  const singapore = { id: 'singapore', stages }
  const next = {
    id: 'next',
    stages: [
      { start: '2026-12-15', end: '2026-12-18' },
      { start: '2027-01-05', end: '2027-01-08' },
    ],
  }

  it('picks the event whose window is open, none outside every window', () => {
    expect(activeEvent([singapore, next], '2026-11-25')).toBe('singapore')
    expect(activeEvent([singapore, next], '2026-12-17')).toBe('next')
    expect(activeEvent([singapore, next], '2026-12-25')).toBeUndefined() // between next's stages
    expect(activeEvent([], '2026-11-25')).toBeUndefined()
  })

  it('keeps an event for its late days when asked (a stage polled late)', () => {
    expect(activeEvent([singapore], '2026-12-18')).toBeUndefined()
    expect(activeEvent([singapore], '2026-12-18', 7)).toBe('singapore')
    expect(activeEvent([singapore], '2026-12-21', 7)).toBeUndefined()
  })

  it('prefers the event with a stage running today when windows overlap', () => {
    // Dec 13: Singapore's final; next's window opened on Dec 12.
    expect(activeEvent([next, singapore], '2026-12-13')).toBe('singapore')
    // Dec 14: Singapore's trailing day, next starts tomorrow.
    expect(activeEvent([singapore, next], '2026-12-14')).toBe('next')
  })
})

describe('windowMonths', () => {
  it('lists every month the window touches, lead and trailing days included', () => {
    expect(windowMonths(stages)).toEqual([11, 12])
    expect(windowMonths([{ start: '2027-02-02', end: '2027-02-28' }])).toEqual([1, 2, 3])
  })
})

describe('poll workflow', () => {
  it('fires its starters in every month an event window is open', () => {
    const workflow = readFileSync(repoPath('.github/workflows/poll.yml'), 'utf8')
    const cron = /cron: "\S+ \S+ \S+ (\S+) \S+"/.exec(workflow)?.[1]
    expect(cron, 'poll.yml has a cron line').toBeDefined()
    const fired = cron === '*' ? null : new Set((cron ?? '').split(',').map(Number))
    for (const file of globSync('data/events/*/config.json', { cwd: repoPath() })) {
      const config = readJson(repoPath(file), EventConfig)
      for (const month of windowMonths(config.stages)) {
        expect(
          fired === null || fired.has(month),
          `${config.id}: poll.yml cron misses month ${month}`,
        ).toBe(true)
      }
    }
  })
})
