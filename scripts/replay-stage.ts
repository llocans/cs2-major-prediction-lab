/**
 * Replays a stage's saved rounds with one or more model versions and scores them on the real
 * results. Each round starts from what the model knew before it: the ratings each version had then
 * (its rating set's history file for the saved snapshot or its own alongside snapshot; else the
 * default set's last history file before the snapshot, or a named set's prior with every result
 * logged before the round applied, in results.json order), the results of earlier rounds, the
 * modifiers that existed that day and the round's real draw. Writes nothing. Modifiers count from their `createdAt` day; one edited or
 * deleted since is replayed as it is now (modifiers.json keeps no history).
 *
 * Usage: node scripts/replay-stage.ts <event-id> <stage-id> [version ...] [--matches]
 * (default: the stage's own version; `--matches` lists every match with each version's odds). Replaying the version a snapshot was made with gives its
 * numbers back: match odds within about 1 pp for snapshots made before 2026-11-25 (their match
 * odds were counted from the runs), team odds within the sampling noise.
 */
import { existsSync, globSync, readdirSync } from 'node:fs'
import type { MapId } from '../data/schemas/common.ts'
import {
  EventConfig,
  EventResults,
  EventTeams,
  Modifiers,
  Ratings,
  Snapshot,
  type SwissStage,
} from '../data/schemas/index.ts'
import { buildMatchModel } from '../engine/match-model.ts'
import { DEFAULT_RATING_SET, ratingSetOf } from '../engine/model-version.ts'
import { predictStage } from '../engine/predict.ts'
import { catchUpRatings } from '../engine/ratings/catch-up.ts'
import { mapSlotChances } from '../engine/series.ts'
import { stageSeeds } from '../engine/swiss/stage-seeds.ts'
import { loadVetoStats } from './lib/event-context.ts'
import { readJson, repoPath } from './lib/files.ts'
import { loadParams, loadStageVersions } from './lib/model-versions.ts'
import { loadPrior, ratingSetPaths, ratingsHistoryPath } from './lib/ratings-store.ts'

const args = process.argv.slice(2)
const showMatches = args.includes('--matches')
const [eventId, stageId, ...requested] = args.filter((arg) => arg !== '--matches')
if (!eventId || !stageId) {
  console.error('Usage: node scripts/replay-stage.ts <event-id> <stage-id> [version ...]')
  process.exit(1)
}

const dir = repoPath('data/events', eventId)
const config = readJson(`${dir}/config.json`, EventConfig)
const stage = config.stages.find((s) => s.id === stageId)
if (stage?.type !== 'swiss') throw new Error(`${eventId}: no Swiss stage "${stageId}"`)
const swiss: SwissStage = stage
const teams = readJson(`${dir}/teams.json`, EventTeams)
const allResults = readJson(`${dir}/results.json`, EventResults).matches
const results = allResults.filter((m) => m.stageId === stageId)
const modifiersPath = repoPath('data/model/modifiers.json')
const modifiers = existsSync(modifiersPath) ? readJson(modifiersPath, Modifiers).modifiers : []
const stageMain = loadStageVersions(config, stageId).main
const versions = requested.length > 0 ? requested : [stageMain.version]
const snapshots = globSync(`data/events/${eventId}/snapshots/${stageId}-r*.json`, {
  cwd: repoPath(),
})
  .map((file) => readJson(repoPath(file), Snapshot))
  .sort((a, b) => a.beforeRound - b.beforeRound)
const seeds = stageSeeds(teams.participants, stageId)
// Pick and ban shares: a replay is only honest if their window ended before the stage started.
const vetoStatsOf = new Map(versions.map((v) => [v, loadVetoStats(loadParams(v))]))
const shares = [...vetoStatsOf.values()].flatMap((all) => Object.values(all))
for (const stats of new Map(shares.map((s) => [`${s.teamId} ${s.window.to}`, s])).values()) {
  if (stats.window.to > swiss.start) {
    console.warn(
      `Note: ${stats.teamId}'s pick and ban shares run to ${stats.window.to}, after the stage start`,
    )
  }
}
const names = new Map(teams.participants.map((p) => [p.teamId, p.displayName]))
const labels = {
  team: (id: string) => names.get(id) ?? id,
  map: (id: string) => config.mapPool.find((m) => m.id === id)?.name ?? id,
}
const pairKey = (a: string, b: string) => [a, b].sort().join('|')

