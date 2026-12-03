import { describe, expect, it } from 'vitest'
import { TeamRegistry } from '../../data/schemas/index.ts'
import { liquipediaTeamIds } from './liquipedia-teams.ts'

describe('liquipediaTeamIds', () => {
  it('maps the main Liquipedia name and every alias, case ignored', () => {
    const registry = TeamRegistry.parse({
      schemaVersion: 1,
      teams: [
        {
          id: 'betboom',
          name: 'BetBoom Team',
          liquipedia: 'bb team',
          liquipediaAliases: ['BetBoom'],
        },
        { id: 'liquid', name: 'Team Liquid', liquipedia: 'tl' },
        { id: 'unknown', name: 'No Liquipedia name' },
      ],
    })
    const ids = liquipediaTeamIds(registry)
    expect(ids.get('bb team')).toBe('betboom')
    expect(ids.get('betboom')).toBe('betboom')
    expect(ids.get('tl')).toBe('liquid')
    expect(ids.size).toBe(3)
  })
})
