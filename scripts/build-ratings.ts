/**
 * Builds the pre-event ratings from the VRS prior, the cold-start rule and map stats where available.
 * With `ratingStart.carryFrom` a team that rating set already rated keeps its last rating instead.
 * Inputs: data/events/<id>/teams.json, the event's team forms (scripts/lib/team-form.ts), and the HLTV stats of the
 * version's data window (scripts/lib/stats-window.ts, optional per team).
 * Usage: node scripts/build-ratings.ts <event-id> [--model <version>] [--force]
 *
 * Builds every rating set the event uses (each stage's model version and its alongside versions),
 * or with --model only that version's set:
 * - Default set (versions without `ratingSet`): data/ratings/current.json (+ history copy). Once
 *   results exist it only adds missing teams, keeping every rating update; --force rebuilds all.
 * - Named set: data/ratings/sets/<set>/prior.json is the pre-event build (kept; missing teams are
 *   added, --force rebuilds it), and current.json is that prior with every logged result applied in
 *   order, so a set started mid-event holds the same results as the default set.
 * Each set belongs to one event (data/ratings/owners.json): a new set is given to this event, and
 * another event's set is never written, also with --force. Once a prediction is saved, --force is
 * refused.
 */
import { existsSync, globSync } from 'node:fs'
import {
  EventConfig,
  EventResults,
  EventTeams,
  type ModelParams,
  Modifiers,
  type Ratings,
  TeamForm,
  TeamMapStats,
  TeamMatchHistory,
  type TeamRating,
  TeamRegistry,
} from '../data/schemas/index.ts'
import { DEFAULT_RATING_SET, ratingSetOf } from '../engine/model-version.ts'
import { carriedRating } from '../engine/ratings/carry-over.ts'
import { catchUpRatings } from '../engine/ratings/catch-up.ts'
import {
  coldStartPenalty,
  formDelta,
  historyMapStrengths,
  lineupSince,
} from '../engine/ratings/history-strength.ts'
import { mapStrengthFromSample, unplayedMapStrength } from '../engine/ratings/map-strength.ts'
import { priorRating } from '../engine/ratings/prior.ts'
import { buildWindow } from '../engine/stats-window.ts'
import { readJson, repoPath } from './lib/files.ts'
import { loadEventRatingSets, loadParams } from './lib/model-versions.ts'
import { claimRatingSets } from './lib/rating-set-owners.ts'
import {
  loadPrior,
  loadRatings,
  ratingSetPaths,
  savePrior,
  saveRatings,
} from './lib/ratings-store.ts'
import { statsFiles, statsFolder } from './lib/stats-window.ts'
import { teamFormPath } from './lib/team-form.ts'

const args = process.argv.slice(2)
const eventId = args[0]
const modelAt = args.indexOf('--model')
const version = modelAt === -1 ? undefined : args[modelAt + 1]
const force = args.includes('--force')
if (
  !eventId ||
  eventId.startsWith('--') ||
  (modelAt !== -1 && (!version || version.startsWith('--')))
) {
  console.error('Usage: node scripts/build-ratings.ts <event-id> [--model <version>] [--force]')
  process.exit(1)
}

const eventTeams = readJson(repoPath('data/events', eventId, 'teams.json'), EventTeams)
const config = readJson(repoPath('data/events', eventId, 'config.json'), EventConfig)
const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const results = readJson(repoPath('data/events', eventId, 'results.json'), EventResults).matches
const modifiersPath = repoPath('data/model/modifiers.json')
const modifiers = existsSync(modifiersPath) ? readJson(modifiersPath, Modifiers).modifiers : []

// A saved prediction was made from these ratings: rebuilding them would break its record.
if (force && globSync(repoPath('data/events', eventId, 'snapshots/**/*.json')).length > 0) {
  throw new Error(`${eventId} has saved predictions: its ratings are never rebuilt (no --force)`)
}

const targets = version
  ? new Map([[ratingSetOf(loadParams(version)), loadParams(version)]])
  : loadEventRatingSets(config)
claimRatingSets(eventId, targets.keys(), (set) => {
  const { current, prior } = ratingSetPaths(set)
  return existsSync(current) || (prior !== undefined && existsSync(prior))
})
for (const params of targets.values()) {
  statsFiles('maps', buildWindow(params)) // Throws on a file from another window.
  // A version made for a window nobody has read yet would quietly rate every team without its maps.
  const window = buildWindow(params)
  if (params.ratingBuild && statsFiles('matches', window).length === 0) {
    throw new Error(
      `Model ${params.version} uses match histories from ${window.from} to ${window.to}, but ` +
        `${statsFolder('matches', window)} has none`,
    )
  }
}
for (const [set, params] of targets) buildSet(set, params)

