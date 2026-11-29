/**
 * Imports per-map team histories copied interactively from HLTV team matches pages
 * (hltv.org/stats/teams/matches/<id>/<slug>?startDate=<from>&endDate=<to>, read once as is and once
 * with &matchType=Lan to mark LAN maps) into data/teams/matches/<team-id>.json. Opponents get their
 * rank and points from Valve's VRS global standings of the given date (no scraping: `gh api`).
 *
 * Input: a text file of blocks, one per team, newest map first:
 *   #<team-id> <hltv-team-path>
 *   @<event name>
 *   <yymmdd>|<opponent>|<map name>|<won>-<lost>|<L or O>
 * e.g. "#mouz 4494/mouz", "@IEM Beijing 2026", "261108|The MongolZ|Inferno|13-4|L".
 *
 * Usage: node scripts/research/import-match-history.ts <input.txt> <from> <to> <vrs YYYY_MM_DD>
 */
import { readFileSync } from 'node:fs'
import {
  EventConfig,
  type HistoryMap,
  TeamMatchHistory,
  TeamRegistry,
} from '../../data/schemas/index.ts'
import { readJson, repoPath, writeJson } from '../lib/files.ts'
import { globalStandings } from '../lib/vrs.ts'

const [input, from, to, vrsDate] = process.argv.slice(2)
const isDate = (value: string | undefined) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '')
if (!input || !isDate(from) || !isDate(to) || !/^\d{4}_\d{2}_\d{2}$/.test(vrsDate ?? '')) {
  console.error(
    'Usage: node scripts/research/import-match-history.ts <input.txt> <from> <to> <vrs YYYY_MM_DD>',
  )
  process.exit(1)
}
const windowFrom = from as string
const windowTo = to as string
const standingsDate = vrsDate as string

/** Lower case, letters and digits only: "Natus Vincere" and "natus-vincere" meet. */
const key = (name: string) => name.toLowerCase().replaceAll(/[^a-z0-9]/g, '')

const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const teamByName = new Map<string, string>()
for (const team of registry.teams) {
  for (const name of [team.name, team.vrsName, ...team.aliases.map((a) => a.name)]) {
    if (name) teamByName.set(key(name), team.id)
  }
}
// The first (highest) entry wins when an organization has several rosters listed.
const vrsByName = new Map<string, { rank: number; points: number }>()
for (const row of globalStandings(standingsDate)) {
  if (!vrsByName.has(key(row.name))) vrsByName.set(key(row.name), row)
}
const vrsOf = (opponent: string, teamId: string | undefined) => {
  const own = registry.teams.find((t) => t.id === teamId)
  for (const name of [opponent, own?.vrsName, own?.name]) {
    const found = name ? vrsByName.get(key(name)) : undefined
    if (found) return { rank: found.rank, points: found.points }
  }
  return undefined
}

// Map names as HLTV writes them, to map IDs from the event configs' map pools.
const mapIds = new Map<string, string>()
for (const config of ['pgl-major-singapore-2026']) {
  const pool = readJson(repoPath('data/events', config, 'config.json'), EventConfig).mapPool
  for (const map of pool) {
    mapIds.set(key(map.id), map.id)
    mapIds.set(key(map.name), map.id)
  }
}

const today = new Date().toISOString().slice(0, 10)
let teams = 0
const unranked = new Set<string>()
for (const block of readFileSync(input, 'utf8')
  .split(/^#/m)
  .filter((b) => b.trim())) {
  const [head = '', ...lines] = block.trim().split('\n')
  const [teamId, hltvTeam] = head.trim().split(/\s+/)
  if (!teamId || !hltvTeam) throw new Error(`bad team line "#${head}"`)
  if (!registry.teams.some((t) => t.id === teamId)) throw new Error(`${teamId}: not in registry`)
  let event = ''
  const maps: HistoryMap[] = []
  for (const line of lines.map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith('@')) {
      event = line.slice(1).trim()
      continue
    }
    const [day, opponent, mapName, score, where] = line.split('|')
    const date = /^(\d{2})(\d{2})(\d{2})$/.exec(day ?? '')
    const rounds = /^(\d+)-(\d+)$/.exec(score ?? '')
    const map = mapIds.get(key(mapName ?? ''))
    if (!date || !rounds || !opponent || !map || (where !== 'L' && where !== 'O') || !event) {
      throw new Error(`${teamId}: bad row "${line}"`)
    }
    const iso = `20${date[1]}-${date[2]}-${date[3]}`
    if (iso < windowFrom || iso > windowTo) throw new Error(`${teamId}: ${iso} outside the window`)
    const opponentTeamId = teamByName.get(key(opponent))
    const opponentVrs = vrsOf(opponent, opponentTeamId)
    if (!opponentVrs) unranked.add(opponent)
    maps.push({
      date: iso,
      event,
      opponent,
      ...(opponentTeamId ? { opponentTeamId } : {}),
      ...(opponentVrs ? { opponentVrs } : {}),
      map,
      won: Number(rounds[1]),
      lost: Number(rounds[2]),
      lan: where === 'L',
    })
  }
  const url = `https://www.hltv.org/stats/teams/matches/${hltvTeam}?startDate=${windowFrom}&endDate=${windowTo}`
  writeJson(repoPath('data/teams/matches', `${teamId}.json`), TeamMatchHistory, {
    schemaVersion: 1,
    teamId,
    hltvTeam,
    window: { from: windowFrom, to: windowTo },
    vrsStandings: standingsDate.replaceAll('_', '-'),
    maps,
    source: {
      name: `HLTV team matches (${windowFrom} to ${windowTo}; LAN filter)`,
      url,
      retrievedAt: today,
    },
  })
  teams++
  const lan = maps.filter((m) => m.lan).length
  const ranked = maps.filter((m) => m.opponentVrs).length
  console.log(`${teamId.padEnd(14)} ${maps.length} maps, ${lan} LAN, ${ranked} vs VRS-ranked`)
}
console.log(`${teams} teams written. Opponents not in VRS ${standingsDate}: ${unranked.size}`)
