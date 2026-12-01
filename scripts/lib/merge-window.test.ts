import { describe, expect, it } from 'vitest'
import { type ListedMatch, mergeWindow, stagesNear } from './merge-window.ts'

const match = (startsAt: string | undefined, finished = false, name = 'A'): ListedMatch => ({
  stageId: 'stage-3',
  opponent1: name,
  opponent2: 'B',
  startsAt,
  finished,
})
const at = (iso: string) => new Date(iso)

describe('mergeWindow', () => {
  it('is safe between matches and names the next kickoff', () => {
    const next = match('2026-12-02T08:00:00Z', false, 'next')
    const window = mergeWindow(
      [match('2026-12-02T03:00:00Z', true), next, match('2026-12-02T11:00:00Z')],
      at('2026-12-02T07:00:00Z'),
    )
    expect(window).toMatchObject({ safe: true, live: [], soon: [] })
    expect(window.next).toBe(next)
  })

  it('is not safe while a started match is unfinished', () => {
    const live = match('2026-12-02T03:00:00Z')
    const window = mergeWindow([live], at('2026-12-02T05:30:00Z'))
    expect(window.safe).toBe(false)
    expect(window.live).toEqual([live])
  })

  it('is not safe just before a kickoff (one poller check)', () => {
    expect(mergeWindow([match('2026-12-02T08:00:00Z')], at('2026-12-02T07:45:00Z')).safe).toBe(
      false,
    )
    expect(mergeWindow([match('2026-12-02T08:00:00Z')], at('2026-12-02T07:30:00Z')).safe).toBe(true)
  })

  it('ignores matches without a kickoff and started ones left unfinished for hours', () => {
    const window = mergeWindow(
      [match(undefined), match('2026-12-01T20:00:00Z')],
      at('2026-12-02T07:00:00Z'),
    )
    expect(window.safe).toBe(true)
  })
})

describe('stagesNear', () => {
  const stages = [
    { id: 'stage-3', start: '2026-12-02', end: '2026-12-06' },
    { id: 'playoffs', start: '2026-12-10', end: '2026-12-13' },
  ]
  it('picks the stages within a day of now (their last day counted whole)', () => {
    expect(stagesNear(stages, at('2026-12-01T12:00:00Z')).map((s) => s.id)).toEqual(['stage-3'])
    expect(stagesNear(stages, at('2026-12-06T23:00:00Z')).map((s) => s.id)).toEqual(['stage-3'])
    expect(stagesNear(stages, at('2026-12-08T12:00:00Z'))).toEqual([])
    expect(stagesNear(stages, at('2026-12-13T15:00:00Z')).map((s) => s.id)).toEqual(['playoffs'])
  })
})
