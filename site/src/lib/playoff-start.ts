import type { PlayoffTeamOutlook, Snapshot } from '../../../data/schemas/snapshot.ts'

/**
 * Each team's playoff odds as frozen before the first playoff round: the stage's round 1 snapshot,
 * saved when the seeds were set and never edited. Undefined until that snapshot exists.
 */
export function playoffStart(
  snapshots: readonly Snapshot[],
  stageId: string,
): Map<string, PlayoffTeamOutlook> | undefined {
  const first = snapshots.find((s) => s.stageId === stageId && s.beforeRound === 1)
  if (!first?.playoffTeams || first.playoffTeams.length === 0) return undefined
  return new Map(first.playoffTeams.map((t) => [t.teamId, t]))
}

/** Whole percentage points a chance moved, from the rounded numbers the page shows. */
export const pointChange = (value: number, start: number) =>
  Math.round(value * 100) - Math.round(start * 100)
