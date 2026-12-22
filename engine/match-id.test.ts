import { describe, expect, it } from 'vitest'
import { matchId, matchIdPrefix } from './match-id.ts'

const match = { stageId: 'stage-1', round: 1, teamA: 'mouz', teamB: 'b8' }

describe('match ids', () => {
  it('start with the event id unless the config sets a prefix', () => {
    expect(matchIdPrefix({ id: 'next-event' })).toBe('next-event/')
    expect(matchIdPrefix({ id: 'pgl-major-singapore-2026', matchIdPrefix: '' })).toBe('')
  })

  it('differ between events for the same stage, round and teams, in either team order', () => {
    const swapped = { ...match, teamA: 'b8', teamB: 'mouz' }
    expect(matchId('next-event/', match)).toBe('next-event/stage-1-r1-b8-mouz')
    expect(matchId('next-event/', swapped)).toBe(matchId('next-event/', match))
    expect(matchId('', match)).toBe('stage-1-r1-b8-mouz')
    expect(matchId('', { ...match, thirdPlace: true })).toBe('stage-1-r1-b8-mouz-third')
  })
})
