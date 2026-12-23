/**
 * Lineups from the two sources scripts may read on their own: Liquipedia pages (who plays at the
 * event) and Valve's ranking files (which five played each match). Pure functions over their text.
 */
import type { TeamRegistry } from '../../data/schemas/index.ts'
import { samePlayer } from '../../engine/lineup-rules.ts'
import { nameKey } from './vrs.ts'
import { findTemplates } from './wikitext.ts'

export interface EventPageTeam {
  /** The team as the event page names it. */
  name: string
  /** Players named for the event; an empty place on the page is simply missing. */
  players: string[]
}

/**
 * The participants on an event page (`TeamParticipants`), with the players who are to play: coaches,
 * substitutes and players marked as not playing are left out, a substitute marked as playing counts.
 */
export function eventPageTeams(text: string): EventPageTeam[] {
  return findTemplates(text, 'TeamParticipants').flatMap((block) =>
    findTemplates(block.raw, 'Opponent').flatMap((opponent) => {
      const name = opponent.positional[0]
      if (!name) return []
      const players = findTemplates(opponent.raw, 'Person')
        .filter(({ named }) => {
          if (/coach|manager|analyst/i.test(named.role ?? '')) return false
          if (named.played === 'false' || named.status === 'former') return false
          const sub = named.role === 'sub' || named.status === 'sub'
          return !sub || named.played === 'true'
        })
        .map((person) => person.positional[0] ?? '')
        .filter((player) => player !== '')
      return [{ name, players }]
    }),
  )
}

/** Start and end date in an event page's infobox. */
export function eventPageDates(text: string): { start?: string; end?: string } {
  const box = findTemplates(text, 'Infobox league')[0]?.named
  const date = (value: string | undefined) => /^\d{4}-\d{2}-\d{2}$/.exec(value ?? '')?.[0]
  const [start, end] = [date(box?.sdate), date(box?.edate)]
  return { ...(start ? { start } : {}), ...(end ? { end } : {}) }
}

/** Players a team page lists as stand-ins for one event ("Stand-in" rows that link to its page). */
export function standInsFor(teamPage: string, eventPage: string): string[] {
  return findTemplates(teamPage, 'Stand-in')
    .filter(({ raw }) => raw.replaceAll('_', ' ').includes(eventPage.replaceAll('_', ' ')))
    .map(({ named }) => named.id ?? '')
    .filter((player) => player !== '')
}

/** Finds the registry team behind a Liquipedia page name ("Team Falcons", "Aurora Gaming"). */
export function teamByPageName(registry: TeamRegistry): (name: string) => string | undefined {
  const ids = new Map<string, string>()
  for (const team of registry.teams) {
    for (const name of [team.liquipediaPage, team.name, ...team.aliases.map((a) => a.name)]) {
      if (name && !ids.has(nameKey(name))) ids.set(nameKey(name), team.id)
    }
  }
  return (name) => ids.get(nameKey(name))
}

/** How many of a team's last matches show which five earned its rating, and how often one must play. */
const LAST_MATCHES = 10
const OFTEN = 3

/**
 * The fives that earned a team's rating: those of its last match up to `until` in one of Valve's
 * detail files, and any that played at least 3 of its last 10 (a regular who missed one event).
 */
export function ratedFives(details: string, until: string): string[][] {
  const fives: string[][] = []
  for (const line of details.split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim())
    const date = cells[3] ?? ''
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > until || !/^[WL]$/.test(cells[5] ?? ''))
      continue
    const five = (cells[12] ?? '').split(',').map((player) => player.trim())
    if (five.length === 5) fives.push(five)
    if (fives.length === LAST_MATCHES) break
  }
  const same = (a: string[], b: string[]) => a.every((p) => b.some((other) => samePlayer(p, other)))
  const result: string[][] = []
  for (const [i, five] of fives.entries()) {
    if (result.some((known) => same(known, five))) continue
    if (i === 0 || fives.filter((other) => same(other, five)).length >= OFTEN) result.push(five)
  }
  return result
}
