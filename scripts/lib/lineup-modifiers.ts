/**
 * The adjustments the fixed lineup rules give (docs/event-blueprint.md, "Lineup changes"), kept in
 * step with an event's lineups. Pure.
 */
import type { EventCheck, Modifier } from '../../data/schemas/index.ts'
import { describeChange } from '../../engine/lineup-rules.ts'

/** Adjustments written by the event check; it replaces and ends only these. */
export const lineupPrefix = (eventId: string, teamId: string) => `lineup-${eventId}-${teamId}-`
/**
 * Lineup news a news run logged before Liquipedia had it. It counts instead of the check's own
 * adjustment until the page shows a change worth as much, then the check's own takes over.
 */
export const lineupNewsPrefix = (eventId: string, teamId: string) =>
  `lineup-news-${eventId}-${teamId}-`

const dayBefore = (day: string) => new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10)

/**
 * The modifiers after a check. A team whose lineup gives points has exactly one active adjustment;
 * an unchanged one keeps its date and wording. One that no longer holds is removed, or, once the
 * event has begun, ended yesterday instead: results since then were judged with it. (A change found in
 * the evening counts at once, for the next prediction; the day's logged results keep what they had.)
 */
export function syncLineupModifiers(
  modifiers: readonly Modifier[],
  eventId: string,
  lineups: EventCheck['lineups'],
  span: { start: string; end: string },
  today: string,
  /**
   * From which day a team's adjustment may count: later than today while the team still plays another
   * event, whose own adjustment must not add up with this one.
   */
  countsFrom: (teamId: string) => string = () => today,
): Modifier[] {
  let next = [...modifiers]
  for (const lineup of lineups) {
    const { teamId } = lineup
    const from = countsFrom(teamId)
    const reason = describeChange(lineup)
    const active = (m: Modifier, prefix: string) => m.id.startsWith(prefix) && m.expires >= today
    const own = next.filter((m) => active(m, lineupPrefix(eventId, teamId)))
    const news = next.filter((m) => active(m, lineupNewsPrefix(eventId, teamId)))
    // News the page does not show yet, and worth more than what it shows, counts instead of it.
    const newsLeads = news.some((m) => m.delta < lineup.delta)
    const due = !newsLeads && lineup.delta !== 0
    const [kept] = due
      ? own.filter(
          (m) =>
            m.delta === lineup.delta &&
            m.reason === reason &&
            (from === today || m.createdAt >= from),
        )
      : []
    const over = new Set([...own.filter((m) => m !== kept), ...(newsLeads ? [] : news)])
    next = next.flatMap((m) => {
      if (!over.has(m)) return [m]
      return today <= span.start || m.createdAt >= today
        ? []
        : [{ ...m, expires: dayBefore(today) }]
    })
    if (!due || kept) continue
    next.push({
      id: `${lineupPrefix(eventId, teamId)}${today}`,
      teamId,
      delta: lineup.delta,
      reason,
      source: lineup.source,
      createdAt: from,
      expires: span.end,
    })
  }
  return next
}