interface Score {
  matches: number
  hits: number
  brier: number
  /** Sum over matches of the mean chance given to the maps actually played, slot by slot. */
  mapChance: number
  /** Matches in `mapChance` (one with a map given away is left out). */
  mapMatches: number
  bo1: number
  bo1TopRight: number
  /**
   * Bo3s with a known decider: sum over their three veto survivors (both picks and the decider,
   * played or not) of the chance the veto left that map in the series, in any slot.
   */
  bo3Maps: number
  bo3MapCount: number
  maxMatchDiff: number
  maxTeamDiff: number
}
const empty = (): Score => ({
  matches: 0,
  hits: 0,
  brier: 0,
  mapChance: 0,
  mapMatches: 0,
  bo1: 0,
  bo1TopRight: 0,
  bo3Maps: 0,
  bo3MapCount: 0,
  maxMatchDiff: 0,
  maxTeamDiff: 0,
})
const saved = empty()
/** Per scored match: label, winner and each version's chance for the first-listed team. */
const rows: Array<{ label: string; won: string; p: Map<string, number> }> = []
const replayed = new Map(versions.map((v) => [v, empty()]))

for (const snapshot of snapshots) {
  const round = snapshot.beforeRound
  const day = snapshot.createdAt.slice(0, 10)
  const known = modifiers.filter((m) => m.createdAt <= day)
  const played = results
    .filter((m) => m.round < round)
    .map((m) => ({ round: m.round, teamA: m.teamA, teamB: m.teamB, winner: m.winner }))
  const real = results.filter((m) => m.round === round)
  const announced = snapshot.matches.map((m) => ({ teamA: m.teamA, teamB: m.teamB }))

  for (const match of snapshot.matches) {
    const result = real.find((r) => pairKey(r.teamA, r.teamB) === pairKey(match.teamA, match.teamB))
    if (result) add(saved, match.pA, result.winner === match.teamA)
  }

  for (const version of versions) {
    const params = loadParams(version)
    const ratings = ratingsBefore(snapshot, params, known)
    const model = buildMatchModel(
      ratings,
      known,
      params,
      config.mapPool.map((m) => m.id),
      day,
      vetoStatsOf.get(version),
    )
    const input = {
      seeds,
      rules: {
        winsToAdvance: swiss.winsToAdvance,
        lossesToEliminate: swiss.lossesToEliminate,
        initialPairing: swiss.initialPairing,
      },
      format: swiss.format,
      veto: config.veto,
      model,
      played,
      announced,
      runs: params.sim.runs,
      seed: params.sim.seed,
    }
    const prediction = predictStage(input, labels)
    const score = replayed.get(version) ?? empty()
    for (const team of prediction.teams) {
      const before = snapshot.teams.find((t) => t.teamId === team.teamId)
      if (before) {
        score.maxTeamDiff = Math.max(score.maxTeamDiff, Math.abs(team.pAdvance - before.pAdvance))
      }
    }
    for (const match of prediction.matches) {
      const before = snapshot.matches.find(
        (m) => pairKey(m.teamA, m.teamB) === pairKey(match.teamA, match.teamB),
      )
      if (before) score.maxMatchDiff = Math.max(score.maxMatchDiff, Math.abs(match.pA - before.pA))
      const result = real.find(
        (r) => pairKey(r.teamA, r.teamB) === pairKey(match.teamA, match.teamB),
      )
      if (!result || result.forfeit) continue
      add(score, match.pA, result.winner === match.teamA)
      const label = `R${round} ${labels.team(match.teamA)} vs ${labels.team(match.teamB)} (${match.format})`
      let row = rows.find((r) => r.label === label)
      if (!row) {
        row = { label, won: labels.team(result.winner), p: new Map() }
        rows.push(row)
      }
      row.p.set(version, match.pA)
      if (result.forfeitedMaps) continue // Which map stood in which slot is not stored.
      const slots = mapSlotChances(match.teamA, match.teamB, match.format, model, config.veto)
      const playedMaps: MapId[] = result.maps.map((m) => m.map)
      const chances = playedMaps.map((map, slot) => slots[slot]?.get(map) ?? 0)
      score.mapMatches += 1
      score.mapChance += chances.reduce((sum, p) => sum + p, 0) / chances.length
      if (match.format === 'bo1') {
        score.bo1 += 1
        const first = slots[0] ?? new Map<MapId, number>()
        const top = [...first.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
        if (top === playedMaps[0]) score.bo1TopRight += 1
      }
      if (match.format === 'bo3' && result.decider) {
        // Order-free: which maps survived the veto, whoever picked them.
        const survivors = new Set<MapId>([...playedMaps.slice(0, 2), result.decider])
        for (const map of survivors) {
          score.bo3Maps += slots.reduce((sum, slot) => sum + (slot.get(map) ?? 0), 0)
          score.bo3MapCount += 1
        }
      }
    }
  }
}

function add(score: Score, pA: number, aWon: boolean) {
  score.matches += 1
  score.brier += (pA - (aWon ? 1 : 0)) ** 2
  if (pA !== 0.5 && pA > 0.5 === aWon) score.hits += 1
}

const rounds = snapshots.map((s) => s.beforeRound).join(', ')
console.log(`${config.name} · ${swiss.name} · replay of rounds ${rounds}\n`)
const line = (label: string, s: Score, extra: string) =>
  console.log(
    `${label.padEnd(22)}${String(s.matches).padStart(4)}  ${(s.brier / s.matches).toFixed(3)}  ${`${s.hits}/${s.matches}`.padStart(6)}${extra}`,
  )
console.log(
  `${'Model'.padEnd(22)}  n  Brier    hits  map chance  Bo1 top map  Bo3 maps  max diff vs saved`,
)
line(`saved (${[...new Set(snapshots.map((s) => s.modelVersion))].join(', ')})`, saved, '')
for (const [version, s] of replayed) {
  const map = `${((s.mapChance / s.mapMatches) * 100).toFixed(1).padStart(9)}%`
  const top = `${`${s.bo1TopRight}/${s.bo1}`.padStart(12)}`
  const bo3 = s.bo3MapCount > 0 ? `${((s.bo3Maps / s.bo3MapCount) * 100).toFixed(1)}%` : '-'
  const diff = `  match ${(s.maxMatchDiff * 100).toFixed(1)} pp, advance ${(s.maxTeamDiff * 100).toFixed(1)} pp`
  line(`replay ${version}`, s, `  ${map}  ${top}${bo3.padStart(10)}${diff}`)
}
console.log(
  '\nBrier: lower is better (always 50% scores 0.250). Map chance: the mean chance the veto gave the' +
    ' maps actually played (random: 14%). Bo3 maps: the mean chance the veto left each of a Bo3s' +
    " three maps (both picks and the decider) in the series, in any order (random: 43%; needs the result's" +
    ' decider). Max diff: the largest change from the saved snapshot.',
)

if (showMatches) {
  console.log(`\n${'Match'.padEnd(46)}${versions.map((v) => v.padStart(10)).join('')}  winner`)
  for (const row of rows) {
    const odds = versions.map((v) => `${((row.p.get(v) ?? 0) * 100).toFixed(0)}%`.padStart(10))
    console.log(`${row.label.padEnd(46)}${odds.join('')}  ${row.won}`)
  }
}

/**
 * The ratings a version had when `snapshot` was saved: the history file its rating set wrote for
 * that snapshot or for the version's own alongside snapshot of the round; for a named set with
 * neither (a version added later), its prior with every result logged before the round applied.
 */
function ratingsBefore(
  snapshot: Snapshot,
  params: ReturnType<typeof loadParams>,
  known: Modifiers['modifiers'],
): Ratings {
  const set = ratingSetOf(params)
  const fromHistory = (asOf: string, ofSet: string) => {
    const file = ratingsHistoryPath(asOf, ofSet)
    if (!existsSync(file)) throw new Error(`R${snapshot.beforeRound}: no ratings history ${file}`)
    return readJson(file, Ratings)
  }
  if (set === ratingSetOf(loadParams(snapshot.modelVersion))) {
    return fromHistory(snapshot.ratingsAsOf, set)
  }
  const own = repoPath(
    'data/events',
    eventId as string,
    'snapshots/alongside',
    params.version,
    `${stageId}-r${snapshot.beforeRound}.json`,
  )
  if (existsSync(own)) return fromHistory(readJson(own, Snapshot).ratingsAsOf, set)
  if (set === DEFAULT_RATING_SET) {
    // The default set writes a history file with every update: take the last one before the
    // snapshot (file names sort by time).
    const stamp = ratingsHistoryPath(snapshot.createdAt).split('/').at(-1) ?? ''
    const dir = ratingSetPaths().historyDir
    const earlier = readdirSync(dir)
      .filter((file) => file.endsWith('.json') && file <= stamp)
      .sort()
      .at(-1)
    if (!earlier) throw new Error(`R${snapshot.beforeRound}: no default ratings before ${stamp}`)
    return readJson(`${dir}/${earlier}`, Ratings)
  }
  const first = allResults.findIndex(
    (m) => m.stageId === stageId && m.round === snapshot.beforeRound,
  )
  const before = first === -1 ? allResults : allResults.slice(0, first)
  return catchUpRatings(loadPrior(set), before, params, known, snapshot.createdAt)
}
