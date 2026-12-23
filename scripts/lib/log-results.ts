/**
 * The single pipeline for recording real results, used by the CLI (log-result) and the poller:
 * validate → append to results.json → update ratings → re-simulate → snapshot at round boundaries
 * → status.md → changelog line.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { winsNeeded } from '../../data/schemas/common.ts'
import {
  EventConfig,
  EventResults,
  MatchResult,
  type ModelParams,
  Modifiers,
  type PlayoffStage,
  type Snapshot,
} from '../../data/schemas/index.ts'
import { matchId, matchIdPrefix } from '../../engine/match-id.ts'
import { DEFAULT_RATING_SET, ratingSetOf } from '../../engine/model-version.ts'
import { type BracketMatch, roundCount } from '../../engine/playoffs/bracket.ts'
import { realBracket } from '../../engine/playoffs/simulate-playoffs.ts'
import { predictStage } from '../../engine/predict.ts'
import { predictPlayoffs } from '../../engine/predict-playoffs.ts'
import { catchUpRatings } from '../../engine/ratings/catch-up.ts'
import { activeModifiers } from '../../engine/ratings/modifiers.ts'
import { ratedMaps, updateRatings } from '../../engine/ratings/update.ts'
import { currentRound, fullDraw } from '../../engine/simulate-swiss.ts'
import { PairingError, pairRound } from '../../engine/swiss/pairing.ts'
import { stageSeeds } from '../../engine/swiss/stage-seeds.ts'
import type { Pairing } from '../../engine/swiss/types.ts'
import { eventSpan, firstSnapshotFrom } from './event-calendar.ts'
import {
  loadEventData,
  loadPlayoffContext,
  loadStageContext,
  type StageContext,
} from './event-context.ts'
import { readJson, repoPath, writeJson } from './files.ts'
import { splitSnapshotsQuietly } from './gap-parts.ts'
import { loadEventRatingSets, loadParams, loadStageVersions } from './model-versions.ts'
import { assertOwnRatingSets, loadRatingSetOwners } from './rating-set-owners.ts'
import { loadRatings, ratingSetPaths, saveRatings } from './ratings-store.ts'
import { savePlayoffSnapshot, saveRoundSnapshot, snapshotPath } from './snapshot.ts'
import { writePlayoffStatus, writeStatus } from './status.ts'

type LateDraw = NonNullable<Snapshot['lateSave']>['draw']

export interface LogOutcome {
  logged: MatchResult[]
  skipped: string[]
  /** Results held back because they do not fit (yet), e.g. a bracket match whose maps don't match its format. */
  held: string[]
  /** IDs of already logged results that just got their decider (saved from 2026-11-30). */
  deciders: string[]
  /** "waiting": the round can start but its full draw is not on the page yet (Swiss, round 2+). */
  snapshot: 'saved' | 'exists' | 'done' | 'not-due' | 'waiting'
  /**
   * A Swiss round whose first results arrived before its full draw was ever listed: its snapshot was
   * saved from the state before those results; `draw` says where its pairs came from
   * (Snapshot.lateSave).
   */
  lastChanceSnapshot?: { draw: LateDraw }
  /** Results were logged, but the prediction after them failed (and why). */
  snapshotError?: string
}

const pair = (m: MatchResult) => [m.teamA, m.teamB].sort().join()
/** Same match: same stage and pair, and in a Swiss stage the same round (a pair meets once in a bracket). */
const sameMatch = (a: MatchResult, b: MatchResult, bracket: boolean) =>
  a.stageId === b.stageId && pair(a) === pair(b) && (bracket || a.round === b.round)

