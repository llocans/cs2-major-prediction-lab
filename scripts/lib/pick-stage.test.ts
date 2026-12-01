import { describe, expect, it } from 'vitest'
import { EventConfig } from '../../data/schemas/index.ts'
import { readJson, repoPath } from './files.ts'
import { inPollWindow, isLate, LATE_DAYS, pickStage, type StageState } from './pick-stage.ts'

// The real PGL Singapore calendar: Stage 1 Nov 24-27, Stage 2 Nov 28 - Dec 1, Stage 3 Dec 2-6,
// playoffs Dec 10-13.
const { stages } = readJson(
  repoPath('data/events/pgl-major-singapore-2026/config.json'),
  EventConfig,
)

/**
 * A made-up event state: which Swiss stages are finished and which stages are seeded. `advance`
 * seeds the next stage the way advanceStage does (only once the stage is finished).
 */
function eventState(finished: string[], seeded: string[], playoffsDone = false) {
  const advanced: string[] = []
  const state: StageState = {
    isSwissFinished: (id) => finished.includes(id),
    advance: (id) => {
      advanced.push(id)
      const stage = stages.find((s) => s.id === id)
      const next = stage?.type === 'swiss' ? stage.advanceTo : undefined
      if (next && !seeded.includes(next)) seeded.push(next)
    },
    isSwissSeeded: (id) => seeded.includes(id),
    isPlayoffOpen: (stage) => seeded.includes(stage.id) && !playoffsDone,
  }
  return { state, advanced }
}

const pick = (today: string, state: StageState, forced?: string) =>
  pickStage(stages, today, forced, state)?.id

describe('inPollWindow', () => {
  it('runs from the day before a stage to the day after it', () => {
    const stage = { start: '2026-12-02', end: '2026-12-06' }
    expect(inPollWindow(stage, '2026-11-30')).toBe(false)
    expect(inPollWindow(stage, '2026-12-01')).toBe(true)
    expect(inPollWindow(stage, '2026-12-07')).toBe(true)
    expect(inPollWindow(stage, '2026-12-08')).toBe(false)
  })
})

describe('isLate', () => {
  it('covers the days after the window, up to LATE_DAYS after the end', () => {
    const stage = { start: '2026-12-02', end: '2026-12-06' }
    expect(LATE_DAYS).toBe(7)
    expect(isLate(stage, '2026-12-07')).toBe(false) // still in the window
    expect(isLate(stage, '2026-12-08')).toBe(true)
    expect(isLate(stage, '2026-12-13')).toBe(true)
    expect(isLate(stage, '2026-12-14')).toBe(false)
  })
})

