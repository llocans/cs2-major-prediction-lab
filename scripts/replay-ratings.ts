/**
 * Fills in the early history of a named rating set that started mid-event: the set's first saved
 * point applied every result logged so far at once, so teams knocked out before it have no
 * history points. Replays the set's prior through those results one at a time and writes one
 * point per poll that logged them, dated when the poll logged them (the default-set history file
 * of the commit that added the result), plus the prior itself, dated at the default set's last
 * pre-event build. Every point carries `replay`.
 *
 * First it replays the prior through every saved point in order and compares (ratings, rd, map
 * offsets): nothing is written unless all saved points come back exactly, and the last replayed
 * point equals the first saved one. Saved files are never changed (exclusive create).
 *
 * Usage: node scripts/replay-ratings.ts <event-id> --model <version> [--write]
 * Without --write it prints the check and the points it would add.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { EventResults, Modifiers, Ratings } from '../data/schemas/index.ts'
import { DEFAULT_RATING_SET, ratingSetOf } from '../engine/model-version.ts'
import { checkChain, compareRatings, earlierPoints } from '../engine/ratings/replay-history.ts'
import { readJson, repoPath, repoRoot, toRepoRelative, writeJson } from './lib/files.ts'
import { loadParams } from './lib/model-versions.ts'
import { loadPrior, loadRatings, ratingSetPaths, ratingsHistoryPath } from './lib/ratings-store.ts'

const args = process.argv.slice(2)
const eventId = args[0]
const modelAt = args.indexOf('--model')
const version = modelAt === -1 ? undefined : args[modelAt + 1]
const write = args.includes('--write')
if (!eventId || eventId.startsWith('--') || !version || version.startsWith('--')) {
  console.error('Usage: node scripts/replay-ratings.ts <event-id> --model <version> [--write]')
  process.exit(1)
}

const params = loadParams(version)
const set = ratingSetOf(params)
if (set === DEFAULT_RATING_SET) {
  console.error('The default rating set saves a point after every result; nothing to replay.')
  process.exit(1)
}
const resultsPath = repoPath('data/events', eventId, 'results.json')
const results = readJson(resultsPath, EventResults).matches
const modifiersPath = repoPath('data/model/modifiers.json')
const modifiers = existsSync(modifiersPath) ? readJson(modifiersPath, Modifiers).modifiers : []
const prior = loadPrior(set)

const readHistory = (dir: string) =>
  readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()
    .map((file) => readJson(`${dir}/${file}`, Ratings))
const history = readHistory(ratingSetPaths(set).historyDir)
const saved = history.filter((point) => !point.replay)
const first = saved[0]
if (!first) {
  console.error(`Rating set ${set} has no saved history.`)
  process.exit(1)
}

// Done once: after that the modifiers it used may be cleaned up, so it never replays again.
if (history.some((point) => point.replay)) {
  console.log(`Rating set ${set} already has its replayed points. Nothing to do.`)
  process.exit(0)
}

// 1. The saved points must come back from the prior.
const checks = checkChain(prior, history, results, params, modifiers)
const worst = checks.reduce((a, b) => (b.maxDiff > a.maxDiff ? b : a))
console.log(
  `Check: prior → ${history.length} history point(s) (${saved.length} saved), largest difference ` +
    `${worst.maxDiff} (${worst.where || 'none'} at ${worst.asOf})`,
)
const current = compareRatings(history.at(-1) ?? first, loadRatings(set))
console.log(`Last history point against current.json: largest difference ${current.maxDiff}`)
if (worst.maxDiff > 0 || current.maxDiff > 0) {
  for (const c of checks.filter((c) => c.maxDiff > 0)) {
    console.log(`  ${c.asOf}: ${c.maxDiff} (${c.where})`)
  }
  console.error('Saved history does not replay from the prior. Nothing written.')
  process.exit(1)
}

// 2. When each result was first logged: the default-set history file saved in the commit that
// first added the result to results.json (a poll that logged two results saved one file).
const ids = first.applied ?? []
const loggedAt = new Map<string, string>()
for (const id of ids) {
  const at = loggedTime(id)
  if (!at) {
    console.error(
      `No log time for ${id}: no commit adds it to results.json with one default-set history ` +
        'file (a shallow clone has no history; fetch it all). Nothing written.',
    )
    process.exit(1)
  }
  loggedAt.set(id, at)
}
const defaultHistory = readHistory(ratingSetPaths(DEFAULT_RATING_SET).historyDir)
const firstLog = [...loggedAt.values()].sort()[0] ?? first.asOf
const priorAsOf = defaultHistory
  .filter((point) => point.reason.startsWith('prior') && point.asOf < firstLog)
  .at(-1)?.asOf
if (!priorAsOf) {
  console.error(`No default-set prior build before the first result (${firstLog}).`)
  process.exit(1)
}

// 3. The points, checked against the first saved one.
const priorPath = ratingSetPaths(set).prior
if (!priorPath) throw new Error(`Rating set ${set} has no prior.json`)
const points = earlierPoints(prior, priorAsOf, ids, results, loggedAt, params, modifiers, {
  source: `${toRepoRelative(resultsPath)} from ${toRepoRelative(priorPath)}`,
  model: params.version,
  madeAt: new Date().toISOString().slice(0, 10),
})
const last = points.at(-1)
if (!last || last.asOf >= first.asOf) {
  console.error(`The replayed points do not end before the first saved point (${first.asOf}).`)
  process.exit(1)
}
const join = compareRatings(last, first)
console.log(
  `Last replayed point (${last.asOf}) against the first saved one (${first.asOf}): ` +
    `largest difference ${join.maxDiff}${join.where ? ` (${join.where})` : ''}`,
)
if (join.maxDiff > 0) {
  console.error('The replay does not join the saved history. Nothing written.')
  process.exit(1)
}

for (const point of points) {
  const path = ratingsHistoryPath(point.asOf, set)
  console.log(`${write ? 'write' : 'would write'} ${toRepoRelative(path)}  ${point.reason}`)
  if (write) writeJson(path, Ratings, point, { exclusive: true })
}
if (!write) console.log('Dry run. Add --write to save these points.')

/** The asOf of the default-set history file in the commit that first added result `id`. */
function loggedTime(id: string): string | undefined {
  const git = (...gitArgs: string[]) =>
    execFileSync('git', gitArgs, { cwd: repoRoot, encoding: 'utf8' }).trim()
  const commit = git(
    'log',
    '--reverse',
    '--format=%H',
    `-S"id": "${id}"`,
    '--',
    toRepoRelative(resultsPath),
  ).split('\n')[0]
  if (!commit) return undefined
  const files = git('show', '--name-only', '--diff-filter=A', '--format=', commit)
    .split('\n')
    .filter((file) => /^data\/ratings\/history\/[^/]+\.json$/.test(file))
  if (files.length !== 1) return undefined
  return Ratings.parse(JSON.parse(git('show', `${commit}:${files[0]}`))).asOf
}
