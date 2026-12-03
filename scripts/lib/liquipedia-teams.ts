import type { TeamRegistry } from '../../data/schemas/index.ts'

/**
 * Liquipedia team names (lower case) → our team IDs: each team's `liquipedia` name plus its
 * `liquipediaAliases`. Liquipedia editors may write one team under several template names on the
 * same page (BetBoom as `bb team` and `betboom`, 2026-12-03).
 */
export function liquipediaTeamIds(registry: TeamRegistry): Map<string, string> {
  const ids = new Map<string, string>()
  for (const team of registry.teams) {
    for (const name of [team.liquipedia, ...(team.liquipediaAliases ?? [])]) {
      if (name) ids.set(name.toLowerCase(), team.id)
    }
  }
  return ids
}
