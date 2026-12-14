/**
 * What the home page and All events show about each event without loading its snapshots: how the
 * model did (favourites won per stage) and, from the latest saved snapshot, its title odds and the
 * matches still to play. Pure: `vite.config.ts` (`virtual:event-highlights`) runs it at build time on
 * the event's files, so the home page stays light. Every number comes from a saved snapshot scored
 * against real results, as on the Track record page.
 */
import type {
  Benchmarks,
  BookmakerOdds,
  EventConfig,
  EventResults,
  MatchFormat,
  Snapshot,
} from '../../../data/schemas/index.ts'
import { displayOdds, stageMarketPicks } from '../../../engine/market-picks.ts'
import { stageTrackRecord } from '../../../engine/track-record.ts'

/** A favourite the model gave at least this chance counts as a confident call (the home hero). */
export const CONFIDENT = 0.7

/** Value picks kept per event for the home page. */
const LATEST_PICKS = 6

export interface StageRecordSummary {
  stageId: string
  name: string
  /** Predicted matches with a result. */
  scored: number
  /** Of those, how many the side we favoured won (an exact 50% counts as a miss). */
  favouriteWon: number
}

/** One value pick (Market odds page): the side the model rated above the market. */
export interface ValuePick {
  stageId: string
  round: number
  team: string
  opponent: string
  /** The model's and the market's margin-free chance for `team`. */
  model: number
  market: number
  /** Profit from 1 unit at margin-free odds; unset until played. */
  units?: number
}

export interface EventHighlights {
  eventId: string
  stages: StageRecordSummary[]
  scored: number
  favouriteWon: number
  /**
   * Scored matches whose favourite had at least `CONFIDENT`, how many of those it won, and the
   * favourites' chances added up (divided by `matches`: what we said on average).
   */
  confident: { matches: number; won: number; pSum: number }
  /**
   * Value picks under each stage's `marketRule`: played ones won and lost, their profit in units
   * at margin-free odds, and the latest few, newest first.
   */
  picks: { won: number; lost: number; units: number; latest: ValuePick[] }
  /** The latest saved snapshot: what the model said before the round still to come. */
  latest?: {
    stageId: string
    beforeRound: number
    savedAt: string
    /** Title chances, highest first; empty when the snapshot has none for the whole field. */
    titleOdds: Array<{ teamId: string; p: number }>
    /**
     * Its matches without a result yet, with our chance for teamA and the kickoff when logged
     * (`bookmaker-odds.json`, from Liquipedia), soonest first, unknown kickoffs last.
     */
    nextMatches: Array<{
      teamA: string
      teamB: string
      format: MatchFormat
      pA: number
      startsAt?: string
    }>
  }
}

/**
 * Title odds only when they cover the whole field (they add up to 1): a Swiss snapshot before
 * every team is in the same stage holds only its own stage's teams (Stage 2 at PGL Singapore:
 * 3%), which would read as the favourites.
 */
const wholeField = (odds: Array<{ teamId: string; p: number }>) =>
  Math.abs(odds.reduce((sum, t) => sum + t.p, 0) - 1) <= 0.01 ? odds : []

export function eventHighlights(event: {
  config: EventConfig
  results: EventResults
  snapshots: readonly Snapshot[]
  benchmarks?: Benchmarks['entries']
  odds?: BookmakerOdds['entries']
}): EventHighlights {
  const { config, results, snapshots, benchmarks = [], odds = [] } = event
  const confident = { matches: 0, won: 0, pSum: 0 }
  const stages = config.stages.flatMap((stage): StageRecordSummary[] => {
    if (!snapshots.some((s) => s.stageId === stage.id)) return []
    const record = stageTrackRecord(stage.id, snapshots, results.matches, benchmarks)
    const matches = record.rounds.flatMap((round) => round.matches)
    if (matches.length === 0) return []
    for (const m of matches) {
      const p = Math.max(m.pA, 1 - m.pA)
      if (p < CONFIDENT) continue
      confident.matches++
      confident.pSum += p
      if (m.hit) confident.won++
    }
    return [
      {
        stageId: stage.id,
        name: stage.name,
        scored: matches.length,
        favouriteWon: matches.filter((m) => m.hit).length,
      },
    ]
  })
  const order = new Map(config.stages.map((stage, i) => [stage.id, i]))
  const last = [...snapshots].sort(
    (a, b) =>
      (order.get(a.stageId) ?? -1) - (order.get(b.stageId) ?? -1) || a.beforeRound - b.beforeRound,
  )[snapshots.length - 1]
  const key = (stageId: string, round: number, a: string, b: string) =>
    `${stageId}|${round}|${[a, b].sort().join('|')}`
  const played = new Set(results.matches.map((m) => key(m.stageId, m.round, m.teamA, m.teamB)))
  const kickoff = new Map(
    odds.flatMap((o) =>
      o.startsAt ? [[key(o.stageId, o.round, o.teamA, o.teamB), o.startsAt] as const] : [],
    ),
  )
  const latest = last && {
    stageId: last.stageId,
    beforeRound: last.beforeRound,
    savedAt: last.createdAt,
    titleOdds: wholeField(
      last.playoffTeams?.length
        ? last.playoffTeams.map((t) => ({ teamId: t.teamId, p: t.pTitle }))
        : last.teams.flatMap((t) =>
            t.pTitle === undefined ? [] : [{ teamId: t.teamId, p: t.pTitle }],
          ),
    ).sort((a, b) => b.p - a.p),
    nextMatches: last.matches
      .filter((m) => !played.has(key(last.stageId, last.beforeRound, m.teamA, m.teamB)))
      .map((m) => {
        const startsAt = kickoff.get(key(last.stageId, last.beforeRound, m.teamA, m.teamB))
        return {
          teamA: m.teamA,
          teamB: m.teamB,
          format: m.format,
          pA: m.pA,
          ...(startsAt && { startsAt }),
        }
      })
      .sort((a, b) => (a.startsAt ?? '~').localeCompare(b.startsAt ?? '~')),
  }
  // Pre-match odds where they were read before the round, the closing line for the rest, as on
  // the Market odds page.
  const priced = displayOdds(odds, benchmarks)
  const picks = { won: 0, lost: 0, units: 0 }
  // One list per round, oldest round first.
  const made: ValuePick[][] = []
  for (const stage of config.stages) {
    if (!stage.marketRule) continue
    const t = stageMarketPicks(stage.id, stage.marketRule, snapshots, priced, results.matches)
    picks.won += t.won
    picks.lost += t.lost
    picks.units += t.units
    for (const { round, matches: inRound } of t.rounds) {
      const ofRound: ValuePick[] = []
      made.push(ofRound)
      for (const m of inRound) {
        if (!m.pick || m.marketA === undefined) continue
        const a = m.pick === m.teamA
        ofRound.push({
          stageId: stage.id,
          round,
          team: m.pick,
          opponent: a ? m.teamB : m.teamA,
          model: a ? m.modelA : 1 - m.modelA,
          market: a ? m.marketA : 1 - m.marketA,
          ...(m.units !== undefined && { units: m.units }),
        })
      }
    }
  }
  return {
    eventId: config.id,
    // Newest round first, each round in the snapshot's order (the final before 3rd place).
    picks: { ...picks, latest: made.reverse().flat().slice(0, LATEST_PICKS) },
    stages,
    scored: stages.reduce((sum, s) => sum + s.scored, 0),
    favouriteWon: stages.reduce((sum, s) => sum + s.favouriteWon, 0),
    confident,
    latest,
  }
}
