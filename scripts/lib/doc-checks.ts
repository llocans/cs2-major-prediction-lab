/**
 * Mechanical doc checks that used to be the weekly checkup's judgment (`cleanup` skill). Pure: callers
 * pass in the files' text. The stable ones run as tests in `npm run check` (`doc-checks.test.ts`);
 * the date check depends on today, so it runs in `scripts/check-docs.ts` for the checkup instead of
 * failing unrelated pull requests.
 */

/** Rows of the first Markdown table after `heading` (cells trimmed), header and divider left out. */
export function tableRows(markdown: string, heading: string): string[][] {
  const lines = markdown.split('\n')
  const start = lines.findIndex((line) => line.trim() === heading)
  if (start === -1) return []
  const rows: string[][] = []
  let inTable = false
  for (const line of lines.slice(start + 1)) {
    if (line.startsWith('#')) break
    if (!line.trim().startsWith('|')) {
      if (inTable) break
      continue
    }
    inTable = true
    rows.push(
      line
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((cell) => cell.trim()),
    )
  }
  // Header and the |---| divider.
  return rows.slice(2)
}

/** Package names in the dependency table of `docs/core/engineering.md` ("react, react-dom"). */
export function listedDependencies(engineeringMd: string): Set<string> {
  return new Set(
    tableRows(engineeringMd, '## Dependencies').flatMap((row) =>
      (row[0] ?? '').split(',').map((name) => name.trim().replaceAll('`', '')),
    ),
  )
}

/** Skill names in the first column of the Skills table of `CLAUDE.md`. */
export function listedSkills(claudeMd: string): Set<string> {
  return new Set(
    tableRows(claudeMd, '## Skills (`.claude/skills/`)').map((row) =>
      (row[0] ?? '').replaceAll('`', ''),
    ),
  )
}

/** Agent names (backticked) in the Subagents paragraph of `CLAUDE.md`. */
export function listedAgents(claudeMd: string): Set<string> {
  const lines = claudeMd.split('\n')
  const start = lines.findIndex((line) => line.trim() === '## Subagents (`.claude/agents/`)')
  if (start === -1) return new Set()
  const end = lines.findIndex((line, i) => i > start && line.startsWith('#'))
  const text = lines.slice(start + 1, end === -1 ? undefined : end).join('\n')
  return new Set([...text.matchAll(/`([a-z][a-z0-9-]*)`/g)].map((m) => m[1] ?? ''))
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * The last calendar date ("Dec 12", "Nov 27") a text names, as YYYY-MM-DD. Dates carry no year: each
 * gets the year of `today`, or the year before when that would put it more than half a year ahead
 * (a December date read in January). Undefined when the text names no date ("Sundays 18:30").
 */
export function lastDate(text: string, today: string): string | undefined {
  const year = Number(today.slice(0, 4))
  const dates = [
    ...text.matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2})\b/g),
  ]
    .map((m) => {
      const month = String(MONTHS.indexOf(m[1] ?? '') + 1).padStart(2, '0')
      const day = String(Number(m[2])).padStart(2, '0')
      const date = `${year}-${month}-${day}`
      const halfYear = 183 * 86_400_000
      return Date.parse(date) - Date.parse(today) > halfYear ? `${year - 1}-${month}-${day}` : date
    })
    .sort()
  return dates.at(-1)
}

/**
 * Routines in the table of `docs/automation.md` whose dates are all in the past: the routine has run
 * for the last time and should be removed or given new dates (and the row with it).
 */
export function pastRoutines(automationMd: string, today: string): string[] {
  return tableRows(
    automationMd,
    '## 2. Claude judgment tasks: Claude cloud scheduled tasks',
  ).flatMap((row) => {
    const [task = '', , when = ''] = row
    const last = lastDate(when, today)
    return last && last < today
      ? [`docs/automation.md: routine "${task}" last ran ${last} ("${when}"): remove or re-date it`]
      : []
  })
}
