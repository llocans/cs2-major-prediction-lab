/**
 * Backtest of the rating build on the per-map team histories (data/teams/matches/): every map two
 * history teams played against each other is predicted from only what was known the day before:
 * each team's VRS points from the last standings Valve published before the match (opponents' too),
 * its maps of the 90 days before, and its lineup on that day. The map is given (this tests ratings
 * and map offsets, not the veto). Scores each variant: Brier, log loss, favourite won.
 * Writes nothing; downloads VRS standings once into .cache/vrs (`gh api`).
 *
 * Usage: node scripts/backtest.ts [--from YYYY-MM-DD] [--model <version>] [--grid] [--scan]
 * (default: maps from 2026-09-21, so each has a month of history; variants built on params.json,
 * or on <version>; --grid adds a small grid over the recency, online and lineup weights; --scan
 * tries other values of two existing weights, the VRS slope and the map shrinkage, for diagnosis)
 */
import { globSync } from 'node:fs'
import type { MapId } from '../data/schemas/common.ts'
import {
  EventConfig,
  type HistoryMap,
  type ModelParams,
  TeamMatchHistory,
  TeamRegistry,
} from '../data/schemas/index.ts'
import {
  historyMapStrengths,
  lineupSince,
  type RatingBuild,
} from '../engine/ratings/history-strength.ts'
import { mapRd } from '../engine/ratings/map-strength.ts'
import { priorRating } from '../engine/ratings/prior.ts'
import { winProbability } from '../engine/ratings/probability.ts'
import { readJson, repoPath } from './lib/files.ts'
import { loadParams } from './lib/model-versions.ts'
import { globalStandings, standingsDates, vrsLookup } from './lib/vrs.ts'

const args = process.argv.slice(2)
const option = (name: string) => {
  const at = args.indexOf(name)
  return at === -1 ? undefined : args[at + 1]
}
const testFrom = option('--from') ?? '2026-09-21'
const base = loadParams(option('--model'))
const HISTORY_DAYS = 90

const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const pool = readJson(
  repoPath('data/events/pgl-major-singapore-2026/config.json'),
  EventConfig,
).mapPool.map((m) => m.id)
const histories = new Map(
  globSync('data/teams/matches/*.json', { cwd: repoPath() }).map((file) => {
    const history = readJson(repoPath(file), TeamMatchHistory)
    return [history.teamId, history] as const
  }),
)
if (histories.size === 0) throw new Error('No match histories in data/teams/matches/')

// VRS standings by publication date; a match uses the last one published before its day.
const dates = standingsDates('2026')
const lookups = new Map(dates.map((d) => [d, vrsLookup(globalStandings(d))]))
const standingsBefore = (day: string) => {
  const date = dates.filter((d) => d.replaceAll('_', '-') < day).at(-1)
  if (!date) throw new Error(`No VRS standings before ${day}`)
  return lookups.get(date) as ReturnType<typeof vrsLookup>
}
const team = (id: string) => registry.teams.find((t) => t.id === id)
const pointsOf = (day: string, opponent: string, teamId?: string) =>
  standingsBefore(day)(opponent, team(teamId ?? '')?.vrsName, team(teamId ?? '')?.name)

/** The team's maps in the 90 days before `day`, with opponents' VRS as known then. */
function knownBefore(teamId: string, day: string): HistoryMap[] {
  const start = new Date(Date.parse(day) - HISTORY_DAYS * 86_400_000).toISOString().slice(0, 10)
  return (histories.get(teamId)?.maps ?? [])
    .filter((m) => m.date < day && m.date >= start)
    .map(({ opponentVrs: _, ...m }) => {
      const vrs = pointsOf(m.date, m.opponent, m.opponentTeamId)
      return vrs ? { ...m, opponentVrs: vrs } : m
    })
}

// Test maps: both teams have a history; each map once (from the alphabetically first team's side).
interface TestMap {
  day: string
  a: string
  b: string
  map: MapId
  aWon: boolean
}
const tests: TestMap[] = []
for (const [teamId, history] of histories) {
  for (const m of history.maps) {
    if (!m.opponentTeamId || !histories.has(m.opponentTeamId)) continue
    if (teamId > m.opponentTeamId || m.date < testFrom) continue
    tests.push({ day: m.date, a: teamId, b: m.opponentTeamId, map: m.map, aWon: m.won > m.lost })
  }
}

