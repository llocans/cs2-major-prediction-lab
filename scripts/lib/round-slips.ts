/**
 * One batch of bet slips for a round, from its value picks, frozen in `data/events/<id>/slips.json`
 * (never edited later, like snapshots). Built after every odds reading (`round-odds.ts`): the pool is
 * the round's value picks read before their kickoff, not started and not already in a slip
 * (`engine/bet-slips.ts`). Uses the bookmaker's own decimal odds from the git-ignored local file when
 * every pick has them, else margin-free odds.
 */
import { existsSync, globSync } from 'node:fs'
import {
  BookmakerOdds,
  EventConfig,
  EventResults,
  EventSlips,
  LocalMarketOdds,
  Snapshot,
} from '../../data/schemas/index.ts'
import {
  buildSlips,
  type PoolOdds,
  type SlipRule,
  slipOutcome,
  slipPool,
  winnersByPair,
} from '../../engine/bet-slips.ts'
import { type MarketStage, stageMarketPicks } from '../../engine/market-picks.ts'
import { readJson, repoPath, repoRoot, writeJson } from './files.ts'

const pair = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)
const names = (legs: ReadonlyArray<{ pick: string; chance: number }>) =>
  legs.map((l) => `${l.pick} ${(l.chance * 100).toFixed(0)}%`).join(', ')
/** UTC to the second, as every time in the odds and slips files. */
export const isoSeconds = (time: Date) => time.toISOString().replace(/\.\d+Z$/, 'Z')

function loadStage(eventId: string, stageId: string) {
  const dir = (...parts: string[]) => repoPath('data/events', eventId, ...parts)
  const config = readJson(dir('config.json'), EventConfig)
  const marketRule = config.stages.find((s) => s.id === stageId)?.marketRule
  if (!marketRule) throw new Error(`${eventId}: stage "${stageId}" has no marketRule`)
  const snapshots = globSync(`data/events/${eventId}/snapshots/*.json`, { cwd: repoRoot }).map(
    (path) => readJson(repoPath(path), Snapshot),
  )
  const odds = readJson(dir('bookmaker-odds.json'), BookmakerOdds).entries.filter(
    (o) => o.stageId === stageId,
  )
  const results = readJson(dir('results.json'), EventResults).matches
  const record: MarketStage = stageMarketPicks(stageId, marketRule, snapshots, odds, results)
  return { dir, marketRule, odds, results, record }
}

/**
 * Builds the round's next batch as of `now`; does nothing when the stage has no slips rule.
 * `realOnly` (the poller): only picks whose decimal odds from their logged reading are on this
 * machine. A later check runs on another one without them, and at margin-free odds every value pick
 * passes the value check, also one just rejected at the real odds.
 */
