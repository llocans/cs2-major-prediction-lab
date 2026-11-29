/**
 * Valve's VRS files (github.com/ValveSoftware/counter-strike_regional_standings), read with `gh` and
 * cached in .cache/vrs/. No Claude usage, no scraping.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { repoPath } from './files.ts'

export const VRS_REPO = 'ValveSoftware/counter-strike_regional_standings'

/** A file from Valve's VRS repository, e.g. "live/2026/standings_global_2026_11_02.md". */
export function vrsFile(path: string): string {
  const file = repoPath('.cache/vrs', path.replaceAll('/', '__'))
  if (existsSync(file)) return readFileSync(file, 'utf8')
  const content = execFileSync(
    'gh',
    ['api', `repos/${VRS_REPO}/contents/${path}`, '--jq', '.content'],
    { encoding: 'utf8' },
  )
  const text = Buffer.from(content, 'base64').toString('utf8')
  mkdirSync(repoPath('.cache/vrs'), { recursive: true })
  writeFileSync(file, text)
  return text
}

export interface StandingRow {
  rank: number
  points: number
  name: string
  details: string
}

/** The global standings table: one row per ranked roster, best first. */
export function parseStandings(text: string): StandingRow[] {
  const rows: StandingRow[] = []
  for (const line of text.split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim())
    const rank = Number(cells[1])
    const link = /\]\((details\/[^)]+)\)/.exec(line)?.[1]
    if (!Number.isInteger(rank) || !link) continue
    rows.push({ rank, points: Number(cells[2]), name: cells[3] ?? '', details: link })
  }
  return rows
}

/** The global standings of one date ("YYYY_MM_DD"). */
export function globalStandings(date: string): StandingRow[] {
  return parseStandings(vrsFile(`live/${date.slice(0, 4)}/standings_global_${date}.md`))
}

/** Lower case, letters and digits only: "Natus Vincere" and "natus-vincere" meet. */
export const nameKey = (name: string) => name.toLowerCase().replaceAll(/[^a-z0-9]/g, '')

/**
 * Looks teams up in one standings table by name: the name as given first, then the registry
 * team's VRS name and name. The first (highest) entry wins when an organization has several rosters.
 */
export function vrsLookup(
  rows: readonly StandingRow[],
): (...names: Array<string | undefined>) => { rank: number; points: number } | undefined {
  const byName = new Map<string, StandingRow>()
  for (const row of rows) if (!byName.has(nameKey(row.name))) byName.set(nameKey(row.name), row)
  return (...names) => {
    for (const name of names) {
      const found = name ? byName.get(nameKey(name)) : undefined
      if (found) return { rank: found.rank, points: found.points }
    }
    return undefined
  }
}

/** The standings dates ("YYYY_MM_DD") Valve published in a year. */
export function standingsDates(year: string): string[] {
  const listing = execFileSync(
    'gh',
    ['api', `repos/${VRS_REPO}/contents/live/${year}`, '--jq', '.[].name'],
    { encoding: 'utf8' },
  )
  return listing
    .split('\n')
    .map((name) => /^standings_global_(\d{4}_\d{2}_\d{2})\.md$/.exec(name)?.[1])
    .filter((date): date is string => date !== undefined)
    .sort()
}
