/**
 * Plays a whole event with made-up results through the real pipeline (results → ratings → snapshots →
 * advance), so its pages can be looked at before, during and after it. Only ever in a throwaway copy
 * (rehearse-event.ts). Winners follow the model's own chances, drawn from a fixed seed; each stage has one
 * forfeited match and every match a made-up market price near the model's.
 */
import { spawnSync } from 'node:child_process'
import {
  Benchmarks,
  BookmakerOdds,
  EventConfig,
  type MatchResult,
  Snapshot,
} from '../../data/schemas/index.ts'
import { matchId, matchIdPrefix } from '../../engine/match-id.ts'
import { roundCount } from '../../engine/playoffs/bracket.ts'
import { createRng } from '../../engine/rng.ts'
import { readJson, repoPath, writeJson } from './files.ts'
import { ensureRoundSnapshot, logResults } from './log-results.ts'
import { advanceAndSnapshot } from './poll-stage.ts'
import { snapshotPath } from './snapshot.ts'

const SOURCE = { name: 'Made up for the rehearsal', retrievedAt: '2000-01-01' }

export function playEvent(eventId: string): void {
  const dir = repoPath('data/events', eventId)
  const config = readJson(`${dir}/config.json`, EventConfig)
  const rng = createRng(2027)
  const random = () => rng.next()
  const pool = config.mapPool.map((m) => m.id)
  const prices: BookmakerOdds['entries'] = []
  const closing: Benchmarks['entries'] = []

  /** A finished match for a predicted one: maps 13-x, the loser of a Bo3 or Bo5 taking one or none. */
  const result = (
    stage: EventConfig['stages'][number],
    round: number,
    match: Snapshot['matches'][number],
    options: { forfeit: boolean; thirdPlace: boolean },
  ): MatchResult => {
    const { teamA, teamB, format } = match
    const aWins = random() < match.pA
    const need = { bo1: 1, bo3: 2, bo5: 3 }[format]
    const lost = need > 1 && random() < 0.4 ? 1 : 0
    const maps = Array.from({ length: need + lost }, (_, i) => {
      const winnerTakes = lost === 0 || i !== 0
      const loserRounds = 3 + Math.floor(random() * 9)
      const [a, b] = winnerTakes === aWins ? [13, loserRounds] : [loserRounds, 13]
      return { map: pool[i] ?? '', scoreA: a, scoreB: b }
    })
    return {
      id: matchId(matchIdPrefix(config), {
        stageId: stage.id,
        round,
        teamA,
        teamB,
        ...(options.thirdPlace ? { thirdPlace: true } : {}),
      }),
      stageId: stage.id,
      round,
      teamA,
      teamB,
      format,
      winner: aWins ? teamA : teamB,
      maps: options.forfeit ? [] : maps,
      ...(options.forfeit ? { forfeit: true } : {}),
      playedAt: `${stage.start}T12:00:00Z`,
      source: SOURCE,
    }
  }

  for (const stage of config.stages) {
    const rounds = stage.type === 'swiss' ? 5 : roundCount(stage)
    for (let round = 1; round <= rounds; round++) {
      ensureRoundSnapshot(eventId, stage.id, undefined, { force: true })
      const snapshot = readJson(snapshotPath(eventId, stage.id, round), Snapshot)
      for (const m of snapshot.matches) {
        const pA = Math.min(0.95, Math.max(0.05, m.pA + (random() - 0.5) * 0.24))
        const pair = { stageId: stage.id, round, teamA: m.teamA, teamB: m.teamB }
        prices.push({
          ...pair,
          pA: Math.round(pA * 1000) / 1000,
          source: SOURCE,
          observedAt: `${stage.start}T09:00:00Z`,
          startsAt: `${stage.start}T12:00:00Z`,
        })
        closing.push({
          ...pair,
          pA: Math.round(pA * 1000) / 1000,
          source: SOURCE,
          observedAt: `${stage.start}T11:00:00Z`,
        })
      }
      writeJson(`${dir}/bookmaker-odds.json`, BookmakerOdds, {
        schemaVersion: 1,
        eventId,
        entries: prices,
      })
      const slips = spawnSync(
        process.execPath,
        [repoPath('scripts/build-slips.ts'), eventId, stage.id, String(round)],
        { encoding: 'utf8' },
      )
      if (slips.status !== 0) throw new Error(slips.stderr || slips.stdout)
      const incoming = snapshot.matches.map((m, i) =>
        result(stage, round, m, {
          forfeit: round === 2 && i === 0,
          thirdPlace: stage.type !== 'swiss' && round === rounds && m.format !== stage.format.final,
        }),
      )
      const outcome = logResults(eventId, stage.id, incoming, 'rehearsal')
      if (outcome.logged.length !== incoming.length) {
        throw new Error(`${stage.id} round ${round}: ${outcome.held.join('; ')}`)
      }
    }
    if (stage.type === 'swiss') advanceAndSnapshot(eventId, stage.id)
  }
  writeJson(`${dir}/benchmarks.json`, Benchmarks, { schemaVersion: 1, eventId, entries: closing })
}