export function logResults(
  eventId: string,
  stageId: string,
  incoming: readonly MatchResult[],
  actor: string,
  announced?: ReadonlyMap<number, Pairing[]>,
): LogOutcome {
  const resultsPath = repoPath('data/events', eventId, 'results.json')
  const results = readJson(resultsPath, EventResults)
  const event = loadEventData(eventId)
  const stage = event.config.stages.find((s) => s.id === stageId)
  if (!stage) throw new Error(`${eventId}: no stage "${stageId}"`)
  const seedList = stageSeeds(event.teams.participants, stageId)
  const expected = stage.type === 'swiss' ? stage.teamCount : stage.bracket.length * 2
  if (seedList.length !== expected) {
    throw new Error(`${stageId}: expected ${expected} seeded teams, found ${seedList.length}`)
  }
  const seeds = new Set(seedList)
  const pool = new Set(event.config.mapPool.map((map) => map.id))
  const idPrefix = matchIdPrefix(event.config)

  const logged: MatchResult[] = []
  const skipped: string[] = []
  const deciders = new Map<string, string>()
  const held: string[] = []
  for (const match of [...incoming].sort((a, b) => a.round - b.round)) {
    const label = `${match.stageId} R${match.round} ${match.teamA} v ${match.teamB}`
    if (match.stageId !== stageId) throw new Error(`${label}: wrong stage (expected ${stageId})`)
    if (!match.id.startsWith(idPrefix)) {
      throw new Error(`${label}: id "${match.id}" does not start with "${idPrefix}"`)
    }
    if (!seeds.has(match.teamA) || !seeds.has(match.teamB)) {
      throw new Error(`${label}: team not in ${stageId}`)
    }
    for (const map of match.maps) {
      if (!pool.has(map.map)) throw new Error(`${label}: map "${map.map}" is not in the map pool`)
    }
    const bracket = stage.type === 'single-elimination'
    if ([...results.matches, ...logged].some((existing) => sameMatch(existing, match, bracket))) {
      skipped.push(label)
      // The one thing a known result may still gain is its decider; scores and maps never change.
      const known = results.matches.find((existing) => sameMatch(existing, match, bracket))
      if (known && known.winner !== match.winner) {
        // Overturned after it was logged: standings and later matches hang on it, so never silently.
        held.push(`${label}: logged as won by ${known.winner}, now given to ${match.winner}`)
      } else if (known && known.decider === undefined && match.decider !== undefined) {
        // Extra information only: one that does not fit the stored maps is skipped, never thrown.
        const filled = { ...known, decider: match.decider }
        if (pool.has(match.decider) && MatchResult.safeParse(filled).success) {
          deciders.set(known.id, match.decider)
        } else {
          console.warn(`${label}: decider "${match.decider}" does not fit the stored maps, skipped`)
        }
      }
      continue
    }
    logged.push(match)
  }
  if (deciders.size > 0) {
    writeJson(resultsPath, EventResults, {
      ...results,
      matches: results.matches.map((m) => {
        const decider = deciders.get(m.id)
        return decider === undefined ? m : { ...m, decider }
      }),
    })
  }
  const filled = [...deciders.keys()]
  if (stage.type === 'single-elimination') {
    const placed = placeInBracket(
      seedList,
      stage,
      results.matches.filter((m) => m.stageId === stageId),
      logged,
      idPrefix,
    )
    logged.splice(0, logged.length, ...placed.logged)
    held.push(...placed.held)
  }
  // A bracket slot can change a result's format, and a decider that then no longer fits (or one
  // off the pool) is dropped: it must never keep a real result out.
  for (const [i, match] of logged.entries()) {
    if (match.decider === undefined) continue
    if (pool.has(match.decider) && MatchResult.safeParse(match).success) continue
    const { decider, ...rest } = match
    const plain = MatchResult.safeParse(rest).success
    if (!plain) continue // Not the decider's fault: record() reports the real problem.
    console.warn(`${match.id}: decider "${decider}" does not fit, saved without it`)
    logged[i] = rest
  }
  if (logged.length === 0) {
    if (filled.length > 0) {
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
      appendChangelog(
        `- ${stamp} UTC · ${actor} · decider map added to ${filled.length} result(s) in ${stageId}`,
      )
    }
    return { logged, skipped, held, deciders: filled, snapshot: 'not-due' }
  }

  // Resolved before anything is written, so a misconfigured `model` stops here with results intact.
  // Every rating set the event uses gets each result. Versions in a set share their rating rules
  // (engine/model-version.ts), so one update serves all of them. The default set goes first: it
  // cannot catch up later, so nothing may stop it once the results are written.
  const mainSet = ratingSetOf(loadStageVersions(event.config, stageId).main)
  const sets = [...loadEventRatingSets(event.config, stageId)].sort(
    ([a], [b]) => Number(b === DEFAULT_RATING_SET) - Number(a === DEFAULT_RATING_SET),
  )
  // Another event's ratings are never written, not even by a set only scored alongside. A set
  // nobody owns yet has not been built: one only scored alongside is skipped below.
  const owners = loadRatingSetOwners()
  assertOwnRatingSets(
    eventId,
    sets.map(([set]) => set).filter((set) => owners[set] !== undefined || set === mainSet),
  )
  // A missing ratings file: the stage's own set stops here (nothing written yet); a set only
  // scored alongside is skipped with a warning.
  for (const [set] of [...sets]) {
    if (owners[set] !== undefined && existsSync(ratingSetPaths(set).current)) continue
    if (set === mainSet || set === DEFAULT_RATING_SET) loadRatings(set)
    console.warn(`rating set ${set}: no current.json or owner, skipped (run build-ratings.ts)`)
    sets.splice(
      sets.findIndex(([s]) => s === set),
      1,
    )
  }
  const modifiersPath = repoPath('data/model/modifiers.json')
  const modifiers = existsSync(modifiersPath) ? readJson(modifiersPath, Modifiers).modifiers : []
  const updateDefaultSet = (group: readonly MatchResult[], params: ModelParams) => {
    let ratings = loadRatings()
    for (const match of group) {
      // Judge the result against the prediction: use the modifiers active on the match day.
      const matchDay = (match.playedAt ?? new Date().toISOString()).slice(0, 10)
      ratings = updateRatings(
        ratings,
        {
          teamA: match.teamA,
          teamB: match.teamB,
          format: match.format,
          maps: ratedMaps(match),
        },
        params,
        new Date().toISOString(),
        `log-result ${match.id}`,
        activeModifiers(modifiers, matchDay),
      )
    }
    saveRatings(ratings)
  }
  // A named set applies every logged result it has not applied yet, so it heals after a miss.
  const catchUpSet = (set: string, params: ModelParams) => {
    const ratings = loadRatings(set)
    const all = readJson(resultsPath, EventResults).matches
    const next = catchUpRatings(ratings, all, params, modifiers, new Date().toISOString())
    if (next !== ratings) saveRatings(next, set)
  }
  const record = (group: readonly MatchResult[]) => {
    const stored = readJson(resultsPath, EventResults)
    writeJson(resultsPath, EventResults, { ...stored, matches: [...stored.matches, ...group] })
    // Every set gets its turn; a failure of the stage's own set or the default set is raised after
    // the loop. A set only scored alongside is reported and catches up next time.
    let fatal: unknown
    for (const [set, params] of sets) {
      try {
        if (set === DEFAULT_RATING_SET) updateDefaultSet(group, params)
        else catchUpSet(set, params)
      } catch (error) {
        if (set === mainSet || set === DEFAULT_RATING_SET) fatal ??= error
        else console.warn(`rating set ${set}: not updated (${String(error)})`)
      }
    }
    if (fatal !== undefined) throw fatal
  }

  let lastChanceSnapshot: LogOutcome['lastChanceSnapshot']
  if (stage.type === 'swiss') {
    // Round by round: before a round's first results go in, its snapshot gets a last chance.
    for (const round of [...new Set(logged.map((m) => m.round))].sort((a, b) => a - b)) {
      const group = logged.filter((m) => m.round === round)
      try {
        const late = lastChance(eventId, stageId, round, group, announced)
        if (late) lastChanceSnapshot = late
      } catch (error) {
        // Results come first: a failed snapshot must never keep real results out.
        console.warn(`${stageId} round ${round}: last-chance snapshot failed (${String(error)})`)
      }
      record(group)
    }
  } else {
    record(logged)
  }

  const { snapshot, snapshotError } = tryRoundSnapshot(eventId, stageId, announced)

  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
  appendChangelog(
    `- ${stamp} UTC · ${actor} · logged ${logged.length} result(s) in ${stageId}; ratings updated; snapshot ${snapshot}${lastChanceSnapshot ? `; a round whose draw was never listed got its snapshot from the state before its first results (draw: ${lastChanceSnapshot.draw})` : ''}`,
  )
  return {
    logged,
    skipped,
    held,
    deciders: filled,
    snapshot,
    ...(lastChanceSnapshot ? { lastChanceSnapshot } : {}),
    ...(snapshotError ? { snapshotError } : {}),
  }
}

