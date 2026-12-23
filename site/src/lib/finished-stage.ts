import type { SwissStage } from '../../../data/schemas/event-config.ts'
import type { Snapshot, TeamOutlook } from '../../../data/schemas/snapshot.ts'
import { swissStandings } from '../../../engine/swiss/standings.ts'
import type { SwissMatch, SwissRules } from '../../../engine/swiss/types.ts'

/**
 * A finished Swiss stage's final table from its real results (every team has advanced or is out),
 * so the page needs no simulation. Undefined while any team is still playing.
 */
export function finalOutlook(
  seeds: readonly string[],
  played: readonly SwissMatch[],
  rules: SwissRules,
): TeamOutlook[] | undefined {
  const standings = swissStandings(seeds, played, rules)
  if (standings.length === 0 || standings.some((s) => s.status === 'active')) return undefined
  return standings.map((s) => {
    const advanced = s.status === 'advanced'
    return {
      teamId: s.teamId,
      record: `${s.wins}-${s.losses}`,
      p30: advanced && s.losses === 0 ? 1 : 0,
      pAdvance: advanced ? 1 : 0,
      p03: !advanced && s.wins === 0 ? 1 : 0,
      pEliminated: advanced ? 0 : 1,
      confidence: 'high',
      reason: advanced ? 'advanced' : 'eliminated',
    }
  })
}

/**
 * Each team's chances as frozen before the stage's first match: its round 1 snapshot, saved then and
 * never edited. Undefined when none was saved.
 */
export function stageStart(
  snapshots: readonly Snapshot[],
  stage: Pick<SwissStage, 'id'>,
): Map<string, TeamOutlook> | undefined {
  const first = snapshots.find((s) => s.stageId === stage.id && s.beforeRound === 1)
  if (!first || first.teams.length === 0) return undefined
  return new Map(first.teams.map((t) => [t.teamId, t]))
}

export interface FinishedRow {
  teamId: string
  /** "3-1 advanced" */
  finished: string
  p30: number | undefined
  p03: number | undefined
  pAdvance: number | undefined
}

/** A finished stage's table: what was said before it, likeliest to advance first, and what happened. */
export function finishedRows(
  final: readonly TeamOutlook[],
  start: ReadonlyMap<string, TeamOutlook>,
): FinishedRow[] {
  return final
    .map((team) => {
      const before = start.get(team.teamId)
      return {
        teamId: team.teamId,
        finished: `${team.record} ${team.reason}`,
        p30: before?.p30,
        p03: before?.p03,
        pAdvance: before?.pAdvance,
      }
    })
    .sort((a, b) => (b.pAdvance ?? -1) - (a.pAdvance ?? -1) || (b.p30 ?? -1) - (a.p30 ?? -1))
}
