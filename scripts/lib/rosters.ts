/**
 * Dated rosters from Liquipedia team pages: the `Squad` templates of a page's wikitext, as registry
 * entries. Pure; used by research/liquipedia-rosters.ts and the event check.
 */
import type { RosterEntry } from '../../data/schemas/index.ts'
import type { WikiPage } from './liquipedia.ts'
import { findTemplates } from './wikitext.ts'

/** Players who left before this day are not kept (recent predictions point to who played). */
export const ROSTER_SINCE = '2026-01-01'

const DATE = /\d{4}-\d{2}-(?:\d{2}|\?\?)/

/** First date in a Liquipedia value. "2026-07-??" (month only) becomes the 1st, flagged approximate. */
function firstDate(value: string | undefined): { date: string; approximate: boolean } | undefined {
  const found = DATE.exec(value ?? '')?.[0]
  if (!found) return undefined
  return found.endsWith('??')
    ? { date: `${found.slice(0, 8)}01`, approximate: true }
    : { date: found, approximate: false }
}

function roleOf(role: string | undefined): RosterEntry['role'] | undefined {
  const value = (role ?? '').toLowerCase()
  if (value === '' || value.includes('loan')) return 'player'
  // A player on trial (Nemiga's robo) plays, but has not joined.
  if (value.includes('stand-in') || value.includes('trial')) return 'stand-in'
  if (value.includes('coach')) return 'coach'
  return undefined // analysts, managers, etc.
}

/** The current squad plus anyone who left or was benched since `since`, dated and sourced. */
export function rosterFrom(page: WikiPage, since: string): RosterEntry[] {
  const source = {
    name: `Liquipedia: ${page.title} (rev ${page.revid})`,
    url: `https://liquipedia.net/counterstrike/${page.title.replaceAll(' ', '_')}`,
    retrievedAt: new Date().toISOString().slice(0, 10),
    license: 'CC-BY-SA 3.0',
  }
  const entries: RosterEntry[] = []
  for (const squad of findTemplates(page.text, 'Squad')) {
    const status = squad.named.status ?? 'active'
    for (const person of findTemplates(squad.raw, 'Person')) {
      const player = person.named.id
      const role = roleOf(person.named.role)
      const joined = firstDate(person.named.joindate)
      if (!player || !role || !joined) continue
      const left =
        status === 'active'
          ? undefined
          : (firstDate(person.named.inactivedate) ?? firstDate(person.named.leavedate))
      if (status !== 'active' && (!left || left.date < since)) continue
      const entry: RosterEntry = { player, role, from: joined.date, source }
      if (left) entry.to = left.date
      if (joined.approximate || left?.approximate) entry.approximate = true
      entries.push(entry)
    }
  }
  return entries
}

/** True when two rosters say the same, whatever page revision each was read from. */
export function sameRoster(a: readonly RosterEntry[], b: readonly RosterEntry[]): boolean {
  const facts = (roster: readonly RosterEntry[]) =>
    roster.map(({ source: _, ...entry }) => JSON.stringify(entry, Object.keys(entry).sort())).sort()
  return facts(a).join() === facts(b).join()
}
