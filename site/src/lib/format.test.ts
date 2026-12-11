import { describe, expect, it } from 'vitest'
import { playoffRoundName, recordStatus } from './format.ts'

describe('recordStatus', () => {
  it('marks teams with enough wins as advanced', () => {
    expect(recordStatus('3-0', 3, 3)).toBe('advanced')
    expect(recordStatus('3-2', 3, 3)).toBe('advanced')
  })

  it('marks teams with enough losses as eliminated', () => {
    expect(recordStatus('0-3', 3, 3)).toBe('eliminated')
    expect(recordStatus('2-3', 3, 3)).toBe('eliminated')
  })

  it('leaves the rest playing', () => {
    expect(recordStatus('0-0', 3, 3)).toBe('playing')
    expect(recordStatus('2-2', 3, 3)).toBe('playing')
  })
})

describe('playoffRoundName', () => {
  it('names rounds from the end of an 8-team bracket', () => {
    expect([1, 2, 3].map((r) => playoffRoundName(r, 3))).toEqual([
      'Quarterfinals',
      'Semifinals',
      'Final',
    ])
  })
  it('adds the third-place match to the last round', () => {
    expect(playoffRoundName(3, 3, true)).toBe('Final and third place')
  })
  it('keeps the number for rounds before the quarterfinals', () => {
    expect(playoffRoundName(1, 4)).toBe('Round 1')
  })
})
