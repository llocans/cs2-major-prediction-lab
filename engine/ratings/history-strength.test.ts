import { describe, expect, it } from 'vitest'
import latest from '../../data/model/params.json' with { type: 'json' }
import type { HistoryMap } from '../../data/schemas/match-history.ts'
import { ModelParams } from '../../data/schemas/model.ts'
import type { RosterEntry } from '../../data/schemas/teams-registry.ts'
import {
  coldStartPenalty,
  formDelta,
  historyMapStrengths,
  lineupSince,
  mapWeight,
  type RatingBuild,
  roundMargin,
} from './history-strength.ts'

// Params without a rating build (like v0.2), whatever params.json is now.
const { ratingSet: _set, ratingBuild: _build, ...params } = ModelParams.parse(latest)
const neutral: RatingBuild = {
  window: { from: '2026-08-21', to: '2026-11-21' },
  opponentStrength: false,
  unrankedPoints: 1000,
  onlineWeight: 1,
  oldLineupWeight: 1,
  coldStartPenalty: 0,
}
const withBuild = (build: Partial<RatingBuild>) =>
  ModelParams.parse({ ...params, ratingBuild: { ...neutral, ...build } })
const row = (over: Partial<HistoryMap>): HistoryMap => ({
  date: '2026-11-01',
  event: 'Test',
  opponent: 'Other',
  opponentVrs: { rank: 10, points: 1600 },
  map: 'mirage',
  won: 13,
  lost: 7,
  lan: true,
  ...over,
})
const source = { name: 'test', retrievedAt: '2026-11-20' }
const pool = ['mirage', 'nuke', 'inferno', 'dust2', 'ancient', 'anubis', 'cache']

describe('lineupSince', () => {
  const roster: RosterEntry[] = [
    { player: 'a', role: 'player', from: '2024-01-01', source },
    { player: 'b', role: 'player', from: '2026-10-01', source },
    { player: 'c', role: 'player', from: '2025-01-01', to: '2026-10-01', source },
    { player: 'coach', role: 'coach', from: '2026-11-01', source },
    { player: 'sub', role: 'stand-in', from: '2026-11-15', source },
  ]
  it('is the latest join date of the players on the team that day', () => {
    expect(lineupSince(roster, '2026-11-20')).toBe('2026-10-01')
    expect(lineupSince(roster, '2026-09-01')).toBe('2025-01-01')
  })
  it('ignores coaches and stand-ins', () => {
    expect(lineupSince(roster, '2026-11-20')).not.toBe('2026-11-15')
  })
})

describe('mapWeight', () => {
  it('is 1 for every map with the neutral build', () => {
    expect(
      mapWeight(row({ lan: false, date: '2026-08-21' }), '2026-11-21', neutral, '2026-10-01'),
    ).toBe(1)
  })
  it('halves per half-life, scales online and old-lineup maps', () => {
    const build = { ...neutral, halfLifeDays: 10, onlineWeight: 0.5, oldLineupWeight: 0.25 }
    expect(mapWeight(row({ date: '2026-11-11' }), '2026-11-21', build, undefined)).toBeCloseTo(0.5)
    expect(mapWeight(row({ date: '2026-11-21', lan: false }), '2026-11-21', build, undefined)).toBe(
      0.5,
    )
    expect(mapWeight(row({ date: '2026-11-21' }), '2026-11-21', build, '2026-11-22')).toBe(0.25)
  })
  it('drops opponents past the rank cutoff, and unranked ones when a cutoff is set', () => {
    const build = { ...neutral, maxOpponentRank: 50 }
    expect(
      mapWeight(row({ opponentVrs: { rank: 51, points: 1300 } }), '2026-11-21', build, undefined),
    ).toBe(0)
    const { opponentVrs: _, ...unranked } = row({})
    expect(mapWeight(unranked, '2026-11-21', build, undefined)).toBe(0)
    expect(mapWeight(unranked, '2026-11-21', neutral, undefined)).toBe(1)
  })
})

