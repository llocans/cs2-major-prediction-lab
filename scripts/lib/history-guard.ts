/**
 * Guards the record that honest scoring rests on (docs/core/data.md): saved snapshots are never
 * edited, renamed or deleted, and a logged result is never removed from results.json. Results may
 * still change in place (the poller adds decider maps; a wrong score is corrected), so only a
 * missing match ID counts.
 *
 * Runs wherever data changes: the poller before it commits, `npm run validate` before a session
 * commits, and GitHub Actions on every pull request and push to main (`.github/workflows/guard.yml`).
 * The Claude hook `guard-edits.ts` only sees Claude's Edit and Write tools; this sees git.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { repoRoot } from './files.ts'

/**
 * Only the match IDs matter here, so the guard reads just those: a change to the full results
 * schema (and the migration of the file in the same commit) cannot make it fail.
 */
const ResultIds = z.object({ matches: z.array(z.object({ id: z.string() })) })
type ResultIds = z.infer<typeof ResultIds>

const SNAPSHOT = /^data\/events\/[^/]+\/snapshots\//
const RESULTS = /^data\/events\/[^/]+\/results\.json$/

export interface FileChange {
  /** git's --name-status letter: A added, M modified, D deleted, T type changed. */
  status: string
  path: string
}

/** Snapshots may only be added. Renames count as a delete plus an add (`--no-renames`). */
export function snapshotViolations(changes: readonly FileChange[]): string[] {
  return changes
    .filter((change) => SNAPSHOT.test(change.path) && change.status !== 'A')
    .map((change) => {
      const what = change.status === 'D' ? 'deleted' : 'modified'
      return `${change.path}: saved snapshot ${what} (snapshots are never edited or removed)`
    })
}

/** Match IDs in `before` that `after` no longer has (`after` undefined: the file was deleted). */
export function removedResults(path: string, before: ResultIds, after?: ResultIds): string[] {
  const kept = new Set(after?.matches.map((m) => m.id) ?? [])
  return before.matches
    .filter((m) => !kept.has(m.id))
    .map((m) => `${path}: result ${m.id} removed (real results are never removed)`)
}

/**
 * Everything that breaks the rules between `base` and `head` (a commit), or between `base` and the
 * working tree when `head` is omitted. Untracked files are additions and always allowed.
 */
export function historyViolations(base: string, head?: string, cwd = repoRoot): string[] {
  const git = (args: string[]) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const range = head ? [base, head] : [base]
  // -z: NUL-separated "status, path" pairs, with paths never quoted or escaped.
  const fields = git(['diff', '--name-status', '-z', '--no-renames', ...range, '--', 'data/events'])
    .split('\0')
    .filter(Boolean)
  const changes: FileChange[] = []
  for (let i = 0; i + 1 < fields.length; i += 2) {
    changes.push({ status: (fields[i] ?? '').slice(0, 1), path: fields[i + 1] ?? '' })
  }

  const results = changes
    .filter((change) => RESULTS.test(change.path) && change.status !== 'A')
    .flatMap((change) => {
      const before = ResultIds.parse(JSON.parse(git(['show', `${base}:${change.path}`])))
      if (change.status === 'D') return removedResults(change.path, before)
      const text = head
        ? git(['show', `${head}:${change.path}`])
        : readFileSync(join(cwd, change.path), 'utf8')
      return removedResults(change.path, before, ResultIds.parse(JSON.parse(text)))
    })
  return [...snapshotViolations(changes), ...results]
}
