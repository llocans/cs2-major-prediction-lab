import { describe, expect, it } from 'vitest'
import type { PlayoffTeamOutlook, Snapshot } from '../../../data/schemas/snapshot.ts'
import { playoffStart, pointChange } from './playoff-start.ts'

const outlook = (teamId: string, pTitle: number) =>
  ({ teamId, pSemifinal: 0.5, pFinal: 0.3, pTitle, reason: '' }) as PlayoffTeamOutlook
const snap = (stageId: string, beforeRound: number, playoffTeams?: PlayoffTeamOutlook[]) =>
  ({
    stageId,
    beforeRound,
    teams: [],
    ...(playoffTeams ? { playoffTeams } : {}),
  }) as unknown as Snapshot

describe('playoffStart', () => {
  it("reads the stage's round 1 snapshot, not a later round or another stage", () => {
    const start = playoffStart(
      [
        snap('stage-3', 1, [outlook('a', 0.9)]),
        snap('playoffs', 2, [outlook('a', 0.5)]),
        snap('playoffs', 1, [outlook('a', 0.2), outlook('b', 0.1)]),
      ],
      'playoffs',
    )
    expect(start?.get('a')?.pTitle).toBe(0.2)
    expect(start?.get('b')?.pTitle).toBe(0.1)
  })

  it('is undefined before the playoffs are seeded', () => {
    expect(playoffStart([snap('stage-3', 1)], 'playoffs')).toBeUndefined()
    expect(playoffStart([snap('playoffs', 1)], 'playoffs')).toBeUndefined()
  })
})

describe('pointChange', () => {
  it('compares the rounded percentages the page shows', () => {
    expect(pointChange(0.414, 0.336)).toBe(7)
    expect(pointChange(0.2, 0.254)).toBe(-5)
    // 33.6% and 34.4% both show as 34%, so no change is shown.
    expect(pointChange(0.344, 0.336)).toBe(0)
  })
})
