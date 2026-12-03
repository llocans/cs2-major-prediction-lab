/**
 * Splits saved match predictions into their parts (`engine/gap-parts.ts`) and stores them in
 * `data/events/<id>/gap-parts.json`. Each split is rebuilt from the snapshot's own inputs: the
 * ratings saved at its `ratingsAsOf`, the modifiers committed at its `createdAt` and its model
 * version's params. The full layer must equal the snapshot's chance, else the round is skipped with
 * a warning (its inputs could not be rebuilt). Existing entries are never changed.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, globSync, readdirSync } from 'node:fs'
import {
  EventConfig,
  EventGapParts,
  Modifiers,
  type Ratings,
  Ratings as RatingsSchema,
  Snapshot,
  type TeamRating,
} from '../../data/schemas/index.ts'
import { gapChances } from '../../engine/gap-parts.ts'
import { DEFAULT_RATING_SET, ratingSetOf } from '../../engine/model-version.ts'
import { loadVetoStats } from './event-context.ts'
import { readJson, repoPath, repoRoot, writeJson } from './files.ts'
import { loadParams } from './model-versions.ts'
import { loadPrior, ratingSetPaths, ratingsHistoryPath } from './ratings-store.ts'

/** How far the rebuilt full chance may be from the snapshot's (rounding in JSON only). */
const MATCH_TOLERANCE = 1e-9

/** modifiers.json as committed at `when` (the last commit before it), else the current file. */
function modifiersAt(when: string): Modifiers['modifiers'] {
  const path = 'data/model/modifiers.json'
  try {
    const sha = execFileSync('git', ['rev-list', '-1', `--before=${when}`, 'HEAD', '--', path], {
      cwd: repoRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    if (sha) {
      const text = execFileSync('git', ['show', `${sha}:${path}`], {
        cwd: repoRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
      return Modifiers.parse(JSON.parse(text)).modifiers
    }
  } catch {
    // No git history here (a copy without .git): fall back to the current file below.
  }
  const current = repoPath(path)
  return existsSync(current) ? readJson(current, Modifiers).modifiers : []
}

/**
 * Each team's rating before the event's first result. A named set keeps it in prior.json. The
 * default set has none: its last "prior" build in history/ at or before `asOf` (all teams of the
 * event were built there before any result), else the first build that lists the team.
 */
function preEventRatings(set: string, asOf: string): Record<string, TeamRating> {
  if (set !== DEFAULT_RATING_SET) return loadPrior(set).teams
  const { historyDir } = ratingSetPaths(set)
  const builds: Ratings[] = readdirSync(historyDir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => readJson(`${historyDir}/${file}`, RatingsSchema))
    .filter((r) => r.reason.startsWith('prior') || r.reason.startsWith('added missing teams'))
  const teams: Record<string, TeamRating> = {}
  for (const build of builds) {
    for (const [id, rating] of Object.entries(build.teams)) {
      // A later full prior build (before the snapshot) replaces an earlier one; teams added
      // later keep the rating they were first built with.
      if (build.reason.startsWith('prior') && build.asOf <= asOf) teams[id] = rating
      else teams[id] ??= rating
    }
  }
  return teams
}

export interface SplitOutcome {
  added: EventGapParts['entries']
  /** Rounds that could not be split, with why. */
  skipped: string[]
}

/**
 * Splits every snapshot of the event not split yet. `write: false` only returns the entries.
 * Only the stage's own snapshots: alongside versions have no picks.
 */
export function splitSnapshots(eventId: string, options: { write?: boolean } = {}): SplitOutcome {
  const dir = (...parts: string[]) => repoPath('data/events', eventId, ...parts)
  const config = readJson(dir('config.json'), EventConfig)
  const partsPath = dir('gap-parts.json')
  const stored: EventGapParts = existsSync(partsPath)
    ? readJson(partsPath, EventGapParts)
    : { schemaVersion: 1, eventId, entries: [] }
  const snapshots = globSync(`data/events/${eventId}/snapshots/*.json`, { cwd: repoRoot })
    .map((path) => readJson(repoPath(path), Snapshot))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const key = (stageId: string, round: number, version: string, a: string, b: string) =>
    `${stageId}|${round}|${version}|${a < b ? `${a}|${b}` : `${b}|${a}`}`
  const done = new Set(
    stored.entries.map((e) => key(e.stageId, e.round, e.modelVersion, e.teamA, e.teamB)),
  )
  const vetoStats = loadVetoStats()
  const mapPool = config.mapPool.map((map) => map.id)
  const added: EventGapParts['entries'] = []
  const skipped: string[] = []
  const computedAt = new Date().toISOString()

  for (const snapshot of snapshots) {
    const todo = snapshot.matches.filter(
      (m) =>
        !done.has(
          key(snapshot.stageId, snapshot.beforeRound, snapshot.modelVersion, m.teamA, m.teamB),
        ),
    )
    if (todo.length === 0) continue
    const label = `${snapshot.stageId} round ${snapshot.beforeRound} (${snapshot.modelVersion})`
    const params = loadParams(snapshot.modelVersion)
    const set = ratingSetOf(params)
    const ratingsPath = ratingsHistoryPath(snapshot.ratingsAsOf, set)
    if (!existsSync(ratingsPath)) {
      skipped.push(`${label}: no ratings saved at ${snapshot.ratingsAsOf}`)
      continue
    }
    const inputs = {
      ratings: readJson(ratingsPath, RatingsSchema),
      preEvent: preEventRatings(set, snapshot.ratingsAsOf),
      modifiers: modifiersAt(snapshot.createdAt),
      params,
      mapPool,
      veto: config.veto,
      today: snapshot.createdAt.slice(0, 10),
      vetoStats,
    }
    const rows = todo.map((m) => ({ m, chances: gapChances(m.teamA, m.teamB, m.format, inputs) }))
    const off = rows.filter((r) => Math.abs(r.chances.news - r.m.pA) > MATCH_TOLERANCE)
    if (off.length > 0) {
      const worst = Math.max(...off.map((r) => Math.abs(r.chances.news - r.m.pA)))
      skipped.push(
        `${label}: rebuilt chances differ from the snapshot (${off.length} of ${rows.length}, up to ${(worst * 100).toFixed(2)} pp)`,
      )
      continue
    }
    for (const { m, chances } of rows) {
      added.push({
        stageId: snapshot.stageId,
        round: snapshot.beforeRound,
        modelVersion: snapshot.modelVersion,
        teamA: m.teamA,
        teamB: m.teamB,
        // The snapshot's own number, so the last layer is exactly what was predicted.
        chances: { ...chances, news: m.pA },
        computedAt,
      })
    }
  }
  if (options.write !== false && added.length > 0) {
    writeJson(partsPath, EventGapParts, { ...stored, entries: [...stored.entries, ...added] })
  }
  return { added, skipped }
}

/** For the poller and log-odds: splits what is new, warns instead of failing (benchmark only). */
export function splitSnapshotsQuietly(eventId: string): void {
  try {
    const { added, skipped } = splitSnapshots(eventId)
    for (const reason of skipped) console.warn(`gap parts: ${reason}, skipped`)
    if (added.length > 0) console.log(`gap parts: ${added.length} new entries`)
  } catch (error) {
    console.warn(`gap parts: not split (${String(error)})`)
  }
}
