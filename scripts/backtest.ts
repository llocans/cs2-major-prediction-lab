/**
 * Backtest of the rating build on the per-map team histories (data/teams/matches/, the first data window): every map two
 * history teams played against each other is predicted from only what was known the day before:
 * each team's VRS points from the last standings Valve published before the match (opponents' too),
 * its maps of the 90 days before, and its lineup on that day. The map is given (this tests ratings
 * and map offsets, not the veto). Scores each variant: Brier, log loss, favourite won.
 * Writes nothing; downloads VRS standings once into .cache/vrs (`gh api`).
 *
 * Usage: node scripts/backtest.ts [--from YYYY-MM-DD] [--model <version>] [--series] [--grid] [--scan]
 *        [--start-from YYYY_MM_DD]
 * --series scores whole series with the veto (see `scoreSeries`) instead of single maps; --v04
 * runs the v0.4 candidates (round margins, form since the VRS date, VRS slope) instead of the defaults.
 * --start-from YYYY_MM_DD compares ways to start an event's ratings instead: carried on from that VRS
 * list with every result since, against the newest list before each match (docs/model.md).
 * (default: maps from 2026-09-21, so each has a month of history; variants built on params.json,
 * or on <version>; --grid adds a small grid over the recency, online and lineup weights; --scan
 * tries other values of two existing weights, the VRS slope and the map shrinkage, for diagnosis)
 */
