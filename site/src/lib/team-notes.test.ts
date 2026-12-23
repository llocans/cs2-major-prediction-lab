import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { teamNotes } from './team-notes.ts'

const note = `# Test (id: test)

## Lineup
- Event lineup: one, two; coach boss [HLTV-E]

## Key players
- HLTV Rating 3.0, 2026-08-21 to 2026-11-21, vs HLTV top 50 (rating/maps): huNter- 1.21/105, KaiR0N- 0.90/6, late 0.85/17 (Gone: no maps with the team) [HLTV-P]

## Sources
- [HLTV-P] HLTV team player stats, https://example.com (retrieved 2026-11-21)
- [HLTV-E] HLTV event page, https://example.com (retrieved 2026-11-22)
`

describe('teamNotes', () => {
  it('reads the coach and the player ratings with their dates', () => {
    expect(teamNotes(note)).toEqual({
      coach: 'boss',
      coachDate: '2026-11-22',
      ratings: {
        from: '2026-08-21',
        to: '2026-11-21',
        filter: 'vs HLTV top 50',
        retrievedAt: '2026-11-21',
        players: [
          { player: 'huNter-', rating: 1.21, maps: 105 },
          { player: 'KaiR0N-', rating: 0.9, maps: 6 },
          { player: 'late', rating: 0.85, maps: 17 },
        ],
      },
    })
  })

  it('takes the coach from the confirmed line or the Liquipedia squad', () => {
    expect(
      teamNotes('- Event lineup and coach (gla1ve) confirmed on the HLTV event page [HLTV-E]')
        .coach,
    ).toBe('gla1ve')
    expect(
      teamNotes('- Liquipedia squad: a (since 2024-01-01); coach Redka (since 2025-06-26) [LP]')
        .coach,
    ).toBe('Redka')
  })

  it('leaves out what a note does not say', () => {
    expect(teamNotes('# Empty')).toEqual({})
  })

  it('reads a coach from every team note, and five or so players once their ratings were read', () => {
    const dir = new URL('../../../data/teams/', import.meta.url)
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
      const note = readFileSync(new URL(file, dir), 'utf8')
      const read = teamNotes(note)
      expect(read.coach, file).toBeTruthy()
      // A new team's lean note (team-files.ts) says so until its HLTV player page is read.
      if (note.includes('## Key players\n- pending')) continue
      expect(read.ratings?.players.length ?? 0, file).toBeGreaterThanOrEqual(4)
      expect(read.ratings?.players.length ?? 0, file).toBeLessThanOrEqual(6)
    }
  })
})