/**
 * `ensureRoundSnapshot` for the poller: results are written before it, so a failing prediction is
 * reported and never keeps them from being committed.
 */
export function tryRoundSnapshot(
  eventId: string,
  stageId: string,
  announced?: ReadonlyMap<number, Pairing[]>,
  now?: Date,
): Pick<LogOutcome, 'snapshot' | 'snapshotError'> {
  try {
    return { snapshot: ensureRoundSnapshot(eventId, stageId, announced, now ? { now } : {}) }
  } catch (error) {
    console.warn(`${stageId}: no prediction (${String(error)})`)
    return { snapshot: 'waiting', snapshotError: String(error) }
  }
}

/**
 * Fits new bracket results into their slots before anything is written. Each result takes its slot's
 * round and format from config (a page's own round numbers and map-slot counts depend on how it is
 * edited). A result whose maps don't decide its slot's format (e.g. a Bo5 shown as finished at 2-0)
 * is held back with the results after it, and a result no slot can hold is an error naming the
 * expected first-round pairs. Returned in bracket order (round, then position).
 */
export function placeInBracket(
  seeds: readonly string[],
  stage: PlayoffStage,
  existing: readonly MatchResult[],
  incoming: readonly MatchResult[],
  /** The event's match ID prefix (engine/match-id.ts). */
  idPrefix: string,
): { logged: MatchResult[]; held: string[] } {
  let pending = [...incoming]
  const held: string[] = []
  for (;;) {
    let slots: BracketMatch[]
    try {
      slots = realBracket(seeds, stage, [...existing, ...pending])
    } catch (error) {
      const firstRound = stage.bracket
        .map(([a, b]) => `${seeds[a - 1]} v ${seeds[b - 1]}`)
        .join(', ')
      throw new Error(
        `${String(error)} Expected first-round pairs from our seeding: ${firstRound}.`,
      )
    }
    const placed = pending.map((match) => {
      const slot = slots.find(
        (m) => m.teamA && m.teamB && pair(match) === [m.teamA, m.teamB].sort().join(),
      )
      if (!slot) throw new Error(`${match.id}: no bracket slot`)
      return { match, slot }
    })
    const wrong = placed.find(({ match, slot }) => {
      if (match.forfeit) return false // Awarded: the maps need not decide it.
      const won =
        match.maps.filter((m) =>
          match.winner === match.teamA ? m.scoreA > m.scoreB : m.scoreB > m.scoreA,
        ).length + (match.forfeitedMaps ?? []).filter((m) => m.winner === match.winner).length
      return won !== winsNeeded[slot.format]
    })
    if (wrong) {
      const later = placed.filter(
        ({ slot }) => slot.round >= wrong.slot.round && slot !== wrong.slot,
      )
      held.push(
        `${wrong.match.teamA} v ${wrong.match.teamB}: ${wrong.match.maps.length} maps do not decide a ${wrong.slot.format}`,
        ...later
          .filter(({ slot }) => slot.round > wrong.slot.round)
          .map(({ match }) => `${match.teamA} v ${match.teamB}: waits for an earlier match`),
      )
      pending = placed
        .filter(({ slot }) => slot !== wrong.slot && slot.round <= wrong.slot.round)
        .map(({ match }) => match)
      continue
    }
    const logged = placed
      .sort(
        (a, b) =>
          a.slot.round - b.slot.round ||
          Number(a.slot.thirdPlace) - Number(b.slot.thirdPlace) ||
          a.slot.index - b.slot.index,
      )
      .map(({ match, slot }) => ({
        ...match,
        round: slot.round,
        format: slot.format,
        id: matchId(idPrefix, {
          stageId: stage.id,
          round: slot.round,
          teamA: match.teamA,
          teamB: match.teamB,
          thirdPlace: slot.thirdPlace,
        }),
      }))
    return { logged, held }
  }
}

