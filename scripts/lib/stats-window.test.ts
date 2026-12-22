import { describe, expect, it } from 'vitest'
import { assertStatsWindow } from './stats-window.ts'

describe('assertStatsWindow', () => {
  it.each(['data/teams/maps', 'data/teams/vetoes', 'data/teams/matches'])(
    'lets %s take its own window only',
    (folder) => {
      expect(() => assertStatsWindow(folder, '2026-08-21', '2026-11-21')).not.toThrow()
      expect(() => assertStatsWindow(folder, '2026-10-10', '2027-01-10')).toThrow(/own first/)
    },
  )
})
