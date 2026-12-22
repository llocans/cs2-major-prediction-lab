/**
 * Match IDs. A rating set remembers the results it has applied by ID, so two events must never share
 * one: stage ids and pairings do repeat between events.
 */

/** What starts every match ID of an event: its config's `matchIdPrefix`, else `<event id>/`. */
export function matchIdPrefix(config: { id: string; matchIdPrefix?: string | undefined }): string {
  return config.matchIdPrefix ?? `${config.id}/`
}

/** A match's ID; the order of the two teams does not matter. */
export function matchId(
  prefix: string,
  match: { stageId: string; round: number; teamA: string; teamB: string; thirdPlace?: boolean },
): string {
  const pair = [match.teamA, match.teamB].sort().join('-')
  return `${prefix}${match.stageId}-r${match.round}-${pair}${match.thirdPlace ? '-third' : ''}`
}
