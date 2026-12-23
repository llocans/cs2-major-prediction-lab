/**
 * May a drafted event start (docs/event-blueprint.md, "Start check")? Decided by its last automatic
 * check, not by asking. Pure; the rehearsal and the data checks run after it (start-event.ts).
 */
import type { EventCheck, EventTeams } from '../../data/schemas/index.ts'
import { DAILY_FROM_DAYS, daysTo } from './event-calendar.ts'
import { hasPlaceholderSeeds } from './event-seeding.ts'

/** Oldest check (hours) an event may start on. */
export const FRESH_HOURS = 48

/** What still keeps the event from starting, in plain words; empty: it may start. */
export function startBlockers(
  start: string,
  teams: EventTeams,
  check: EventCheck | undefined,
  now: Date,
): string[] {
  const blockers: string[] = []
  const days = daysTo(start, now)
  if (days > DAILY_FROM_DAYS) {
    blockers.push(
      `too early: it starts in ${days} days, events go live ${DAILY_FROM_DAYS} days before`,
    )
  }
  if (hasPlaceholderSeeds(teams)) blockers.push('its seeds are stand-ins, the real list is not in')
  if (!check) return [...blockers, 'it was never checked against its sources']
  const hours = (now.getTime() - Date.parse(check.checkedAt)) / 3_600_000
  if (hours > FRESH_HOURS) {
    blockers.push(`its last check is ${Math.floor(hours)} hours old (at most ${FRESH_HOURS})`)
  }
  for (const { name, error } of check.sources) {
    if (error) blockers.push(`a source failed in the last check: ${name}`)
  }
  const known = new Set(check.lineups.map((l) => l.teamId))
  for (const { teamId } of teams.participants) {
    if (!known.has(teamId)) blockers.push(`the lineup of ${teamId} is not known`)
  }
  return [...blockers, ...check.problems]
}