describe('pickStage over the PGL Singapore calendar', () => {
  it('polls Stage 2 on its last day while its matches are running', () => {
    const { state, advanced } = eventState(['stage-1'], ['stage-1', 'stage-2'])
    expect(pick('2026-12-01', state)).toBe('stage-2')
    // Stage 1 ended within LATE_DAYS: its advance is checked again (a no-op once done).
    expect(advanced).toEqual(['stage-1'])
  })

  it('moves on to Stage 3 the same day Stage 2 finishes', () => {
    const { state, advanced } = eventState(['stage-1', 'stage-2'], ['stage-1', 'stage-2'])
    expect(pick('2026-12-01', state)).toBe('stage-3')
    expect(advanced).toEqual(['stage-1', 'stage-2'])
  })

  it('polls Stage 3 through its days and the day after', () => {
    const { state } = eventState(['stage-1', 'stage-2'], ['stage-1', 'stage-2', 'stage-3'])
    for (const day of ['2026-12-02', '2026-12-04', '2026-12-06', '2026-12-07']) {
      expect(pick(day, state)).toBe('stage-3')
    }
  })

  it('seeds the playoffs when Stage 3 finishes, and polls nothing until the day before them', () => {
    const { state, advanced } = eventState(
      ['stage-1', 'stage-2', 'stage-3'],
      ['stage-1', 'stage-2', 'stage-3'],
    )
    expect(pick('2026-12-06', state)).toBeUndefined()
    expect(advanced).toEqual(['stage-2', 'stage-3'])
    for (const day of ['2026-12-07', '2026-12-08']) expect(pick(day, state)).toBeUndefined()
  })

  it('polls the playoffs from Dec 9 by date, while the final is open, and late up to Dec 20', () => {
    const { state } = eventState(
      ['stage-1', 'stage-2', 'stage-3'],
      ['stage-1', 'stage-2', 'stage-3', 'playoffs'],
    )
    for (const day of ['2026-12-09', '2026-12-10', '2026-12-13', '2026-12-14', '2026-12-20']) {
      expect(pick(day, state)).toBe('playoffs')
    }
    expect(pick('2026-12-21', state)).toBeUndefined()
  })

  it('stops once the final is decided', () => {
    const { state } = eventState(
      ['stage-1', 'stage-2', 'stage-3'],
      ['stage-1', 'stage-2', 'stage-3', 'playoffs'],
      true,
    )
    expect(pick('2026-12-13', state)).toBeUndefined()
  })

  it('does not poll playoffs that are not seeded', () => {
    // Dec 14: inside the playoffs' dates, after Stage 3's late days (it would be polled until Dec 13).
    const { state } = eventState(['stage-1', 'stage-2'], ['stage-1', 'stage-2', 'stage-3'])
    expect(pick('2026-12-14', state)).toBeUndefined()
  })

  // A result still missing after a Swiss stage's window (poller down, Liquipedia late): the stage
  // stays in play up to LATE_DAYS after its end, so the result is logged and the next stage seeded.
  it('keeps polling an unfinished Swiss stage after its window, up to a week after its end', () => {
    const { state } = eventState(['stage-1', 'stage-2'], ['stage-1', 'stage-2', 'stage-3'])
    for (const day of ['2026-12-08', '2026-12-10', '2026-12-13']) {
      expect(pick(day, state)).toBe('stage-3')
    }
    expect(pick('2026-12-14', state)).toBeUndefined()
  })

  it('advances a stage that finished late and moves on to the playoffs', () => {
    const { state, advanced } = eventState(
      ['stage-1', 'stage-2', 'stage-3'],
      ['stage-1', 'stage-2', 'stage-3'],
    )
    expect(pick('2026-12-10', state)).toBe('playoffs')
    expect(advanced).toEqual(['stage-3'])
  })

  it('polls a Swiss stage on its own late days', () => {
    const { state } = eventState(['stage-1'], ['stage-1', 'stage-2'])
    expect(pick('2026-12-03', state)).toBe('stage-2')
  })

  it('polls a late earlier stage before a later one in its window', () => {
    // Stage 1 still unfinished on Nov 30 (3 days late) while Stage 2 is in its window and seeded.
    const { state } = eventState([], ['stage-1', 'stage-2'])
    expect(pick('2026-11-30', state)).toBe('stage-1')
  })

  it('polls the playoffs late while the final is missing, never after it', () => {
    const open = eventState(
      ['stage-1', 'stage-2', 'stage-3'],
      ['stage-1', 'stage-2', 'stage-3', 'playoffs'],
    )
    expect(pick('2026-12-16', open.state)).toBe('playoffs')
    const done = eventState(
      ['stage-1', 'stage-2', 'stage-3'],
      ['stage-1', 'stage-2', 'stage-3', 'playoffs'],
      true,
    )
    expect(pick('2026-12-16', done.state)).toBeUndefined()
  })

  it('with a forced stage, ignores the date', () => {
    const open = eventState(
      ['stage-1', 'stage-2', 'stage-3'],
      ['stage-1', 'stage-2', 'stage-3', 'playoffs'],
    )
    expect(pick('2026-11-01', open.state, 'playoffs')).toBe('playoffs')
    const swiss = eventState(['stage-1'], ['stage-1', 'stage-2'])
    expect(pick('2026-11-01', swiss.state, 'stage-2')).toBe('stage-2')
  })

  it('with a finished forced Swiss stage, advances it and polls nothing (the loop then picks by date)', () => {
    const { state, advanced } = eventState(['stage-1', 'stage-2'], ['stage-1', 'stage-2'])
    expect(pick('2026-12-01', state, 'stage-2')).toBeUndefined()
    expect(advanced).toEqual(['stage-2'])
  })
})
