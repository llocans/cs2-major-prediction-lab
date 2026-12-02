/**
 * Collects past Pinnacle closing lines from OddsPapi, one group of dates per run, as the tuning
 * target for after the event (docs/roadmap.md, "Closing lines as the tuning target"). The range is
 * split into 7-day windows; each window lists every CS2 fixture (1 request of the free plan's
 * allowance), and settled fixtures whose two teams are both in data/teams/registry.json get their
 * price history (free of quota, about 6 s apart). By date, not by tournament: OddsPapi files past
 * seasons under older recurring ids and re-lists events (ESL Pro League 2026: 2392, not 400108).
 * The closing line is the last price before the start, margin removed: Pinnacle, else the SharpXch
 * exchange (each line names its book).
 *
 * Writes .cache/closing-lines/lines.json (git-ignored: the repo is public and OddsPapi's terms
 * forbid redistributing its data as a standalone product). Saved after every fixture and
 * resumable: a fixture already in the file is not fetched again. Only margin-free probabilities
 * are kept, never raw prices.
 *
 * Usage: node --env-file-if-exists=.env scripts/research/closing-lines.ts <from YYYY-MM-DD> <to YYYY-MM-DD>
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { TeamRegistry } from '../../data/schemas/index.ts'
import { readJson, repoPath } from '../lib/files.ts'
import {
  closingLineByBook,
  matchTeam,
  OddsPapiHistorical,
  type TeamNames,
} from '../lib/market-odds.ts'
import { oddsPapiGet } from '../lib/oddspapi.ts'

const BOOKS = ['pinnacle', 'sharpxch'] as const
const MARKET = { marketId: '171', outcomes: ['171', '172'] as [string, string] }
const DAY = 86_400_000
const WINDOW_DAYS = 7

const Line = z.object({
  fixtureId: z.string(),
  tournament: z.string(),
  start: z.string(),
  names: z.tuple([z.string(), z.string()]),
  /** Registry ids of participant 1 and 2. */
  teams: z.tuple([z.string(), z.string()]),
  /** Margin-free probability that participant 1 wins; null: no closing line on either book. */
  p1: z.number().min(0).max(1).nullable(),
  book: z.string().nullable(),
  observedAt: z.string().nullable(),
})
const CacheFile = z.object({
  source: z.string(),
  updatedAt: z.string(),
  /** Date windows already listed in full ("from/to"), so a rerun skips their request. */
  windows: z.array(z.string()),
  lines: z.array(Line),
})
type CacheFile = z.infer<typeof CacheFile>

/** One fixture of a date-window listing (only the fields used here). */
const Listed = z.object({
  fixtureId: z.string(),
  tournamentName: z.string().optional().default(''),
  participant1Name: z.string(),
  participant2Name: z.string(),
  startTime: z.string(),
  trueStartTime: z.string().nullable().optional(),
  statusId: z.number(),
})

const [from, to] = process.argv.slice(2)
const isDate = (s: string | undefined): s is string => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '')
if (!isDate(from) || !isDate(to) || from >= to) {
  console.error(
    'Usage: node --env-file-if-exists=.env scripts/research/closing-lines.ts <from YYYY-MM-DD> <to YYYY-MM-DD>',
  )
  process.exit(1)
}

const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const teamNames: TeamNames[] = registry.teams.map((t) => ({
  id: t.id,
  names: [
    t.id,
    t.name,
    t.vrsName,
    t.liquipediaPage,
    t.shortName?.name,
    ...t.aliases.map((a) => a.name),
  ].filter((n): n is string => typeof n === 'string' && n.length > 0),
}))

const dir = repoPath('.cache/closing-lines')
mkdirSync(dir, { recursive: true })
const path = `${dir}/lines.json`
const cache: CacheFile = existsSync(path)
  ? CacheFile.parse(JSON.parse(readFileSync(path, 'utf8')))
  : {
      source:
        'OddsPapi /v4/fixtures (sportId 17, by date) + /v4/historical-odds, market 171 (https://oddspapi.io/docs)',
      updatedAt: '',
      windows: [],
      lines: [],
    }