function buildSet(set: string, params: ModelParams): void {
  const named = set !== DEFAULT_RATING_SET
  // Rebuilding the default set's prior mid-event would throw away every rating update from real
  // results, so once results exist only missing teams get a prior (e.g. later-stage invites). A
  // named set keeps its prior (the pre-event build, never live data) and re-applies the results.
  const priorPath = ratingSetPaths(set).prior
  const keep = named
    ? !force && priorPath !== undefined && existsSync(priorPath)
    : results.length > 0 && !force
  const existing = keep ? (named ? loadPrior(set) : loadRatings()) : undefined
  const teams: Record<string, TeamRating> = { ...existing?.teams }
  if (existing) {
    console.log(
      named
        ? `rating set ${set}: keeping its prior, adding missing teams only`
        : `${eventId} has ${results.length} result(s): keeping current ratings, adding missing teams only`,
    )
  }
  const carryFrom = params.ratingStart?.carryFrom
  if (carryFrom === set) throw new Error(`Rating set ${set} cannot carry over from itself`)
  const source = carryFrom ? { set: carryFrom, ratings: loadRatings(carryFrom) } : undefined
  for (const participant of eventTeams.participants) {
    if (teams[participant.teamId]) continue
    teams[participant.teamId] =
      (source && carriedRating(source.ratings, source.set, participant.teamId)) ??
      teamPrior(participant, params)
  }

  const asOf = new Date().toISOString()
  const ratings: Ratings = {
    schemaVersion: 1,
    asOf,
    reason: existing
      ? `added missing teams for ${eventId} (${carryFrom ? `carried over from rating set ${carryFrom}, else ` : ''}VRS prior); existing ratings kept`
      : `prior for ${eventId} (${carryFrom ? `carried over from rating set ${carryFrom}; new teams: ` : ''}VRS + cold-start rule + ${params.ratingBuild ? 'match histories' : 'map stats'} where available)`,
    teams,
  }
  if (named) {
    const prior = { ...ratings, applied: [] }
    savePrior(set, prior)
    saveRatings(catchUpRatings(prior, results, params, modifiers, asOf), set)
    console.log(
      `rating set ${set} (model ${params.version}): prior saved, ${results.length} result(s) applied`,
    )
  } else {
    saveRatings(ratings)
    console.log(`default rating set (model ${params.version})`)
  }
  for (const [id, rating] of Object.entries(teams).sort((a, b) => b[1].rating - a[1].rating)) {
    console.log(
      `${id.padEnd(18)} ${rating.rating.toFixed(1)} ±${rating.rd}  maps:${Object.keys(rating.maps).length}`,
    )
  }
}

/**
 * One team's pre-event rating: the VRS prior and the cold-start rule, with map offsets from its
 * per-map history when the version has a `ratingBuild` (and the cold-start penalty), else from its
 * flat map stats.
 */
function teamPrior(
  participant: EventTeams['participants'][number],
  params: ModelParams,
): TeamRating {
  const formPath = teamFormPath(eventTeams.eventId, participant.teamId)
  if (!existsSync(formPath))
    throw new Error(`Missing ${formPath}. Run scripts/research/vrs-form.ts`)
  const form = readJson(formPath, TeamForm)
  const vrsPoints = participant.vrsPoints ?? form.vrs.points
  const prior = priorRating({ vrsPoints, tier1Series: form.summary.tier1Series }, params)

  const window = buildWindow(params)
  const mapsPath = repoPath(statsFolder('maps', window), `${participant.teamId}.json`)
  const sources = [form.source]
  const maps: TeamRating['maps'] = {}
  const build = params.ratingBuild
  const historyPath = repoPath(statsFolder('matches', window), `${participant.teamId}.json`)
  let penalty = 0
  let formChange = 0
  if (build) penalty = coldStartPenalty(form.summary.tier1Series, params)
  if (build && existsSync(historyPath)) {
    // v0.3+: map offsets from the weighted per-map history (engine/ratings/history-strength.ts).
    const history = readJson(historyPath, TeamMatchHistory)
    if (history.window.from !== build.window.from || history.window.to !== build.window.to) {
      throw new Error(
        `Model ${params.version} uses match histories from ${build.window.from} to ${build.window.to}; ` +
          `${participant.teamId}'s run from ${history.window.from} to ${history.window.to}`,
      )
    }
    const roster = registry.teams.find((t) => t.id === participant.teamId)?.roster ?? []
    const strength = historyMapStrengths(
      history.maps,
      { vrsPoints },
      build.window.to,
      lineupSince(roster, build.window.to),
      config.mapPool.map((m) => m.id),
      params,
    )
    Object.assign(maps, strength.maps)
    // Form since the VRS date (the form tables' standings): results the prior does not know yet.
    formChange = formDelta(history.maps, { vrsPoints }, form.asOf, build.window.to, params)
    sources.push(history.source)
  } else if (existsSync(mapsPath)) {
    // No history (a team out before the stages this version runs on): the flat map stats.
    const stats = readJson(mapsPath, TeamMapStats)
    for (const [map, record] of Object.entries(stats.maps)) {
      maps[map] = mapStrengthFromSample(
        { won: record.won, played: record.played },
        { won: stats.overall.won, played: stats.overall.played },
        params,
      )
    }
    for (const map of config.mapPool.map((m) => m.id)) {
      if (maps[map]) continue
      const unplayed = unplayedMapStrength(stats.overall.played, params)
      if (unplayed) maps[map] = unplayed
    }
    sources.push(stats.source)
  }
  return {
    rating: Math.round((prior.rating - penalty + formChange) * 10) / 10,
    rd: prior.rd,
    maps,
    sources,
  }
}
