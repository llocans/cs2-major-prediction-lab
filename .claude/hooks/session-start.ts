/**
 * SessionStart hook: prints the newest event status.md so every session starts with the current state,
 * plus the open findings of the last checkup (data/checkup.md, written by the cleanup skill), plus
 * the git state, with a warning when the folder already has uncommitted changes: several chats in one
 * folder overwrite each other's branch and files (CLAUDE.md, golden rule 13), and a list of worktrees
 * and branches whose work is already merged (`scripts/lib/merged-branches.ts`), plus the main
 * chat's coordinator state (`.claude/state/coordinator.md`, git-ignored; the `coordinator` skill), so
 * the main chat can be cleared and carry on coordinating its sessions.
 * Output on stdout is added to Claude's context. Silent if there is nothing to show.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, globSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import {
  BRANCH_FORMAT,
  mergedBranches,
  mergedWarning,
  parseBranches,
  parseWorktrees,
} from '../../scripts/lib/merged-branches.ts'
import { type HookInput, sessionRoot } from './checkout.ts'

const input = JSON.parse(readFileSync(0, 'utf8')) as HookInput
const projectDir = sessionRoot(input) ?? process.cwd()
const files = globSync('data/events/*/status.md', { cwd: projectDir })
  .map((file) => ({ file, mtime: statSync(join(projectDir, file)).mtimeMs }))
  .sort((a, b) => b.mtime - a.mtime)

const newest = files[0]
if (newest) {
  const text = readFileSync(join(projectDir, newest.file), 'utf8')
  process.stdout.write(`Current event status (${newest.file}):\n\n${text.slice(0, 4000)}`)
}

const checkup = join(projectDir, 'data/checkup.md')
if (existsSync(checkup)) {
  const text = readFileSync(checkup, 'utf8')
  if (!text.includes('- No findings.')) {
    process.stdout.write(
      `\n\nOpen checkup findings (data/checkup.md). Raise them with the user; fixes go through a PR:\n\n${text.slice(0, 3000)}`,
    )
  }
}

// The main chat writes this before it clears itself (on /clear this hook runs again).
// Always the main folder's file, wherever that chat's shell was when it cleared.
const coordinator = join(
  process.env.CLAUDE_PROJECT_DIR ?? projectDir,
  '.claude/state/coordinator.md',
)
if (existsSync(coordinator)) {
  const text = readFileSync(coordinator, 'utf8')
  process.stdout.write(
    `\n\nCoordinator state (.claude/state/coordinator.md, written by the main chat before it cleared). If you are the main chat in this folder (not a worktree, not a session it started), carry on from it with the coordinator skill; other chats ignore it:\n\n${text.slice(0, 8000)}`,
  )
}

/** Git output, or undefined when git is unavailable here (then the state is simply not shown). */
function git(args: string[], timeout?: number): string | undefined {
  try {
    return execFileSync('git', args, {
      cwd: projectDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout,
    }).trimEnd()
  } catch {
    return undefined
  }
}

const branch = git(['branch', '--show-current'])
if (branch !== undefined) {
  const changed = (git(['status', '--porcelain']) ?? '').split('\n').filter(Boolean)
  const porcelain = git(['worktree', 'list', '--porcelain']) ?? ''
  const worktrees = porcelain.split('\n').filter((line) => line.startsWith('worktree ')).length
  process.stdout.write(
    `\n\nGit: branch ${branch || '(detached)'}, ${changed.length} uncommitted file(s), ${worktrees} worktree(s).`,
  )
  if (changed.length > 0) {
    process.stdout.write(
      `\nThis folder already has uncommitted changes this session did not make: another chat may be working here. Do not switch branches, stash, reset or commit them. Do your work in your own worktree (\`git worktree add <dir> -b <branch> origin/main\`) and commit only your own files by path. Tell the user.\nChanged: ${changed.slice(0, 15).join(', ')}`,
    )
  }

  // Merged work left behind. The fetch drops remote branches deleted on merge (offline: skipped,
  // then the last known state is used).
  git(['fetch', '--prune', '--quiet', 'origin'], 5000)
  const merged = mergedBranches(
    parseBranches(git(['for-each-ref', `--format=${BRANCH_FORMAT}`, 'refs/heads']) ?? ''),
    new Set(
      (git(['branch', '--merged', 'origin/main', '--format=%(refname:short)']) ?? '')
        .split('\n')
        .filter(Boolean),
    ),
  )
  const warning = mergedWarning(merged, parseWorktrees(porcelain))
  if (warning) process.stdout.write(`\n${warning}`)
}
