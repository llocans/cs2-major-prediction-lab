import { describe, expect, it } from 'vitest'
import { noSlipReason } from './slips.ts'

describe('noSlipReason', () => {
  it('is undefined when the round has a slip', () => {
    expect(noSlipReason(1, 0, true)).toBeUndefined()
  })

  it('says the slips wait for match times when a match has no kickoff yet', () => {
    expect(noSlipReason(0, 2, true)).toBe('match times are not listed yet')
  })

  it('names the edge at the real odds when picks were left out', () => {
    expect(noSlipReason(0, 2, false)).toBe('no pick has enough edge at the real odds')
  })

  it('says no value picks otherwise', () => {
    expect(noSlipReason(0, 0, false)).toBe('no value picks')
  })
})
