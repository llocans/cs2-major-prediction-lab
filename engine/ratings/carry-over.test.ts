import { describe, expect, it } from 'vitest'
import type { Ratings } from '../../data/schemas/model.ts'
import { carriedRating } from './carry-over.ts'

const source: Ratings = {
  schemaVersion: 1,
  asOf: '2026-12-13T15:02:04.183Z',
  reason: 'made up',
  applied: ['m1'],
  teams: {
    a: {
      rating: 1650.5,
      rd: 48.2,
      maps: { nuke: { offset: 12, rd: 40, n: 9 } },
      sources: [{ name: 'prior', retrievedAt: '2026-11-21' }],
    },
  },
}

describe('carriedRating', () => {
  it('keeps the rating, uncertainty and maps, and says where they came from', () => {
    const { sources, ...rating } = carriedRating(source, '0.4', 'a') ?? { sources: [] }
    const { sources: _, ...before } = source.teams.a ?? { sources: [] }
    expect(rating).toEqual(before)
    expect(sources.at(-1)).toEqual({
      name: 'Carried over from rating set 0.4, 2026-12-13',
      retrievedAt: '2026-12-13',
    })
  })

  it('gives nothing for a team that was never rated', () => {
    expect(carriedRating(source, '0.4', 'new-team')).toBeUndefined()
  })
})
