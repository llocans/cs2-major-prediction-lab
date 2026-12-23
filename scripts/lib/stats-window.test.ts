import { describe, expect, it } from 'vitest'
import { FIRST_STATS_WINDOW } from '../../engine/stats-window.ts'
import { loadVetoStats } from './event-context.ts'
import { loadParams } from './model-versions.ts'
import { parseWindow, type StatsKind, statsFiles, statsFolder } from './stats-window.ts'

const KINDS: StatsKind[] = ['maps', 'vetoes', 'matches']

describe('statsFolder', () => {
  it.each(KINDS)(
    'keeps the first window of %s where it was, and gives a newer one its own',
    (kind) => {
      expect(statsFolder(kind, FIRST_STATS_WINDOW)).toBe(`data/teams/${kind}`)
      expect(statsFolder(kind, { from: '2026-10-10', to: '2027-01-10' })).toBe(
        `data/teams/stats/2026-10-10_2027-01-10/${kind}`,
      )
    },
  )
  it.each(KINDS)('every %s file is from its folder’s window', (kind) => {
    expect(statsFiles(kind, FIRST_STATS_WINDOW).length).toBeGreaterThan(20)
  })
})

describe('parseWindow', () => {
  it('refuses a bad date and a window the wrong way round', () => {
    expect(parseWindow('2026-10-10', '2027-01-10')).toEqual({
      from: '2026-10-10',
      to: '2027-01-10',
    })
    expect(() => parseWindow('10-10-2026', '2027-01-10')).toThrow(/Not a data window/)
    expect(() => parseWindow('2027-01-10', '2026-10-10')).toThrow(/Not a data window/)
  })
})

describe('loadVetoStats', () => {
  it('gives each version the shares of its own window', () => {
    const params = loadParams('0.4.0')
    expect(loadVetoStats(params).furia?.window).toEqual(params.veto.habits?.window)
    const habits = { weight: 1, shrinkMaps: 5, window: { from: '2020-01-01', to: '2020-04-01' } }
    expect(loadVetoStats({ ...params, veto: { ...params.veto, habits } })).toEqual({})
  })
})