interface Variant {
  name: string
  params: ModelParams
  /** No map offsets at all: rating gap only. */
  flat?: boolean
}
const neutral: RatingBuild = {
  window: { from: '2026-08-21', to: '2026-11-21' },
  opponentStrength: false,
  unrankedPoints: 1000,
  onlineWeight: 1,
  oldLineupWeight: 1,
  coldStartPenalty: 0,
}
const withBuild = (name: string, build: Partial<RatingBuild>): Variant => ({
  name,
  params: { ...base, ratingBuild: { ...neutral, ...build } },
})
const v02 = { maxOpponentRank: 50 }
const variants: Variant[] = [
  {
    name: 'rating gap only (no map offsets)',
    params: { ...base, ratingBuild: neutral },
    flat: true,
  },
  withBuild('v0.2-like: flat counts, top-50 opponents', v02),
  withBuild('flat counts, all opponents', {}),
  withBuild('+ opponent strength', { opponentStrength: true }),
  withBuild('+ recency (half-life 45 d)', { halfLifeDays: 45 }),
  withBuild('+ online weight 0.5', { onlineWeight: 0.5 }),
  withBuild('+ old lineup weight 0.5', { oldLineupWeight: 0.5 }),
  withBuild('all four', {
    opponentStrength: true,
    halfLifeDays: 45,
    onlineWeight: 0.5,
    oldLineupWeight: 0.5,
  }),
]
if (args.includes('--scan')) {
  // Existing weights, for diagnosis only: how steep the VRS gap and how strong the shrinkage.
  for (const perVrsPoint of [0.15, 0.25, 0.35, 0.45, 0.6]) {
    variants.push({
      name: `scan: rating gap only, perVrsPoint ${perVrsPoint}`,
      params: { ...base, prior: { ...base.prior, perVrsPoint }, ratingBuild: neutral },
      flat: true,
    })
    for (const shrinkMaps of [12, 40]) {
      variants.push({
        name: `scan: all four, perVrsPoint ${perVrsPoint}, shrinkMaps ${shrinkMaps}`,
        params: {
          ...base,
          prior: { ...base.prior, perVrsPoint },
          maps: { ...base.maps, shrinkMaps },
          ratingBuild: {
            ...neutral,
            opponentStrength: true,
            halfLifeDays: 45,
            onlineWeight: 0.5,
            oldLineupWeight: 0.5,
          },
        },
      })
    }
  }
}
if (args.includes('--grid')) {
  for (const halfLifeDays of [30, 60, 120]) {
    for (const onlineWeight of [0.5, 0.75, 1]) {
      for (const oldLineupWeight of [0, 0.5, 1]) {
        variants.push(
          withBuild(
            `grid: opp, hl ${halfLifeDays}, online ${onlineWeight}, lineup ${oldLineupWeight}`,
            {
              opponentStrength: true,
              halfLifeDays,
              onlineWeight,
              oldLineupWeight,
            },
          ),
        )
      }
    }
  }
}

function strengthOn(teamId: string, day: string, map: MapId, variant: Variant) {
  const vrs = pointsOf(day, team(teamId)?.vrsName ?? team(teamId)?.name ?? teamId, teamId)
  if (!vrs) return undefined
  const prior = priorRating({ vrsPoints: vrs.points, tier1Series: 1e9 }, variant.params)
  if (variant.flat)
    return { strength: prior.rating, variance: prior.rd ** 2 + mapRd(0, variant.params) ** 2 }
  const asOf = new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10)
  const since = lineupSince(team(teamId)?.roster ?? [], day)
  const offsets = historyMapStrengths(
    knownBefore(teamId, day),
    { vrsPoints: vrs.points },
    asOf,
    since,
    pool,
    variant.params,
  )
  const m = offsets.maps[map] ?? { offset: 0, rd: variant.params.maps.newMapRd, n: 0 }
  return { strength: prior.rating + m.offset, variance: prior.rd ** 2 + m.rd ** 2 }
}

console.log(
  `${tests.length} test maps from ${testFrom} (${histories.size} teams; history: the ${HISTORY_DAYS} days before each map)\n`,
)
console.log(`${'variant'.padEnd(58)} maps   Brier   log loss  favourite won`)
for (const variant of variants) {
  let n = 0
  let brier = 0
  let logLoss = 0
  let hits = 0
  for (const t of tests) {
    const a = strengthOn(t.a, t.day, t.map, variant)
    const b = strengthOn(t.b, t.day, t.map, variant)
    if (!a || !b) continue
    const p = winProbability(a.strength - b.strength, a.variance + b.variance, variant.params.scale)
    const y = t.aWon ? 1 : 0
    n++
    brier += (p - y) ** 2
    logLoss += -Math.log(Math.max(1e-9, y ? p : 1 - p))
    if (p >= 0.5 === t.aWon) hits++
  }
  console.log(
    `${variant.name.padEnd(58)} ${String(n).padStart(4)}  ${(brier / n).toFixed(4)}  ${(logLoss / n).toFixed(4)}    ${((100 * hits) / n).toFixed(1)}%`,
  )
}
console.log('\nBrier and log loss: lower is better (always 50%: Brier 0.2500, log loss 0.6931).')
