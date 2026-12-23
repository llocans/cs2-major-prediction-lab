/**
 * Derives each event team's recent form from Valve's VRS match tables (no Claude usage, no scraping).
 * Writes data/events/<event-id>/form/<team-id>.json (the first event: data/teams/form/, see
 * scripts/lib/team-form.ts; a drafted event: data/drafts/<event-id>/form/).
 * Usage: node scripts/research/vrs-form.ts <event-id> <standings-date YYYY_MM_DD>
 */
import { EventTeams, TeamForm, TeamRegistry } from '../../data/schemas/index.ts'
import { eventDir } from '../lib/event-dir.ts'
import { readJson, repoPath, writeJson } from '../lib/files.ts'
import { teamFormPath } from '../lib/team-form.ts'
import { globalStandings, type StandingRow, VRS_REPO, vrsFile } from '../lib/vrs.ts'

const [eventId, standingsDate] = process.argv.slice(2)
if (!eventId || !standingsDate || !/^\d{4}_\d{2}_\d{2}$/.test(standingsDate)) {
  console.error('Usage: node scripts/research/vrs-form.ts <event-id> <YYYY_MM_DD>')
  process.exit(1)
}

const year = standingsDate.slice(0, 4)
const asOf = standingsDate.replaceAll('_', '-')
const cached = vrsFile

interface SeriesRow {
  date: string
  opponent: string
  result: 'W' | 'L'
  roster: string[]
}

function parseDetails(text: string): SeriesRow[] {
  const table = text.split('<span id="table2">')[0] ?? ''
  const rows: SeriesRow[] = []
  for (const line of table.split('\n')) {
    const cells = line.split('|').map((cell) => cell.trim())
    const date = cells[3] ?? ''
    const result = cells[5]
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (result !== 'W' && result !== 'L')) continue
    rows.push({
      date,
      opponent: cells[4] ?? '',
      result,
      roster: (cells[12] ?? '')
        .split(',')
        .map((player) => player.trim())
        .filter(Boolean),
    })
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date))
}

const standings = globalStandings(standingsDate)
// The first (highest) entry wins when an organization has several rosters listed.
const byName = new Map<string, StandingRow>()
for (const row of standings) if (!byName.has(row.name)) byName.set(row.name, row)
const rankOf = (name: string) => byName.get(name)?.rank

const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const eventTeams = readJson(`${eventDir(eventId)}/teams.json`, EventTeams)
const cutoff90 = new Date(Date.parse(asOf) - 90 * 86_400_000).toISOString().slice(0, 10)

for (const participant of eventTeams.participants) {
  const team = registry.teams.find((t) => t.id === participant.teamId)
  const vrsName = team?.vrsName
  const row = vrsName ? byName.get(vrsName) : undefined
  if (!row) {
    console.error(`${participant.teamId}: not found in VRS standings as "${vrsName}", skipped`)
    continue
  }
  const series = parseDetails(cached(`live/${year}/${row.details}`))
  const count = (rows: SeriesRow[]) => ({
    won: rows.filter((r) => r.result === 'W').length,
    lost: rows.filter((r) => r.result === 'L').length,
  })
  const form: TeamForm = {
    schemaVersion: 1,
    teamId: participant.teamId,
    asOf,
    vrs: { rank: row.rank, points: row.points },
    roster: series[0]?.roster ?? [],
    summary: {
      last90Days: count(series.filter((r) => r.date >= cutoff90)),
      vsTop30: count(series.filter((r) => (rankOf(r.opponent) ?? 999) <= 30)),
      tier1Series: series.filter((r) => (rankOf(r.opponent) ?? 999) <= 50).length,
    },
    recent: series.slice(0, 20).map((r) => {
      const opponentRank = rankOf(r.opponent)
      return opponentRank === undefined
        ? { date: r.date, opponent: r.opponent, result: r.result }
        : { date: r.date, opponent: r.opponent, opponentRank, result: r.result }
    }),
    source: {
      name: `Valve VRS ${asOf}: ${row.details}`,
      url: `https://github.com/${VRS_REPO}/blob/main/live/${year}/${row.details}`,
      retrievedAt: new Date().toISOString().slice(0, 10),
    },
  }
  writeJson(teamFormPath(eventId, participant.teamId), TeamForm, form)
  const s = form.summary
  console.log(
    `${participant.teamId.padEnd(18)} #${row.rank} ${row.points}  90d ${s.last90Days.won}-${s.last90Days.lost}  top30 ${s.vsTop30.won}-${s.vsTop30.lost}  tier1 ${s.tier1Series}`,
  )
}
