/**
 * Golden rule 7: a known-good state is tagged before each stage. That state is the commit that seeds
 * a stage, which is the commit that first adds its round 1 snapshot (`snapshots/<stage>-r1.json`,
 * saved with the seeds when the previous stage advances). This sets a missing `<stage>-start` tag on
 * that commit, once the commit is on origin's main.
 *
 * It works from git history alone, so every poll can run it: a tag that failed once is set by the
 * next check, and a run that died between its push and the tag loses nothing.
 */
import { execFileSync } from 'node:child_process'
import { repoRoot } from './files.ts'

/** Network calls (ls-remote, push) give up after this, so a hung remote never stalls a poll. */
const NETWORK_TIMEOUT_MS = 30_000

/**
 * The tag that marks a stage's start: `stage-3` → `<prefix>stage3-start`, `playoffs` →
 * `<prefix>playoffs-start`.
 */
export function stageStartTag(stageId: string, prefix = ''): string {
  return `${prefix}${stageId.replaceAll('-', '')}-start`
}

/**
 * An event's tag prefix: its config's `stageTagPrefix`, else `<event id>/` (PGL Singapore 2026 sets
 * "" and keeps `stage3-start`), so a second event's tags never collide with the first's.
 */
export function eventTagPrefix(config: { id: string; stageTagPrefix?: string }): string {
  return config.stageTagPrefix ?? `${config.id}/`
}

export type StageTagOutcome =
  /** Set on `sha` and pushed in this call. */
  | { stageId: string; tag: string; status: 'tagged'; sha: string }
  /** Origin has the tag already: never moved. */
  | { stageId: string; tag: string; status: 'exists' }
  /** No round 1 snapshot on origin's main yet: the stage is not seeded. */
  | { stageId: string; tag: string; status: 'not-started' }
  /** Git or the network failed; the next call tries again. */
  | { stageId: string; tag: string; status: 'failed'; error: string }

export interface StageRef {
  id: string
  name: string
}

/** Sets every missing `<stage>-start` tag of an event's stages. Never throws for git failures. */
export function ensureStageTags(
  eventId: string,
  stages: readonly StageRef[],
  cwd = repoRoot,
  prefix = `${eventId}/`,
): StageTagOutcome[] {
  const git = (args: string[], timeout?: number) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', timeout }).trim()

  let onOrigin: Set<string>
  try {
    onOrigin = new Set(
      git(['ls-remote', '--tags', 'origin'], NETWORK_TIMEOUT_MS)
        .split('\n')
        .map((line) =>
          line
            .split('\t')[1]
            ?.replace(/^refs\/tags\//, '')
            .replace(/\^\{\}$/, ''),
        )
        .filter((tag): tag is string => Boolean(tag)),
    )
  } catch (error) {
    const message = `could not list origin's tags: ${String(error).slice(0, 250)}`
    return stages.map((s) => ({
      stageId: s.id,
      tag: stageStartTag(s.id, prefix),
      status: 'failed',
      error: message,
    }))
  }

  return stages.map((stage): StageTagOutcome => {
    const tag = stageStartTag(stage.id, prefix)
    if (onOrigin.has(tag)) return { stageId: stage.id, tag, status: 'exists' }
    try {
      const snapshot = `data/events/${eventId}/snapshots/${stage.id}-r1.json`
      // Oldest first commit on origin's main that added the snapshot (snapshots are never edited).
      const sha = git(['log', 'origin/main', '--diff-filter=A', '--format=%H', '--', snapshot])
        .split('\n')
        .filter(Boolean)
        .at(-1)
      if (!sha) return { stageId: stage.id, tag, status: 'not-started' }
      const message = `${stage.name} starts: teams seeded, round 1 prediction saved`
      // --force only replaces a local tag that never reached origin (e.g. an earlier failed push).
      git(['tag', '--force', '--annotate', tag, sha, '--message', message])
      git(['push', '--quiet', 'origin', `refs/tags/${tag}`], NETWORK_TIMEOUT_MS)
      return { stageId: stage.id, tag, status: 'tagged', sha }
    } catch (error) {
      return { stageId: stage.id, tag, status: 'failed', error: String(error).slice(0, 300) }
    }
  })
}