import { globSync } from 'node:fs'
import type { MapId, MatchFormat } from '../data/schemas/common.ts'
import {
  EventConfig,
  type HistoryMap,
  type ModelParams,
  type Ratings,
  TeamMatchHistory,
  type TeamRating,
  TeamRegistry,
} from '../data/schemas/index.ts'
import { buildMatchModel } from '../engine/match-model.ts'
import {
  formDelta,
  historyMapStrengths,
  lineupSince,
  type RatingBuild,
} from '../engine/ratings/history-strength.ts'
import { priorRating } from '../engine/ratings/prior.ts'
import { winProbability } from '../engine/ratings/probability.ts'
import { seriesWinChance } from '../engine/series.ts'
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
const eventConfig = readJson(
  repoPath('data/events/pgl-major-singapore-2026/config.json'),
  EventConfig,
)
const pool = eventConfig.mapPool.map((m) => m.id)
const vetoRules = eventConfig.veto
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
const standingsDateBefore = (day: string) => {
  const date = dates.filter((d) => d.replaceAll('_', '-') < day).at(-1)
  if (!date) throw new Error(`No VRS standings before ${day}`)
  return date
}
const standingsBefore = (day: string) =>
  lookups.get(standingsDateBefore(day)) as ReturnType<typeof vrsLookup>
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
  /** Start from this VRS list (YYYY_MM_DD) and carry on from there, not from the newest list. */
  startFrom?: string
}
const neutral: RatingBuild = {
  window: { from: '2026-08-21', to: '2026-11-21' },
  opponentStrength: false,
  unrankedPoints: 500,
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
if (args.includes('--v04')) {
  // v0.4 candidates: v0.3's build plus round margins, form since the VRS date, a flatter VRS gap.
  const v03 = {
    opponentStrength: true,
    halfLifeDays: 45,
    onlineWeight: 0.5,
    oldLineupWeight: 0.5,
    unrankedPoints: 500,
  }
  const at = (name: string, perVrsPoint: number, build: Partial<RatingBuild>, flat = false) => ({
    name,
    params: {
      ...base,
      prior: { ...base.prior, perVrsPoint },
      ratingBuild: { ...neutral, ...v03, ...build },
    },
    ...(flat ? { flat: true } : {}),
  })
  variants.length = 0
  variants.push(withBuild('v0.2-like: flat counts, top-50 opponents', v02))
  for (const slope of [0.6, 0.54, 0.5, 0.4, 0.3]) {
    variants.push(at(`slope ${slope}: v0.3 build`, slope, {}))
    variants.push(at(`slope ${slope}: + round margins`, slope, { roundMargin: true }))
    for (const formK of [8, 16, 24, 32]) {
      variants.push(at(`slope ${slope}: + form k ${formK}`, slope, { formK }))
      variants.push(
        at(`slope ${slope}: + form k ${formK}, margins`, slope, { formK, roundMargin: true }),
      )
      variants.push(at(`slope ${slope}: no offsets, form k ${formK}`, slope, { formK }, true))
    }
    variants.push(at(`slope ${slope}: no offsets, no form`, slope, {}, true))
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

const startFrom = option('--start-from')
if (startFrom) {
  if (!lookups.has(startFrom)) throw new Error(`No VRS standings of ${startFrom}`)
  if (startFrom.replaceAll('_', '-') >= testFrom) {
    throw new Error(`--start-from ${startFrom} must be before the first test day (${testFrom})`)
  }
  const { formK: _, ...noForm } = { ...neutral, ...base.ratingBuild }
  variants.length = 0
  variants.push({ name: 'newest list only', params: { ...base, ratingBuild: noForm } })
  for (const formK of [16, 24]) {
    const params = { ...base, ratingBuild: { ...noForm, formK } }
    variants.push({ name: `newest list + results since, k ${formK}`, params })
    variants.push({ name: `carried on from ${startFrom}, k ${formK}`, params, startFrom })
  }
}

/** A team's rating on `day` for a variant: VRS prior plus map offsets from the 90 days before. */
function teamRating(teamId: string, day: string, variant: Variant): TeamRating | undefined {
  const names = [team(teamId)?.vrsName ?? team(teamId)?.name ?? teamId, team(teamId)?.name]
  const start = variant.startFrom ?? standingsDateBefore(day)
  const vrs = lookups.get(start)?.(...names)
  if (!vrs) return undefined
  const prior = priorRating({ vrsPoints: vrs.points, tier1Series: 1e9 }, variant.params)
  const sources = [{ name: 'backtest', retrievedAt: day }]
  const asOf = new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10)
  const known = knownBefore(teamId, day)
  // Form since the standings the prior came from, up to the day before.
  const since = start.replaceAll('_', '-')
  const form = formDelta(known, { vrsPoints: vrs.points }, since, asOf, variant.params)
  const rating = prior.rating + form
  if (variant.flat) return { rating, rd: prior.rd, maps: {}, sources }
  const lineup = lineupSince(team(teamId)?.roster ?? [], day)
  const offsets = historyMapStrengths(
    known,
    { vrsPoints: vrs.points },
    asOf,
    lineup,
    pool,
    variant.params,
  )
  return { rating, rd: prior.rd, maps: offsets.maps, sources }
}

function strengthOn(teamId: string, day: string, map: MapId, variant: Variant) {
  const rating = teamRating(teamId, day, variant)
  if (!rating) return undefined
  const m = rating.maps[map] ?? { offset: 0, rd: variant.params.maps.newMapRd, n: 0 }
  return { strength: rating.rating + m.offset, variance: rating.rd ** 2 + m.rd ** 2 }
}

if (args.includes('--series')) {
  scoreSeries()
  process.exit(0)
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

/**
 * Series mode: the history's maps grouped into series (same event and opponent, dates at most a day
 * apart; 1 map = Bo1, 2-3 = Bo3, 4-5 = Bo5), each predicted with the model's own series odds over
 * every veto (`seriesWinChance`, the Major's veto rules) from the ratings known the day before.
 * Veto habits are off: the ban and pick shares cover the whole window, so using them would leak.
 */
function scoreSeries(): void {
  interface TestSeries {
    day: string
    a: string
    b: string
    format: MatchFormat
    aWon: boolean
  }
  const series: TestSeries[] = []
  for (const [teamId, history] of histories) {
    let current:
      | { event: string; opponent: string; day: string; won: number; lost: number }
      | undefined
    const flush = () => {
      if (!current || current.day < testFrom) return
      const maps = current.won + current.lost
      // The winner's map wins give the format (a 3-0 is a Bo5, a 2-0 a Bo3); 1-1 draws are skipped.
      const wins = Math.max(current.won, current.lost)
      const format: MatchFormat = wins === 1 && maps === 1 ? 'bo1' : wins >= 3 ? 'bo5' : 'bo3'
      if (current.won === current.lost) return
      series.push({
        day: current.day,
        a: teamId,
        b: current.opponent,
        format,
        aWon: current.won > current.lost,
      })
    }
    for (const m of history.maps) {
      if (!m.opponentTeamId || !histories.has(m.opponentTeamId) || teamId > m.opponentTeamId)
        continue
      const same =
        current &&
        current.event === m.event &&
        current.opponent === m.opponentTeamId &&
        Math.abs(Date.parse(current.day) - Date.parse(m.date)) <= 86_400_000
      if (!same) {
        flush()
        current = { event: m.event, opponent: m.opponentTeamId, day: m.date, won: 0, lost: 0 }
      }
      if (!current) continue
      // Rows are newest first: the series starts on its earliest map's day.
      current.day = m.date
      if (m.won > m.lost) current.won++
      else current.lost++
    }
    flush()
  }
  const counts: Record<string, number> = {}
  for (const s of series) counts[s.format] = (counts[s.format] ?? 0) + 1
  console.log(
    `${series.length} test series from ${testFrom} (${Object.entries(counts)
      .map(([f, n]) => `${n} ${f}`)
      .join(', ')}; veto habits off)\n`,
  )
  console.log(`${'variant'.padEnd(58)} series Brier   log loss  favourite won`)
  for (const variant of variants) {
    const { habits: _, ...veto } = variant.params.veto
    const params: ModelParams = { ...variant.params, veto }
    let n = 0
    let brier = 0
    let logLoss = 0
    let hits = 0
    for (const t of series) {
      const a = teamRating(t.a, t.day, variant)
      const b = teamRating(t.b, t.day, variant)
      if (!a || !b) continue
      const ratings: Ratings = {
        schemaVersion: 1,
        asOf: `${t.day}T00:00:00.000Z`,
        reason: 'backtest',
        teams: { [t.a]: a, [t.b]: b },
      }
      const model = buildMatchModel(ratings, [], params, pool, t.day)
      const [higher, lower] = a.rating >= b.rating ? [t.a, t.b] : [t.b, t.a]
      const pHigher = seriesWinChance(higher, lower, t.format, model, vetoRules)
      const p = higher === t.a ? pHigher : 1 - pHigher
      const y = t.aWon ? 1 : 0
      n++
      brier += (p - y) ** 2
      logLoss += -Math.log(Math.max(1e-9, y ? p : 1 - p))
      if (p >= 0.5 === t.aWon) hits++
    }
    console.log(
      `${variant.name.padEnd(58)} ${String(n).padStart(5)}  ${(brier / n).toFixed(4)}  ${(logLoss / n).toFixed(4)}    ${((100 * hits) / n).toFixed(1)}%`,
    )
  }
  console.log('\nBrier and log loss: lower is better (always 50%: Brier 0.2500, log loss 0.6931).')
}