/**
 * Re-simulates the stage and saves the pre-round snapshot if the current round has not started.
 * Uses the round's full draw: the one Liquipedia lists now (`announced`), else the one stored in
 * draw.json. From round 2 the snapshot waits for a full draw ("waiting"): the poller asks again on
 * its next run, and `lastChance` saves it before the round's first results at the latest. A later
 * stage's round 1 follows from the seeds; the event's first round waits too, since its seeds are our
 * own reading of a list, and stays "waiting" while the page pairs other teams (`seedsDiffer`). It is
 * also held until 20:00 UTC the day before, after the last event check (`firstSnapshotFrom`,
 * docs/event-blueprint.md). Also refreshes status.md.
 */
export function ensureRoundSnapshot(
  eventId: string,
  stageId: string,
  announced?: ReadonlyMap<number, Pairing[]>,
  /**
   * `force`: save even without a full draw (the engine's pairing for what is not announced);
   * `lateSave`: marks a last-chance snapshot (implies `force`); `now`: the clock, for the checks.
   */
  options: { force?: boolean; lateSave?: Snapshot['lateSave']; now?: Date } = {},
): LogOutcome['snapshot'] {
  const config = readJson(repoPath('data/events', eventId, 'config.json'), EventConfig)
  if (config.stages.find((s) => s.id === stageId)?.type === 'single-elimination') {
    return ensurePlayoffSnapshot(eventId, stageId)
  }
  const plain = loadStageContext(eventId, stageId)
  const { seeds, played, rules } = plain.simInput
  const round = currentRound(seeds, played, rules)
  const pageDraw = fullDraw(seeds, played, rules, round, announced?.get(round))
  const context = pageDraw ? loadStageContext(eventId, stageId, { announced: pageDraw }) : plain
  // One simulation for both the status file and, when due, the snapshot (the chain takes seconds).
  const prediction = predictStage(context.simInput, context.labels, context.chain)
  writeStatus(context, prediction)
  if (round > 5) return 'done'
  if (played.some((m) => m.round === round)) return 'not-due'
  const first = round === 1 && stageId === config.stages[0]?.id
  const held =
    first && (options.now ?? new Date()) < firstSnapshotFrom(eventSpan(config.stages).start)
  const drawKnown = first
    ? !held && pageDraw !== undefined && !seedsDiffer(plain, pageDraw)
    : round === 1 || fullDraw(seeds, played, rules, round, context.simInput.announced) !== undefined
  if (!drawKnown && !options.force && !options.lateSave) {
    return existsSync(snapshotPath(eventId, stageId, round)) ? 'exists' : 'waiting'
  }
  const status = saveRoundSnapshot(context, prediction, options.lateSave).status
  // Split the new prediction into its parts while its inputs are the current files.
  if (status === 'saved') splitSnapshotsQuietly(eventId)
  for (const other of loadStageVersions(config, stageId).alongside) {
    const versionOptions = { version: other.version, ...(pageDraw ? { announced: pageDraw } : {}) }
    alongsideSnapshot(eventId, other.version, () =>
      saveRoundSnapshot(
        loadStageContext(eventId, stageId, versionOptions),
        undefined,
        options.lateSave,
      ),
    )
  }
  return status
}

