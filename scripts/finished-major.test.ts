/**
 * PGL Major Singapore 2026 is over: its ratings and result ids stay as they were, and its saved
 * predictions can still be rebuilt from the stored inputs. Fails when work on another event (new
 * team stats, model params, ratings) changes what the Major's pages show.
 */
import { createHash } from 'node:crypto'
import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { EventConfig, EventResults, Ratings, Snapshot } from '../data/schemas/index.ts'
import { gapChances } from '../engine/gap-parts.ts'
import { matchId, matchIdPrefix } from '../engine/match-id.ts'
import { ratingSetOf } from '../engine/model-version.ts'
import { loadVetoStats } from './lib/event-context.ts'
import { readJson, repoPath } from './lib/files.ts'
import { loadParams } from './lib/model-versions.ts'
import { ratingsHistoryPath } from './lib/ratings-store.ts'

const dir = 'data/events/pgl-major-singapore-2026'
const config = readJson(repoPath(dir, 'config.json'), EventConfig)
const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

describe('PGL Major Singapore 2026 stays as it finished', () => {
  // Taken 2026-12-22, after the final (2026-12-13).
  it.each([
    [
      'data/ratings/current.json',
      'c5bf1b52ff7bbf92a7880206dc8febe8399eb3363591a2fe6ef989f63c4f1919',
    ],
    [
      'data/ratings/sets/0.3/prior.json',
      'b2a9aeb2a7eb1fc0bdf0f6d06d99d03bf84fe87317d0effc5d0f033a042307af',
    ],
    [
      'data/ratings/sets/0.3/current.json',
      '7568d62afa312cfd7a1e378ad802d266f9afa563c174c743eb6849c6dd62a80c',
    ],
    [
      'data/ratings/sets/0.4/prior.json',
      '2546ce86ff79efcc6513f404615a05e9104e4e38c7bca6b93ff844d19d71c5a2',
    ],
    [
      'data/ratings/sets/0.4/current.json',
      '71694a50b91bb36123accdd8372c06c8efddb4578982db0fefc55ccc4279e9dc',
    ],
  ])('%s is unchanged', (file, hash) => {
    expect(sha256(readFileSync(repoPath(file), 'utf8'))).toBe(hash)
  })

  it("every result keeps its id, and today's code still gives the same one", () => {
    const { matches } = readJson(repoPath(dir, 'results.json'), EventResults)
    expect(sha256(matches.map((m) => m.id).join('\n'))).toBe(
      '1cdbdfdf841acc7568804895e6f92110c8aa9a1c475360204346f41ef65b1be5',
    )
    const prefix = matchIdPrefix(config)
    for (const match of matches) {
      const thirdPlace = match.id.endsWith('-third')
      expect(matchId(prefix, { ...match, thirdPlace })).toBe(match.id)
    }
  })

  // The playoffs had no active modifiers, so their inputs are all still in the repo.
  const snapshots = globSync(`${dir}/snapshots/{,alongside/*/}playoffs-r*.json`, {
    cwd: repoPath(),
  }).sort()
  it('has its playoff predictions in four model versions', () => {
    expect(snapshots).toHaveLength(12)
  })
  it.each(snapshots)('%s can be rebuilt from the stored inputs', (file) => {
    const snapshot = readJson(repoPath(file), Snapshot)
    const params = loadParams(snapshot.modelVersion)
    const ratings = readJson(ratingsHistoryPath(snapshot.ratingsAsOf, ratingSetOf(params)), Ratings)
    for (const match of snapshot.matches) {
      const rebuilt = gapChances(match.teamA, match.teamB, match.format, {
        ratings,
        preEvent: ratings.teams,
        modifiers: [],
        params,
        mapPool: config.mapPool.map((map) => map.id),
        veto: config.veto,
        today: snapshot.createdAt.slice(0, 10),
        vetoStats: loadVetoStats(params),
      }).news
      expect(rebuilt).toBeCloseTo(match.pA, 9)
    }
  })
})
