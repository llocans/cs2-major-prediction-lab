/**
 * Scores a stage's snapshots against real results and writes the generated block of
 * data/events/<id>/accuracy.md (the "Lessons" text around it is written by the review-stage skill).
 * Uses engine/track-record.ts, the same scoring the site's Track record page shows.
 * Usage: node scripts/score-stage.ts <event-id> <stage-id>
 */
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs'
import {
  Benchmarks,
  BookmakerOdds,
  EventConfig,
  EventGapParts,
  EventResults,
  EventTeams,
  Snapshot,
} from '../data/schemas/index.ts'
import { displayOdds, stageMarketPicks } from '../engine/market-picks.ts'
import { stageSeeds } from '../engine/swiss/stage-seeds.ts'
import { swissStandings } from '../engine/swiss/standings.ts'
import { stageTrackRecord } from '../engine/track-record.ts'
import { readJson, repoPath, repoRoot } from './lib/files.ts'

const [eventId, stageId] = process.argv.slice(2)
if (!eventId || !stageId) {
  console.error('Usage: node scripts/score-stage.ts <event-id> <stage-id>')
  process.exit(1)
}

const dir = repoPath('data/events', eventId)
const config = readJson(`${dir}/config.json`, EventConfig)
const stage = config.stages.find((s) => s.id === stageId)
if (!stage) throw new Error(`${eventId}: no stage "${stageId}"`)
const results = readJson(`${dir}/results.json`, EventResults).matches
const teams = readJson(`${dir}/teams.json`, EventTeams)
const benchmarks = existsSync(`${dir}/benchmarks.json`)
  ? readJson(`${dir}/benchmarks.json`, Benchmarks).entries
  : []
const snapshots = globSync(`data/events/${eventId}/snapshots/${stageId}-r*.json`, {
  cwd: repoRoot,
}).map((path) => readJson(repoPath(path), Snapshot))
if (snapshots.length === 0) throw new Error(`No snapshots for ${stageId}`)

// Pre-stage advance odds are a Swiss measure; playoff stages are scored on their matches only.
const standings =
  stage.type === 'swiss'
    ? swissStandings(
        stageSeeds(teams.participants, stageId),
        results.filter((m) => m.stageId === stageId),
        stage,
      )
    : []
const complete = standings.length > 0 && standings.every((s) => s.status !== 'active')
const advanced = complete
  ? new Set(standings.filter((s) => s.status === 'advanced').map((s) => s.teamId))
  : undefined
const record = stageTrackRecord(stageId, snapshots, results, benchmarks, advanced)

// Value picks by their main reason, the part of the model that adds the most to the gap
// (docs/model.md, "Why the model differs from the market"): the same prices and picks as the
// Market odds page.
const bookmaker = existsSync(`${dir}/bookmaker-odds.json`)
  ? readJson(`${dir}/bookmaker-odds.json`, BookmakerOdds).entries
  : []
const gapParts = existsSync(`${dir}/gap-parts.json`)
  ? readJson(`${dir}/gap-parts.json`, EventGapParts).entries
  : []
const picks = stage.marketRule
  ? stageMarketPicks(
      stageId,
      stage.marketRule,
      snapshots,
      displayOdds(bookmaker, benchmarks),
      results,
      gapParts,
    )
  : undefined
const REASON_NAME = {
  rating: 'Rating before the event',
  results: 'Results at this event',
  maps: 'Maps',
  news: 'News',
} as const
const units = (x: number) => `${x >= 0 ? '+' : ''}${x.toFixed(1)}`
const pickLines = (() => {
  if (!picks || picks.picks === 0) return ['Value picks: none']
  const played = picks.rounds.flatMap((r) => r.matches).filter((m) => m.pickWon !== undefined)
  const unsplit = played.filter((m) => m.pickReason === undefined).length
  return [
    'Value picks by main reason, the part of the model that adds the most to the gap (played picks):',
    '',
    '| Part | Picks | Won | Model expected | Market expected | Units |',
    '|---|---|---|---|---|---|',
    ...picks.byReason
      .map((t) => {
        const rows = played.filter((m) => m.pickReason === t.reason)
        const chance = (m: (typeof rows)[number], p: number) => (m.pick === m.teamA ? p : 1 - p)
        const model = rows.reduce((sum, m) => sum + chance(m, m.modelA), 0)
        const market = rows.reduce((sum, m) => sum + chance(m, m.marketA ?? 0.5), 0)
        return rows.length === 0
          ? undefined
          : `| ${REASON_NAME[t.reason]} | ${rows.length} | ${t.won} | ${model.toFixed(1)} | ${market.toFixed(1)} | ${units(t.units)} |`
      })
      .filter((line) => line !== undefined),
    ...(unsplit > 0
      ? [
          '',
          `${unsplit} played pick(s) without a split prediction (gap-parts.json) are not in the table.`,
        ]
      : []),
  ]
})()