/** Whether a stage's real round 1 pairs other teams than our seeds do: then our seeds are wrong. */
export function seedsDiffer(context: StageContext, draw: readonly Pairing[]): boolean {
  const { seeds, rules } = context.simInput
  const key = (p: Pairing) => [p.teamA, p.teamB].sort().join()
  const ours = new Set(pairRound(1, seeds, [], rules).map(key))
  return draw.some((p) => !ours.has(key(p)))
}

/**
 * The last moment for a Swiss round's snapshot: its first results are about to be written and no
 * snapshot was saved (the full draw was never listed in time). Nothing the model reads has changed
 * yet (results and ratings are still those before the round), so the snapshot is still a pre-round
 * prediction. Its pairs: the results' own plus the page's announced ones when they make the full
 * draw; else those plus the engine's pairing for teams in neither, when that completes it; else the
 * engine's pairing. The snapshot records which (`lateSave.draw`). Undefined when none was due.
 */
function lastChance(
  eventId: string,
  stageId: string,
  round: number,
  group: readonly MatchResult[],
  announced?: ReadonlyMap<number, Pairing[]>,
): { draw: LateDraw } | undefined {
  const plain = loadStageContext(eventId, stageId)
  const { seeds, played, rules } = plain.simInput
  if (currentRound(seeds, played, rules) !== round) return undefined
  if (played.some((m) => m.round === round)) return undefined
  if (existsSync(snapshotPath(eventId, stageId, round))) return undefined
  const known = [
    ...group.map(({ teamA, teamB }) => ({ teamA, teamB })),
    ...(announced?.get(round) ?? []),
  ]
  let pairs = fullDraw(seeds, played, rules, round, known)
  let draw: LateDraw = 'real'
  if (!pairs) {
    const knownTeams = new Set(known.flatMap((p) => [p.teamA, p.teamB]))
    let engine: Pairing[] = []
    try {
      engine = pairRound(round, seeds, played, rules)
    } catch (error) {
      // The rules cannot pair this round: nothing to fill in with.
      if (!(error instanceof PairingError)) throw error
    }
    const rest = engine.filter((p) => !knownTeams.has(p.teamA) && !knownTeams.has(p.teamB))
    pairs = fullDraw(seeds, played, rules, round, [...known, ...rest])
    draw = pairs ? 'partly-engine' : 'engine'
  }
  const lateSave = { draw }
  const status = ensureRoundSnapshot(eventId, stageId, new Map([[round, pairs ?? []]]), {
    lateSave,
  })
  return status === 'saved' ? lateSave : undefined
}

