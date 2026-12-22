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
    write(worktree, 'data/old.json')
    const status = (root: string, path: string) =>
      run('validate-data.ts', { cwd: main, tool_input: { file_path: join(root, path) } }).status
    expect(status(worktree, 'data/new.json')).toBe(0)
    expect(status(worktree, 'data/old.json')).toBe(2)
    expect(status(main, 'data/new.json')).toBe(2)
  })

  it('says so when the schemas do not load', () => {
    write(worktree, 'data/schemas/index.ts', "import 'not-installed'")
    const result = run('validate-data.ts', {
      cwd: main,
      tool_input: { file_path: join(worktree, 'data/new.json') },
    })
    expect(result.status).toBe(2)
    expect(result.stderr).toContain('not validated')
  })
})

describe('stop-check', () => {
  it("checks unpushed code in the session's worktree, and nothing once it is pushed", () => {
    const remote = join(base, 'remote.git')
    git(base, 'init', '--bare', remote)
    git(main, 'remote', 'add', 'origin', remote)
    const site = join(base, 'site-work')
    git(main, 'worktree', 'add', '-b', 'feat/y', site)
    write(site, 'package.json', JSON.stringify({ scripts: { check: 'exit 1' } }))
    git(site, 'add', 'package.json')
    git(site, 'commit', '-m', 'code')
    const stop = (cwd: string) => run('stop-check.ts', { cwd, session_id: 't' }).stdout
    expect(stop(site)).toContain('"decision":"block"')
    git(site, 'push', 'origin', 'feat/y')
    expect(stop(site)).toBe('')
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
