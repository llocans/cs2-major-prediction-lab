/** An event's seeds from one of Valve's lists (one pool, best rank first), as PGL seeds its events. */
import type { EventTeams, TeamRegistry } from '../../data/schemas/index.ts'
import type { StandingRow } from './vrs.ts'

/** Marks a teams file whose seeds are only stand-ins; `start-event.ts` refuses it. */
export const PLACEHOLDER = 'PLACEHOLDER'

export const hasPlaceholderSeeds = (teams: EventTeams): boolean =>
  teams.source.some((source) => source.name.includes(PLACEHOLDER))

/**
 * The participants with seeds and points from `rows`, best first. The first (highest) entry counts
 * when Valve lists several rosters of one team. Throws when a team is not on the list. Pure.
 */
export function seedFromStandings(
  teams: EventTeams,
  registry: TeamRegistry,
  rows: readonly StandingRow[],
): EventTeams['participants'] {
  const placed = teams.participants.map((participant) => {
    const vrsName = registry.teams.find((t) => t.id === participant.teamId)?.vrsName
    const row = rows.find((r) => r.name === vrsName)
    if (!row) throw new Error(`${participant.teamId}: not on the list as "${vrsName}"`)
    return { participant, row }
  })
  return placed
    .sort((a, b) => a.row.rank - b.row.rank)
    .map(({ participant, row }, i) => ({
      ...participant,
      stageSeed: i + 1,
      vrsPoints: row.points,
    }))
}
