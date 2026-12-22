import { describe, expect, it } from 'vitest'
import { schemaForPath, TeamForm } from '../../data/schemas/index.ts'
import { toRepoRelative } from './files.ts'
import { teamFormPath } from './team-form.ts'

describe('teamFormPath', () => {
  it('keeps the first event where it is and gives every other event its own folder', () => {
    const first = toRepoRelative(teamFormPath('pgl-major-singapore-2026', 'mouz'))
    const next = toRepoRelative(teamFormPath('next-event', 'mouz'))
    expect(first).toBe('data/teams/form/mouz.json')
    expect(next).toBe('data/events/next-event/form/mouz.json')
    expect(schemaForPath(next)).toBe(TeamForm)
  })
})
