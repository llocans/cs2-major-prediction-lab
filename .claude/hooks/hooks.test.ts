import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type HookInput, sessionRoot } from './checkout.ts'

/** A throwaway repo on main with a second worktree on `feat/x`, and an unrelated repo. */
let base: string
let main: string
let worktree: string
let unrelated: string

const snapshot = 'data/events/ev/snapshots/stage-1-r1.json'

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], {
    cwd,
    stdio: 'ignore',
  })
const write = (root: string, path: string, text = '{}') => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}
const run = (hook: string, input: HookInput) =>
  spawnSync(process.execPath, [join(import.meta.dirname, hook)], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: main },
  })

beforeAll(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), 'cs2-hooks-')))
  main = join(base, 'main')
  worktree = join(base, 'preview')
  unrelated = join(base, 'unrelated')
  for (const repo of [main, unrelated]) {
    write(repo, snapshot)
    write(repo, 'docs/core/data.md', '# Data')
    git(repo, 'init', '-b', 'main')
    git(repo, 'add', '.')
    git(repo, 'commit', '-m', 'init')
  }
  git(main, 'worktree', 'add', '-b', 'feat/x', worktree)
})
afterAll(() => rmSync(base, { recursive: true, force: true }))

describe('guard-edits', () => {
  const denied = (path: string, cwd = main) => {
    const result = run('guard-edits.ts', { cwd, tool_input: { file_path: path } })
    expect(result.status, result.stderr).toBe(0)
    return result.stdout.includes('"permissionDecision":"deny"')
  }

  it('denies saved snapshots in the main folder and in another worktree', () => {
    expect(denied(join(main, snapshot))).toBe(true)
    expect(denied(join(worktree, snapshot))).toBe(true)
    expect(denied(snapshot, worktree)).toBe(true)
  })

  it('allows new snapshots, also in a folder that does not exist yet', () => {
    expect(denied(join(main, 'data/events/ev/snapshots/stage-1-r2.json'))).toBe(false)
    expect(denied(join(worktree, 'data/events/new/snapshots/stage-1-r1.json'))).toBe(false)
  })

  it("judges docs/core by the branch of the file's own checkout", () => {
    const core = 'docs/core/data.md'
    expect(denied(join(main, core))).toBe(true)
    expect(denied(join(worktree, core))).toBe(false)
    // The main folder on core/*, and main checked out in the other worktree.
    git(main, 'switch', '-c', 'core/topic')
    git(worktree, 'switch', 'main')
    try {
      expect(denied(join(main, core))).toBe(false)
      expect(denied(join(worktree, core))).toBe(true)
    } finally {
      git(worktree, 'switch', 'feat/x')
      git(main, 'switch', 'main')
    }
  })

  it('leaves other files and other repositories alone', () => {
    expect(denied(join(main, 'docs/model.md'))).toBe(false)
    expect(denied(join(unrelated, snapshot))).toBe(false)
    expect(denied(join(unrelated, 'docs/core/data.md'))).toBe(false)
  })
})

describe('validate-data', () => {
  it("uses the schemas of the file's own checkout", () => {
    // The worktree's branch knows a file that the main folder's schemas do not.
    const schemas = (known: string) =>
      `export const schemaForPath = (p: string) =>
        p === '${known}' ? { safeParse: () => ({ success: true }) } : undefined`
    write(main, 'data/schemas/index.ts', schemas('data/old.json'))
    write(worktree, 'data/schemas/index.ts', schemas('data/new.json'))
    write(main, 'data/new.json')
    write(worktree, 'data/new.json')
    const status = (root: string) =>
      run('validate-data.ts', { cwd: main, tool_input: { file_path: join(root, 'data/new.json') } })
        .status
    expect(status(worktree)).toBe(0)
    expect(status(main)).toBe(2)
  })
})

describe('sessionRoot', () => {
  it("is the session's own worktree, else the project folder", () => {
    const before = process.env.CLAUDE_PROJECT_DIR
    process.env.CLAUDE_PROJECT_DIR = main
    try {
      expect(sessionRoot({ cwd: join(worktree, 'data/events') })).toBe(worktree)
      expect(sessionRoot({ cwd: main })).toBe(main)
      expect(sessionRoot({ cwd: unrelated })).toBe(main)
      expect(sessionRoot({})).toBe(main)
    } finally {
      if (before === undefined) delete process.env.CLAUDE_PROJECT_DIR
      else process.env.CLAUDE_PROJECT_DIR = before
    }
  })
})
