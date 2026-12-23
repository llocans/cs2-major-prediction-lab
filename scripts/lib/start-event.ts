/**
 * Turns a drafted event into a real one: its files move from data/drafts/ to data/events/ (replacing
 * announced.json), its model version becomes the latest params, and its ratings are built. Saves no
 * prediction: the poller does that before round 1. Used by start-event.ts and, in a throwaway copy,
 * by rehearse-event.ts.
 */
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import {
  Benchmarks,
  EventConfig,
  EventResults,
  EventTeams,
  ModelParams,
} from '../../data/schemas/index.ts'
import { hasPlaceholderSeeds, PLACEHOLDER } from './event-seeding.ts'
import { readJson, repoPath, writeJson } from './files.ts'
import { latestParams, loadParams } from './model-versions.ts'
import { validateAllData } from './validate-data.ts'

function run(script: string, ...args: string[]): void {
  const done = spawnSync(process.execPath, [repoPath('scripts', script), ...args], {
    encoding: 'utf8',
  })
  if (done.status !== 0) throw new Error(`${script}: ${done.stderr || done.stdout}`)
}

/** Makes `version` the latest params (data/model/params.json); the old latest goes to the archive. */
export function releaseParams(version: string): void {
  const latest = latestParams()
  if (latest.version === version) return
  const next = loadParams(version)
  const archive = (v: string) => repoPath('data/model/archive', `${v}.json`)
  writeJson(archive(latest.version), ModelParams, latest)
  writeJson(repoPath('data/model/params.json'), ModelParams, next)
  rmSync(archive(version))
}

/** `rehearsal`: allows stand-in seeds (a real start refuses them). */
export function startEvent(eventId: string, options: { rehearsal?: boolean } = {}): void {
  const draft = repoPath('data/drafts', eventId)
  const dir = repoPath('data/events', eventId)
  if (!existsSync(`${draft}/config.json`)) throw new Error(`No draft of ${eventId} in data/drafts/`)
  if (existsSync(`${dir}/config.json`)) throw new Error(`${eventId} is set up already`)
  const config = readJson(`${draft}/config.json`, EventConfig)
  if (!options.rehearsal && hasPlaceholderSeeds(readJson(`${draft}/teams.json`, EventTeams))) {
    throw new Error(
      `${eventId}: its seeds are stand-ins (${PLACEHOLDER} in teams.json); run seed-event.ts first`,
    )
  }
  mkdirSync(dir, { recursive: true })
  cpSync(draft, dir, { recursive: true })
  rmSync(`${dir}/announced.json`, { force: true })
  writeJson(`${dir}/results.json`, EventResults, { schemaVersion: 1, eventId, matches: [] })
  writeJson(`${dir}/benchmarks.json`, Benchmarks, { schemaVersion: 1, eventId, entries: [] })
  // The Teams page shows the latest version's ratings, so the event's own version becomes it.
  const version = config.stages[0]?.model?.version
  if (!version) throw new Error(`${eventId}: its first stage names no model version`)
  releaseParams(version)
  run('research/team-files.ts', eventId)
  run('build-ratings.ts', eventId)
  const { problems } = validateAllData()
  if (problems.length > 0) throw new Error(`not valid: ${problems.join('; ')}`)
  rmSync(draft, { recursive: true })
}