describe('historyMapStrengths', () => {
  // Wins every Mirage, loses every Nuke, against equal opponents.
  const rows = [
    ...Array.from({ length: 10 }, () => row({ map: 'mirage', won: 13, lost: 5 })),
    ...Array.from({ length: 10 }, () => row({ map: 'nuke', won: 5, lost: 13 })),
  ]
  const team = { vrsPoints: 1600 }

  it('gives a strong map a positive and a weak map a negative offset, shrunk and capped', () => {
    const { maps } = historyMapStrengths(rows, team, '2026-11-21', undefined, pool, withBuild({}))
    expect(maps.mirage?.offset).toBeGreaterThan(0)
    expect(maps.nuke?.offset).toBeLessThan(0)
    expect(maps.mirage?.offset).toBeCloseTo(-(maps.nuke?.offset ?? 0))
    expect(Math.abs(maps.mirage?.offset ?? 0)).toBeLessThanOrEqual(params.maps.maxOffset)
  })

  it('treats maps never played in a large sample as bans', () => {
    const { maps } = historyMapStrengths(rows, team, '2026-11-21', undefined, pool, withBuild({}))
    expect(maps.cache).toEqual({
      offset: -params.maps.unplayedPenalty,
      rd: params.maps.newMapRd,
      n: 0,
    })
  })

  it('counts a win over a strong team more than over a weak one (opponent strength)', () => {
    const strong = [
      ...Array.from({ length: 6 }, () =>
        row({ map: 'mirage', opponentVrs: { rank: 1, points: 1900 } }),
      ),
      ...Array.from({ length: 6 }, () =>
        row({ map: 'nuke', opponentVrs: { rank: 90, points: 1100 } }),
      ),
    ]
    const flat = historyMapStrengths(strong, team, '2026-11-21', undefined, pool, withBuild({}))
    const weighted = historyMapStrengths(
      strong,
      team,
      '2026-11-21',
      undefined,
      pool,
      withBuild({ opponentStrength: true }),
    )
    expect(flat.maps.mirage?.offset).toBeCloseTo(0)
    expect(weighted.maps.mirage?.offset).toBeGreaterThan(weighted.maps.nuke?.offset ?? 0)
  })

  it('ignores maps after asOf (no leaks into a backtest)', () => {
    const later = [...rows, row({ date: '2026-11-25', map: 'inferno' })]
    const { maps } = historyMapStrengths(later, team, '2026-11-21', undefined, pool, withBuild({}))
    expect(maps.inferno?.n).toBe(0)
  })

  it('refuses params without a rating build', () => {
    expect(() =>
      historyMapStrengths(rows, team, '2026-11-21', undefined, pool, ModelParams.parse(params)),
    ).toThrow(/no ratingBuild/)
  })
})

describe('coldStartPenalty', () => {
  it('applies only to cold-start teams and only when set', () => {
    const p = withBuild({ coldStartPenalty: 20 })
    expect(coldStartPenalty(params.prior.coldStartSeries - 1, p)).toBe(20)
    expect(coldStartPenalty(params.prior.coldStartSeries, p)).toBe(0)
    expect(coldStartPenalty(0, ModelParams.parse(params))).toBe(0)
  })
})

describe('roundMargin', () => {
  it('counts a wide win more than a close one, average margin = 1', () => {
    const p = withBuild({})
    expect(roundMargin(row({ won: 13, lost: 2 }), p)).toBeGreaterThan(
      roundMargin(row({ won: 13, lost: 11 }), p),
    )
    expect(roundMargin(row({ won: 13, lost: 6.5 }), p)).toBeCloseTo(1)
  })
})

describe('formDelta', () => {
  const team = { vrsPoints: 1600 }
  const even = { rank: 10, points: 1600 }
  it('is 0 without formK', () => {
    expect(
      formDelta([row({ opponentVrs: even })], team, '2026-11-01', '2026-11-21', withBuild({})),
    ).toBe(0)
  })
  it('raises a team that beat equal opponents after the VRS date, lowers one that lost', () => {
    const p = withBuild({ formK: 16 })
    const wins = [
      row({ date: '2026-11-05', opponentVrs: even }),
      row({ date: '2026-11-06', opponentVrs: even }),
    ]
    const losses = wins.map((r) => ({ ...r, won: 5, lost: 13 }))
    expect(formDelta(wins, team, '2026-11-02', '2026-11-21', p)).toBeGreaterThan(0)
    expect(formDelta(losses, team, '2026-11-02', '2026-11-21', p)).toBeLessThan(0)
    // One win against an equal team moves the rating by formK x 0.5.
    expect(formDelta(wins.slice(0, 1), team, '2026-11-02', '2026-11-21', p)).toBeCloseTo(8)
  })
  it('ignores maps up to the VRS date and after asOf (no double counting, no leaks)', () => {
    const p = withBuild({ formK: 16 })
    const outside = [
      row({ date: '2026-10-30', opponentVrs: even }),
      row({ date: '2026-11-02', opponentVrs: even }),
      row({ date: '2026-11-25', opponentVrs: even }),
    ]
    expect(formDelta(outside, team, '2026-11-02', '2026-11-21', p)).toBe(0)
  })
  it('expects less against a weak opponent, so a win there counts little', () => {
    const p = withBuild({ formK: 16 })
    const weak = formDelta(
      [row({ date: '2026-11-05', opponentVrs: { rank: 90, points: 1100 } })],
      team,
      '2026-11-02',
      '2026-11-21',
      p,
    )
    const strong = formDelta(
      [row({ date: '2026-11-05', opponentVrs: { rank: 1, points: 1900 } })],
      team,
      '2026-11-02',
      '2026-11-21',
      p,
    )
    expect(weak).toBeLessThan(strong)
  })
})
