import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ensureStageTags, eventTagPrefix, stageStartTag } from './stage-tags.ts'

describe('stageStartTag', () => {
  it('follows the existing stage1-start / stage2-start names', () => {
    expect(stageStartTag('stage-1')).toBe('stage1-start')
    expect(stageStartTag('stage-3')).toBe('stage3-start')
    expect(stageStartTag('playoffs')).toBe('playoffs-start')
  })

  it('puts the event prefix in front (default: the event id)', () => {
    expect(stageStartTag('stage-3', 'iem-cologne-2027/')).toBe('iem-cologne-2027/stage3-start')
    expect(eventTagPrefix({ id: 'iem-cologne-2027' })).toBe('iem-cologne-2027/')
    expect(eventTagPrefix({ id: 'pgl-major-singapore-2026', stageTagPrefix: '' })).toBe('')
  })
})

describe('ensureStageTags', () => {
  // A throwaway origin (bare) and a clone, so tags really go over ls-remote and push.
  const event = 'test-event'
  const stages = [
    { id: 'stage-1', name: 'Stage 1' },
    { id: 'stage-2', name: 'Stage 2' },
    { id: 'playoffs', name: 'Playoffs' },
  ]
  let root: string
  let clone: string
  const git = (...args: string[]) =>
    execFileSync('git', args, {
      cwd: clone,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  /** Commits one file (a stage's round 1 snapshot, or any other) and returns the commit. */
  const commit = (file: string) => {
    const path = join(clone, file)
    mkdirSync(join(path, '..'), { recursive: true })
    writeFileSync(path, file)
    git('add', file)
    git('commit', '--quiet', '-m', file)
    return git('rev-parse', 'HEAD')
  }
  const snapshot = (stageId: string) => commit(`data/events/${event}/snapshots/${stageId}-r1.json`)
  const push = () => git('push', '--quiet', 'origin', 'main')
  /** The commit a tag on origin points to (peeled for annotated tags), or '' when it has none. */
  const tagOnOrigin = (tag: string) => {
    const lines = git('ls-remote', '--tags', 'origin', `refs/tags/${tag}`, `refs/tags/${tag}^{}`)
      .split('\n')
      .filter(Boolean)
    const peeled = lines.find((line) => line.endsWith('^{}')) ?? lines[0] ?? ''
    return peeled.split('\t')[0] ?? ''
  }
  // Unprefixed, as PGL Singapore 2026 (`stageTagPrefix: ""`); the prefixed default has its own test.
  const statuses = () =>
    ensureStageTags(event, stages, clone, '').map((o) => `${o.tag} ${o.status}`)

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'cs2-stage-tags-'))
    execFileSync('git', ['init', '--quiet', '--bare', '--initial-branch=main', 'origin.git'], {
      cwd: root,
    })
    execFileSync('git', ['clone', '--quiet', 'origin.git', 'clone'], {
      cwd: root,
      stdio: 'ignore',
    })
    clone = join(root, 'clone')
    git('checkout', '--quiet', '-B', 'main')
    git('config', 'user.name', 'test')
    git('config', 'user.email', 'test@example.com')
    git('config', 'commit.gpgsign', 'false')
    git('config', 'tag.gpgsign', 'false')
    commit('README.md')
    push()
  })

  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('tags the commit that first added the round 1 snapshot, annotated, and pushes it', () => {
    snapshot('stage-1')
    const seeded = snapshot('stage-2')
    commit('data/later-result.json')
    push()
    git('tag', 'stage1-start', 'HEAD~2')
    git('push', '--quiet', 'origin', 'stage1-start')

    expect(statuses()).toEqual([
      'stage1-start exists',
      'stage2-start tagged',
      'playoffs-start not-started',
    ])
    expect(tagOnOrigin('stage2-start')).toBe(seeded)
    expect(git('cat-file', '-t', 'stage2-start')).toBe('tag')
    expect(git('tag', '-l', '--format=%(contents:subject)', 'stage2-start')).toBe(
      'Stage 2 starts: teams seeded, round 1 prediction saved',
    )
    // The next check changes nothing.
    expect(statuses()).toEqual([
      'stage1-start exists',
      'stage2-start exists',
      'playoffs-start not-started',
    ])
  })

  it('never moves a tag origin already has', () => {
    const other = git('rev-parse', 'HEAD')
    snapshot('stage-2')
    push()
    git('tag', 'stage2-start', other)
    git('push', '--quiet', 'origin', 'stage2-start')
    expect(statuses()).toContain('stage2-start exists')
    expect(tagOnOrigin('stage2-start')).toBe(other)
  })

  it('waits until the seeding commit is on origin', () => {
    snapshot('stage-2')
    expect(statuses()).toContain('stage2-start not-started')
    push()
    expect(statuses()).toContain('stage2-start tagged')
  })

  it('replaces a local tag that never reached origin', () => {
    git('tag', 'stage2-start', 'HEAD')
    const seeded = snapshot('stage-2')
    push()
    expect(statuses()).toContain('stage2-start tagged')
    expect(tagOnOrigin('stage2-start')).toBe(seeded)
  })

  it('reports a failure instead of throwing, and the next call sets the tag', () => {
    snapshot('stage-2')
    push()
    const url = git('remote', 'get-url', 'origin')
    git('remote', 'set-url', 'origin', join(root, 'missing.git'))
    const failed = ensureStageTags(event, stages, clone, '')
    expect(failed.every((o) => o.status === 'failed')).toBe(true)

    git('remote', 'set-url', 'origin', url)
    expect(statuses()).toContain('stage2-start tagged')
  })

  it("prefixes tags with the event id by default, so another event's tags never count", () => {
    const seeded = snapshot('stage-2')
    push()
    // An earlier event's unprefixed tag of the same stage.
    git('tag', 'stage2-start', 'HEAD~1')
    git('push', '--quiet', 'origin', 'stage2-start')
    const outcomes = ensureStageTags(event, stages, clone).map((o) => `${o.tag} ${o.status}`)
    expect(outcomes).toContain('test-event/stage2-start tagged')
    expect(tagOnOrigin('test-event/stage2-start')).toBe(seeded)
  })

  it('reports a rejected tag push as failed', () => {
    snapshot('stage-2')
    push()
    // Origin refuses every new tag (a server-side hook), as a missing permission would.
    const hook = join(root, 'origin.git', 'hooks', 'pre-receive')
    writeFileSync(hook, '#!/bin/sh\nexit 1\n', { mode: 0o755 })
    const [, second] = ensureStageTags(event, stages, clone, '')
    expect(second?.status).toBe('failed')
    expect(tagOnOrigin('stage2-start')).toBe('')
  })
})