const name = (id: string) => teams.participants.find((p) => p.teamId === id)?.displayName ?? id
const f3 = (x: number | undefined) => (x === undefined ? 'n/a' : x.toFixed(3))
const pct = (x: number | undefined) => (x === undefined ? 'n/a' : `${Math.round(x * 100)}%`)
const scored = record.rounds.reduce((sum, r) => sum + r.matches.length, 0)
const playedRounds = record.rounds.filter((r) => r.matches.length > 0)

const forfeits = results.filter((m) => m.stageId === stageId && m.forfeit).length
const lines = [
  `<!-- score:${stageId}:start (generated by scripts/score-stage.ts; do not edit) -->`,
  `### ${stage.name}: scores (${new Date().toISOString().slice(0, 10)})`,
  '',
  `- Matches scored: ${scored} from ${record.snapshotRounds.length} snapshot(s); ${record.pending} still to play${forfeits > 0 ? `; ${forfeits} forfeited, not scored` : ''}`,
  `- Brier (matches): ${f3(record.brier)} · coin flip 0.250 · favourite hit rate ${pct(record.hitRate)}`,
  record.market
    ? `- Same ${record.market.matches} matches, market benchmark: model ${f3(record.market.model)} vs market ${f3(record.market.market)}`
    : '- Market benchmark: no entries in benchmarks.json',
  record.advance
    ? `- Brier (advance, pre-stage snapshot): ${f3(record.advance.brier)}`
    : stage.type === 'swiss'
      ? '- Advance odds: scored once the stage is complete'
      : '- Advance odds: not applicable (single elimination)',
  '',
  'Per round:',
  '',
  '| Round | Matches | Favourite won | Brier |',
  '|---|---|---|---|',
  ...playedRounds.map((r) => `| ${r.round} | ${r.matches.length} | ${r.hits} | ${f3(r.brier)} |`),
  '',
  'Calibration (matches):',
  '',
  '| Predicted | Matches | Avg predicted | Happened |',
  '|---|---|---|---|',
  ...record.calibration.map(
    (b) =>
      `| ${pct(b.from)}-${pct(b.to)} | ${b.count} | ${pct(b.predicted)} | ${pct(b.observed)} |`,
  ),
  '',
  ...pickLines,
  '',
  'Upsets (the winner had under 40%):',
  ...(record.upsets.length
    ? record.upsets.map(
        (m) =>
          `- R${m.round} ${name(m.winner)} beat ${name(m.winner === m.teamA ? m.teamB : m.teamA)} (we gave ${pct(m.pWinner)})`,
      )
    : ['- none']),
  `<!-- score:${stageId}:end -->`,
]

const accuracyPath = `${dir}/accuracy.md`
const existing = existsSync(accuracyPath)
  ? readFileSync(accuracyPath, 'utf8')
  : `# ${config.name}: accuracy\n\nScores are generated; lessons below each block are written in the stage review.\n`
const block = lines.join('\n')
const pattern = new RegExp(`<!-- score:${stageId}:start[\\s\\S]*?<!-- score:${stageId}:end -->`)
const next = pattern.test(existing)
  ? existing.replace(pattern, block)
  : `${existing.trimEnd()}\n\n${block}\n\n#### Lessons\n- (written in the stage review)\n`
writeFileSync(accuracyPath, next)
console.log(block)