export function buildRoundSlips(
  eventId: string,
  stageId: string,
  round: number,
  now = new Date(),
  options: { realOnly?: boolean } = {},
): void {
  const { dir, marketRule, odds, record } = loadStage(eventId, stageId)
  const rule = marketRule.slips
  if (!rule) {
    console.log(`${stageId}: no slips rule in marketRule, nothing to build`)
    return
  }
  const localPath = dir('local', 'market-odds.json')
  const local = existsSync(localPath) ? readJson(localPath, LocalMarketOdds).entries : []
  const realOdds = (m: { teamA: string; teamB: string }) =>
    local.find(
      (l) =>
        l.stageId === stageId &&
        l.round === round &&
        pair(l.teamA, l.teamB) === pair(m.teamA, m.teamB),
    )
  const slipsPath = dir('slips.json')
  const file: EventSlips = existsSync(slipsPath)
    ? readJson(slipsPath, EventSlips)
    : { schemaVersion: 1, eventId, batches: [] }
  const earlier = file.batches.filter((b) => b.stageId === stageId && b.round === round)
  const matches = record.rounds.find((r) => r.round === round)?.matches ?? []
  const builtAt = isoSeconds(now)
  /** The pool at the bookmaker's own odds where saved locally, or at margin-free odds. */
  const poolAt = (useReal: boolean) =>
    slipPool(
      matches,
      odds
        .filter((o) => o.round === round)
        .map((o): PoolOdds => {
          const real = useReal ? realOdds(o) : undefined
          const [oddsA, oddsB] = real
            ? real.teamA === o.teamA
              ? [real.oddsA, real.oddsB]
              : [real.oddsB, real.oddsA]
            : [1 / o.pA, 1 / (1 - o.pA)]
          return {
            teamA: o.teamA,
            teamB: o.teamB,
            oddsA,
            oddsB,
            observedAt: o.observedAt ?? `${o.source.retrievedAt}T00:00:00Z`,
            startsAt: o.startsAt,
          }
        }),
      earlier.flatMap((b) => b.slips.flatMap((s) => s.legs)),
      builtAt,
    )
  const candidates = poolAt(false)
  const sameReading = (c: { teamA: string; teamB: string }) => {
    const entry = odds.find(
      (o) => o.round === round && pair(o.teamA, o.teamB) === pair(c.teamA, c.teamB),
    )
    return entry?.observedAt !== undefined && realOdds(c)?.observedAt === entry.observedAt
  }
  const marginFreePool = options.realOnly ? candidates.filter(sameReading) : candidates
  if (candidates.length > 0 && marginFreePool.length === 0) {
    console.log(`${stageId} round ${round}: no real odds here, slips wait for the next reading`)
    return
  }
  // Real odds only when every pick in the pool has them; one value check for the whole batch.
  const useReal = marginFreePool.length > 0 && marginFreePool.every((c) => realOdds(c))
  const inPool = new Set(marginFreePool.map((c) => pair(c.teamA, c.teamB)))
  const pool = useReal
    ? poolAt(true).filter((c) => inPool.has(pair(c.teamA, c.teamB)))
    : marginFreePool
  if (pool.length === 0 && earlier.length > 0) {
    console.log(`${stageId} round ${round}: no value picks left for a slip`)
    return
  }
  const built = buildSlips(pool, rule)
  // Every batch with a slip is kept; a batch without one only as the round's first, so the page can
  // say why there is no slip, and re-running never adds the same empty batch again.
  if (built.slips.length === 0 && earlier.length > 0) {
    console.log(`${stageId} round ${round}: no new slip`)
    return
  }
  const oddsKind = useReal ? 'real' : 'margin-free'
  writeJson(slipsPath, EventSlips, {
    ...file,
    batches: [
      ...file.batches,
      { stageId, round, builtAt, odds: oddsKind, slips: built.slips, left: built.left },
    ],
  })
  console.log(`${stageId} round ${round}: batch at ${builtAt} (${oddsKind} odds)`)
  for (const slip of built.slips) console.log(`  ${slip.kind}: ${names(slip.legs)}`)
  for (const leg of built.left) console.log(`  left out (${leg.reason}): ${leg.pick}`)
  if (built.slips.length === 0) console.log('  no slip this round')
}

/** Prints the slips every round of a stage would have had at margin-free odds. Writes nothing. */
export function replayStageSlips(eventId: string, stageId: string): void {
  const { marketRule, odds, results, record } = loadStage(eventId, stageId)
  // Checks the builder on a stage without slips (Stage 1) with the usual numbers.
  const rule: SlipRule = marketRule.slips ?? { maxLegs: 4, safeMinChance: 0.5 }
  for (const round of record.rounds) {
    // Before the round: no results, nothing slipped yet. Early rounds have no kickoffs saved, so a
    // time far ahead stands in for them.
    const matches = round.matches.map(({ result: _r, pickWon: _w, units: _u, ...m }) => m)
    const poolOdds = odds
      .filter((o) => o.round === round.round)
      .map((o) => ({
        teamA: o.teamA,
        teamB: o.teamB,
        oddsA: 1 / o.pA,
        oddsB: 1 / (1 - o.pA),
        observedAt: o.observedAt ?? `${o.source.retrievedAt}T00:00:00Z`,
        startsAt: '9999-12-31T00:00:00Z',
      }))
    const pool = slipPool(matches, poolOdds, [], '1970-01-01T00:00:00Z')
    const built = buildSlips(pool, rule)
    console.log(`R${round.round}: ${built.slips.length === 0 ? 'no slip' : ''}`)
    const winners = winnersByPair(results, stageId, round.round)
    const legOdds = new Map(pool.map((c) => [c.pick, c.odds]))
    for (const slip of built.slips) {
      const out = slipOutcome(slip, winners, (l) => legOdds.get(l.pick))
      const units =
        out.units === undefined ? '' : ` ${out.units >= 0 ? '+' : ''}${out.units.toFixed(2)} u`
      console.log(`  ${slip.kind}: ${names(slip.legs)} -> ${out.status}${units}`)
    }
  }
}
