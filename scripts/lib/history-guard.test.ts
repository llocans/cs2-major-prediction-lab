import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { EventResults } from '../../data/schemas/index.ts'
import { historyViolations, removedResults, snapshotViolations } from './history-guard.ts'

const match = (id: string) => ({
  id,
  stageId: 'stage-1',
  round: 1,
  teamA: 'aaa',
  teamB: 'bbb',
  format: 'bo1',
  maps: [{ map: 'mirage', scoreA: 13, scoreB: 7 }],
  winner: 'aaa',
  source: { name: 'test', retrievedAt: '2026-12-01' },
})
const results = (...ids: string[]) =>
  ({ schemaVersion: 1, eventId: 'ev', matches: ids.map(match) }) as unknown as EventResults

describe('snapshotViolations', () => {
  it('allows new snapshots and flags any other change to one', () => {
    const dir = 'data/events/ev/snapshots'
    expect(
      snapshotViolations([
        { status: 'A', path: `${dir}/stage-2-r1.json` },
        { status: 'A', path: `${dir}/alongside/0.2.0/stage-2-r1.json` },
        { status: 'M', path: 'data/events/ev/results.json' },
        { status: 'M', path: `${dir}/stage-1-r1.json` },
        { status: 'D', path: `${dir}/alongside/0.1.0/stage-1-r2.json` },
        { status: 'T', path: `${dir}/stage-1-r3.json` },
      ]),
    ).toEqual([
      `${dir}/stage-1-r1.json: saved snapshot modified (snapshots are never edited or removed)`,
      `${dir}/alongside/0.1.0/stage-1-r2.json: saved snapshot deleted (snapshots are never edited or removed)`,
      `${dir}/stage-1-r3.json: saved snapshot modified (snapshots are never edited or removed)`,
    ])
  })
})

describe('removedResults', () => {
  it('flags match IDs that disappeared, and every match of a deleted file', () => {
    expect(removedResults('r.json', results('a', 'b'), results('b', 'c'))).toEqual([
      'r.json: result a removed (real results are never removed)',
    ])
    expect(removedResults('r.json', results('a', 'b'))).toHaveLength(2)
    expect(removedResults('r.json', results('a'), results('a'))).toEqual([])
  })
})

describe('historyViolations', () => {
  let repo: string
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  const write = (path: string, content: unknown) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(join(repo, path), JSON.stringify(content))
  }
  const commit = (message: string) => {
    git('add', '--all')
    git('commit', '--quiet', '-m', message)
    return git('rev-parse', 'HEAD').trim()
  }
  const snap = 'data/events/ev/snapshots/stage-1-r1.json'
  const res = 'data/events/ev/results.json'
  let base: string

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'cs2-history-guard-'))
    git('init', '--quiet', '--initial-branch=main')
    git('config', 'user.name', 'test')
    git('config', 'user.email', 'test@example.com')
    git('config', 'commit.gpgsign', 'false')
    write(snap, { round: 1 })
    write(res, results('a', 'b'))
    base = commit('base')
  })

  afterEach(() => rmSync(repo, { recursive: true, force: true }))

  it('passes new snapshots, new results and results changed in place', () => {
    write('data/events/ev/snapshots/stage-1-r2.json', { round: 2 })
    // A score corrected in place, as a fix or the poller's decider backfill changes a result.
    const changed = results('a', 'b', 'c')
    const first = changed.matches[0]
    if (first) changed.matches[0] = { ...first, maps: [{ map: 'mirage', scoreA: 13, scoreB: 9 }] }
    write(res, changed)
    expect(historyViolations(base, commit('next'), repo)).toEqual([])
  })

  it('flags an edited snapshot and a removed result between two commits', () => {
    write(snap, { round: 1, edited: true })
    write(res, results('b'))
    expect(historyViolations(base, commit('bad'), repo)).toEqual([
      `${snap}: saved snapshot modified (snapshots are never edited or removed)`,
      `${res}: result a removed (real results are never removed)`,
    ])
  })

  it('flags every result of a deleted results file, and parses unusual paths', () => {
    git('rm', '--quiet', res)
    write('data/events/ev/snapshots/stage 1 r2 «new».json', { round: 2 })
    expect(historyViolations(base, commit('drop'), repo)).toEqual([
      `${res}: result a removed (real results are never removed)`,
      `${res}: result b removed (real results are never removed)`,
    ])
  })

  it('flags a renamed snapshot as a deletion', () => {
    git('mv', snap, 'data/events/ev/snapshots/renamed.json')
    expect(historyViolations(base, commit('rename'), repo)).toEqual([
      `${snap}: saved snapshot deleted (snapshots are never edited or removed)`,
    ])
  })

  it('checks the working tree against a commit when no head is given', () => {
    expect(historyViolations('HEAD', undefined, repo)).toEqual([])
    unlinkSync(join(repo, snap))
    unlinkSync(join(repo, res))
    expect(historyViolations('HEAD', undefined, repo)).toEqual([
      `${snap}: saved snapshot deleted (snapshots are never edited or removed)`,
      `${res}: result a removed (real results are never removed)`,
      `${res}: result b removed (real results are never removed)`,
    ])
  })
})
