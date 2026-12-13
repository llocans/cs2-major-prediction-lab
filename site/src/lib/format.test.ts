import { describe, expect, it } from 'vitest'
import { kickoffLabel, ordinal, playoffRoundName, recordStatus, zoneLabel } from './format.ts'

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

describe('kickoffLabel and zoneLabel', () => {
  const now = new Date('2026-12-10T08:00:00Z')
  it('names the day relative to now, in the given time zone', () => {
    expect(kickoffLabel('2026-12-10T09:00:00Z', now, 'Europe/Riga')).toBe('Today 11:00')
    expect(kickoffLabel('2026-12-11T12:00:00Z', now, 'Europe/Riga')).toBe('Tomorrow 14:00')
    expect(kickoffLabel('2026-12-13T10:00:00Z', now, 'Europe/Riga')).toBe('Sun 12:00')
    expect(kickoffLabel('2026-12-20T10:00:00Z', now, 'Europe/Riga')).toBe('Dec 20 12:00')
  })
  it('labels the offset from UTC', () => {
    expect(zoneLabel(now, 'Europe/Riga')).toBe('UTC+2')
    expect(zoneLabel(now, 'UTC')).toBe('UTC')
    expect(zoneLabel(now, 'Asia/Kolkata')).toBe('UTC+5:30')
  })
})

describe('ordinal', () => {
  it('suffixes places', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
    ])
  })
})
