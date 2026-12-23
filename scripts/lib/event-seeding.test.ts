import { describe, expect, it } from 'vitest'
import type { EventTeams, TeamRegistry } from '../../data/schemas/index.ts'
import { hasPlaceholderSeeds, seedFromStandings } from './event-seeding.ts'

const registry: TeamRegistry = {
  schemaVersion: 1,
  teams: [
    { id: 'furia', name: 'FURIA', vrsName: 'FURIA', aliases: [], roster: [] },
    { id: 'betclic-apogee', name: 'Betclic Apogee', vrsName: 'Betclic', aliases: [], roster: [] },
  ],
}
const source = { name: 'Valve list; PLACEHOLDER seeds', retrievedAt: '2026-12-23' }
const teams: EventTeams = {
  schemaVersion: 1,
  eventId: 'next',
  participants: [
    { teamId: 'betclic-apogee', displayName: 'Betclic', entryStage: 'groups', stageSeed: 1 },
    { teamId: 'furia', displayName: 'FURIA', entryStage: 'groups', stageSeed: 2 },
  ],
  source: [source],
}
const row = (rank: number, name: string, points: number) => ({ rank, name, points, details: '' })

describe('seedFromStandings', () => {
  it('seeds by rank with the list’s points, the best roster of a team first', () => {
    const rows = [row(2, 'FURIA', 1938), row(40, 'Betclic', 1255), row(90, 'Betclic', 900)]
    expect(
      seedFromStandings(teams, registry, rows).map((p) => [p.teamId, p.stageSeed, p.vrsPoints]),
    ).toEqual([
      ['furia', 1, 1938],
      ['betclic-apogee', 2, 1255],
    ])
  })
  it('stops when a team is not on the list', () => {
    expect(() => seedFromStandings(teams, registry, [row(2, 'FURIA', 1938)])).toThrow(
      /betclic-apogee: not on the list as "Betclic"/,
    )
  })
})

describe('hasPlaceholderSeeds', () => {
  it('reads the mark in the sources', () => {
    expect(hasPlaceholderSeeds(teams)).toBe(true)
    expect(hasPlaceholderSeeds({ ...teams, source: [{ ...source, name: 'Valve list' }] })).toBe(
      false,
    )
  })
})