/**
 * Saves an alongside version's snapshot. A failure is reported and never stops the poller: results,
 * ratings and the stage's own snapshot must not depend on a version that is only scored alongside.
 */
function alongsideSnapshot(eventId: string, version: string, save: () => unknown): void {
  try {
    const behind = ratingSetBehind(eventId, loadParams(version))
    if (behind > 0) {
      // Snapshots are never edited: better none than one made from out-of-date ratings.
      console.warn(
        `alongside model ${version}: snapshot skipped, its rating set is ${behind} result(s) behind`,
      )
      return
    }
    save()
  } catch (error) {
    console.warn(`alongside model ${version}: snapshot not saved (${String(error)})`)
  }
}

/**
 * How many logged results a version's rating set has not applied yet. Always 0 for the default set,
 * which is updated with every result or not at all.
 */
function ratingSetBehind(eventId: string, params: ModelParams): number {
  const set = ratingSetOf(params)
  if (set === DEFAULT_RATING_SET) return 0
  const applied = new Set(loadRatings(set).applied ?? [])
  const results = readJson(repoPath('data/events', eventId, 'results.json'), EventResults).matches
  return results.filter((m) => !applied.has(m.id)).length
}

/** The playoff version: refreshes status.md and saves the pre-round snapshot when one is due. */
function ensurePlayoffSnapshot(eventId: string, stageId: string): LogOutcome['snapshot'] {
  const context = loadPlayoffContext(eventId, stageId)
  const prediction = predictPlayoffs(context.simInput, context.labels)
  writePlayoffStatus(context, prediction)
  if (prediction.currentRound > roundCount(context.stage)) return 'done'
  const started = prediction.sim.bracket.some(
    (m) => m.round === prediction.currentRound && m.winner !== undefined,
  )
  if (started) return 'not-due'
  const status = savePlayoffSnapshot(context, prediction).status
  for (const other of loadStageVersions(context.config, stageId).alongside) {
    alongsideSnapshot(eventId, other.version, () =>
      savePlayoffSnapshot(loadPlayoffContext(eventId, stageId, { version: other.version })),
    )
  }
  return status
}

/** Inserts a line right after the format line of docs/changelog.md (newest first). */
export function appendChangelog(line: string): void {
  const path = repoPath('docs/changelog.md')
  const text = readFileSync(path, 'utf8')
  const marker = '\n- '
  const index = text.indexOf(marker)
  if (index === -1) {
    appendFileSync(path, `${line}\n`)
    return
  }
  writeFileSync(path, `${text.slice(0, index + 1)}${line}\n${text.slice(index + 1)}`)
}