const save = () => {
  cache.updatedAt = new Date().toISOString()
  writeFileSync(path, `${JSON.stringify(CacheFile.parse(cache), null, 2)}\n`)
}
const saved = new Set(cache.lines.map((l) => l.fixtureId))
let added = 0
let skippedTeams = 0

for (
  let t = Date.parse(`${from}T00:00:00Z`);
  t < Date.parse(`${to}T00:00:00Z`);
  t += WINDOW_DAYS * DAY
) {
  const start = new Date(t).toISOString().slice(0, 10)
  const end = new Date(Math.min(t + WINDOW_DAYS * DAY, Date.parse(`${to}T00:00:00Z`)))
    .toISOString()
    .slice(0, 10)
  const window = `${start}/${end}`
  if (cache.windows.includes(window)) {
    console.log(`${window}: listed before, skipped`)
    continue
  }
  let listed: z.infer<typeof Listed>[]
  try {
    const raw = await oddsPapiGet('fixtures', {
      sportId: '17',
      from: `${start}T00:00:00Z`,
      to: `${end}T00:00:00Z`,
    })
    listed = (Array.isArray(raw) ? raw : []).flatMap((item) => {
      const parsed = Listed.safeParse(item)
      return parsed.success ? [parsed.data] : []
    })
  } catch (error) {
    console.log(`${window}: ${String(error).slice(0, 120)} (retry next run)`)
    continue
  }
  const todo = listed
    .filter((f) => f.statusId === 2 && !saved.has(f.fixtureId))
    .flatMap((f) => {
      const a = matchTeam(f.participant1Name, teamNames)
      const b = matchTeam(f.participant2Name, teamNames)
      if (!a || !b) {
        skippedTeams++
        return []
      }
      return [{ fixture: f, teams: [a, b] as [string, string] }]
    })
  console.log(`${window}: ${listed.length} fixtures, ${todo.length} settled between registry teams`)
  let complete = true
  for (const { fixture, teams } of todo) {
    const kickoff = fixture.trueStartTime ?? fixture.startTime
    try {
      // OddsPapi answers 404 "No historical odds found" for a match it never priced: a final
      // answer, saved as a match without a line (other errors are retried next run).
      const json = await oddsPapiGet('historical-odds', {
        fixtureId: fixture.fixtureId,
        bookmakers: BOOKS.join(','),
      }).catch((error: unknown) => {
        if (/HTTP 404 .*No historical odds/.test(String(error))) return undefined
        throw error
      })
      const line =
        json === undefined
          ? undefined
          : closingLineByBook(OddsPapiHistorical.parse(json), MARKET, kickoff, BOOKS)
      cache.lines.push({
        fixtureId: fixture.fixtureId,
        tournament: fixture.tournamentName,
        start: kickoff,
        names: [fixture.participant1Name, fixture.participant2Name],
        teams,
        p1: line ? Math.round(line.p1 * 10_000) / 10_000 : null,
        book: line?.book ?? null,
        observedAt: line?.observedAt ?? null,
      })
      saved.add(fixture.fixtureId)
      added++
      save()
    } catch (error) {
      // One fixture failing never stops the group; the window is listed again next run.
      complete = false
      console.log(`  ${fixture.fixtureId}: ${String(error).slice(0, 120)} (retry next run)`)
    }
  }
  if (complete) cache.windows.push(window)
  save()
}

const priced = cache.lines.filter((l) => l.p1 !== null)
console.log(
  `\nAdded ${added}. In the file: ${cache.lines.length} matches, ${priced.length} with a closing line (${priced.filter((l) => l.book === 'pinnacle').length} Pinnacle). Skipped ${skippedTeams} settled fixtures with a team outside the registry.`,
)
