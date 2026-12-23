import { describe, expect, it } from 'vitest'
import { nameLines } from './event-name.ts'

describe('nameLines', () => {
  it('starts the edition at the city', () => {
    expect(nameLines('PGL Major Singapore 2026', 'Singapore')).toEqual({
      series: 'PGL Major',
      edition: 'Singapore 2026',
    })
    expect(nameLines('IEM Kraków 2027', 'Kraków')).toEqual({
      series: 'IEM',
      edition: 'Kraków 2027',
    })
  })

  it('takes the last two words when the name has no city', () => {
    expect(nameLines('BLAST Bounty Winter 2027', 'Attard')).toEqual({
      series: 'BLAST Bounty',
      edition: 'Winter 2027',
    })
  })

  it('keeps a one-word name whole', () => {
    expect(nameLines('Fixture', 'Nowhere')).toEqual({ series: '', edition: 'Fixture' })
  })
})
