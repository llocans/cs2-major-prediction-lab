/**
 * What an event's Accuracy tab shows (canvas `EvAccuracyB`, `AccStageOpen`): the saved snapshots
 * scored against real results, per stage and over the whole event, with the same scoring as the
 * Track record page (`engine/track-record.ts`). Pure: the caller passes the event's files.
 */
import type {
  Benchmarks,
  EventConfig,
  EventTeams,
  MatchFormat,
  MatchResult,
  Snapshot,
  Stage,
} from '../../../data/schemas/index.ts'
import { scoreFor } from '../../../engine/market-picks.ts'
import {
  brierScore,
  type CalibrationBin,
  favouriteCalibration,
  type Scored,
} from '../../../engine/scoring.ts'
import { stageSeeds } from '../../../engine/swiss/stage-seeds.ts'
import { swissStandings } from '../../../engine/swiss/standings.ts'
import {
  type StageTrackRecord,
  stageTrackRecord,
  type TrackedMatch,
  type VersionScore,
  versionScores,
} from '../../../engine/track-record.ts'
import { roundLabel, type Square, scorableMatchCount, squareOf, swissShape } from './overview.ts'

export interface AccuracyInput {
  config: EventConfig
  participants: EventTeams['participants']
  results: readonly MatchResult[]
  snapshots: readonly Snapshot[]
  alongsideSnapshots: readonly Snapshot[]
  benchmarks: Benchmarks['entries']
}

/** One match of a stage: a square on its row and a card when the row is open. */
export interface AccuracyMatch {
  kind: Square
  /** The side we favoured (`teamA` at an exact 50%) and the other one. */
  favourite: string
  other: string
  /** The favourite's chance. */
  p: number
  format: MatchFormat
  reason: string
  /** Which of the last playoff round's two matches this is, when there is a third-place match. */
  tag?: 'Final' | '3rd place'
  /** Set once played. */
  winner?: string
  /** Maps won by the favourite and the other side. */
  maps?: [number, number]
  /** Squared error of the prediction. */
  brier?: number
  /** The chance we gave the winner. */
  pWinner?: number
  /** The favourite's chance in each older version, in `StageAccuracy.olderVersions` order. */
  older: Array<number | undefined>
}

export interface AccuracyRound {
  round: number
  label: string
  savedAt: string
  /** Played matches first, then the ones still to play. */
  matches: AccuracyMatch[]
  scored: number
  favouriteWon: number
  brier?: number
}

export interface ExpectedTeam {
  teamId: string
  /** Chance of reaching the next stage, from before round 1. */
  p: number
  advanced: boolean
}

export interface StageAccuracy {
  stage: Stage
  rounds: AccuracyRound[]
  /** Matches of the stage not predicted yet: empty squares, up to the stage's size. */
  unpredicted: number
  scored: number
  favouriteWon: number
  toPlay: number
  /** Matches won by forfeit: in no count above, as nothing was played. */
  forfeited: number
  /** The model version that made the stage's official odds; undefined before its first snapshot. */
  version: string | undefined
  olderVersions: string[]
  /** Official and older versions on the same matches; undefined when none ran alongside. */
  versions: VersionScore[] | undefined
  brier: number | undefined
  market: StageTrackRecord['market']
  calibration: CalibrationBin[]
  /** Who we expected to go through: a finished Swiss stage that had a snapshot before round 1. */
  expected?: {
    /** "Stage 2", "Playoffs". */
    next: string
    brier: number
    /** As many teams as go through, the most likely first. */
    top: ExpectedTeam[]
    /** Teams outside them that went through anyway. */
    fromLower: ExpectedTeam[]
    /** Outside them and out. */
    rest: ExpectedTeam[]
  }
}

export interface Surprise {
  winner: string
  loser: string
  /** The chance we gave the winner. */
  pWinner: number
  stageName: string
  roundLabel: string
}

export interface Accuracy {
  stages: StageAccuracy[]
  scored: number
  favouriteWon: number
  toPlay: number
  /** Mean squared error over every scored match. */
  brier: number | undefined
  /** Model and market on the matches with logged odds. */
  market: StageTrackRecord['market']
  /** By the favourite's chance. */
  calibration: CalibrationBin[]
  /** The winners we gave the smallest chance, up to five. */
  surprises: Surprise[]
}

const pairKey = (round: number, a: string, b: string) => `${round}|${[a, b].sort().join('|')}`

/** The teams that advanced from a Swiss stage, once every team's fate is settled. */
export function advancedTeams(
  stage: Stage,
  participants: EventTeams['participants'],
  results: readonly MatchResult[],
): Set<string> | undefined {
  if (stage.type !== 'swiss') return undefined
  const seeds = stageSeeds(participants, stage.id)
  if (seeds.length !== stage.teamCount) return undefined
  const standings = swissStandings(
    seeds,
    results.filter((m) => m.stageId === stage.id),
    stage,
  )
  if (standings.some((s) => s.status === 'active')) return undefined
  return new Set(standings.filter((s) => s.status === 'advanced').map((s) => s.teamId))
}

/** Maps won by a team and by the other side, a map given away included. */
export function mapsWon(result: MatchResult, team: string): [number, number] {
  const [own = 0, other = 0] = scoreFor(result, team).split('-').map(Number)
  // A Bo1's score is in rounds.
  return result.format === 'bo1' ? [Number(own > other), Number(other > own)] : [own, other]
}

const scoredOf = (m: TrackedMatch): Scored => ({ p: m.pA, outcome: m.winner === m.teamA ? 1 : 0 })

function stageAccuracy(
  stage: Stage,
  input: AccuracyInput,
): {
  accuracy: StageAccuracy
  tracked: TrackedMatch[]
} {
  const { config, results, snapshots, alongsideSnapshots, benchmarks } = input
  const own = snapshots.filter((s) => s.stageId === stage.id)
  const older = alongsideSnapshots.filter((s) => s.stageId === stage.id)
  const advanced = advancedTeams(stage, input.participants, results)
  const record = stageTrackRecord(stage.id, own, results, benchmarks, advanced)
  const resultByKey = new Map(
    results
      .filter((m) => m.stageId === stage.id)
      .map((m) => [pairKey(m.round, m.teamA, m.teamB), m]),
  )
  const olderVersions = [...new Set(older.map((s) => s.modelVersion))].sort()
  const olderChance = (round: number, favourite: string, other: string) =>
    olderVersions.map((version) => {
      const snapshot = older.find((s) => s.modelVersion === version && s.beforeRound === round)
      const match = snapshot?.matches.find(
        (m) => pairKey(round, m.teamA, m.teamB) === pairKey(round, favourite, other),
      )
      if (!match) return undefined
      return match.teamA === favourite ? match.pA : 1 - match.pA
    })

  const card = (
    round: number,
    m: { teamA: string; teamB: string; pA: number; format: MatchFormat; reason: string },
    tracked?: TrackedMatch,
  ): AccuracyMatch => {
    const aFavoured = m.pA >= 0.5
    const favourite = aFavoured ? m.teamA : m.teamB
    const other = aFavoured ? m.teamB : m.teamA
    const base = {
      favourite,
      other,
      p: aFavoured ? m.pA : 1 - m.pA,
      format: m.format,
      reason: m.reason,
      older: olderChance(round, favourite, other),
    }
    const result = tracked && resultByKey.get(pairKey(round, m.teamA, m.teamB))
    if (!tracked || !result) return { ...base, kind: 'open' }
    return {
      ...base,
      kind: squareOf(tracked),
      winner: tracked.winner,
      maps: mapsWon(result, favourite),
      brier: tracked.brier,
      pWinner: tracked.pWinner,
    }
  }

  // The third-place match is the one between two teams that lost the round before.
  const placeTag = (round: number, teamId: string): AccuracyMatch['tag'] => {
    if (stage.type !== 'single-elimination' || !stage.thirdPlaceDecider) return undefined
    if (round !== Math.log2(stage.bracket.length * 2)) return undefined
    const lost = results.some(
      (m) =>
        m.stageId === stage.id &&
        m.round === round - 1 &&
        m.winner !== teamId &&
        (m.teamA === teamId || m.teamB === teamId),
    )
    return lost ? '3rd place' : 'Final'
  }
  const tagged = (round: number, match: AccuracyMatch): AccuracyMatch => {
    const tag = placeTag(round, match.favourite)
    return tag ? { ...match, tag } : match
  }

  const rounds = record.rounds.map((round): AccuracyRound => {
    return {
      round: round.round,
      label: roundLabel(stage, round.round),
      savedAt: round.savedAt,
      matches: [
        ...round.matches.map((m) => tagged(round.round, card(round.round, m, m))),
        ...round.pendingMatches.map((m) => tagged(round.round, card(round.round, m))),
      ],
      scored: round.matches.length,
      favouriteWon: round.hits,
      brier: round.brier,
    }
  })
  const tracked = record.rounds.flatMap((r) => r.matches)
  const shown = rounds.reduce((sum, r) => sum + r.matches.length, 0)
  const scorable = scorableMatchCount(stage, results)
  const unpredicted = Math.max(0, scorable - shown)

  let expected: StageAccuracy['expected']
  if (record.advance && stage.type === 'swiss') {
    const through = swissShape(stage).through
    const top = record.advance.teams.slice(0, through)
    const below = record.advance.teams.slice(through)
    expected = {
      next: config.stages.find((s) => s.id === stage.advanceTo)?.name ?? 'the next stage',
      brier: record.advance.brier,
      top,
      fromLower: below.filter((t) => t.advanced),
      rest: below.filter((t) => !t.advanced),
    }
  }

  return {
    accuracy: {
      stage,
      rounds,
      unpredicted,
      scored: tracked.length,
      favouriteWon: tracked.filter((m) => m.hit).length,
      toPlay: scorable - tracked.length,
      forfeited: results.filter((m) => m.stageId === stage.id && m.forfeit).length,
      version: own[0]?.modelVersion,
      olderVersions,
      versions: older.length > 0 ? versionScores(stage.id, own, older, results) : undefined,
      brier: record.brier,
      market: record.market,
      calibration: favouriteCalibration(tracked.map(scoredOf)),
      expected,
    },
    tracked,
  }
}

export function eventAccuracy(input: AccuracyInput): Accuracy {
  const built = input.config.stages.map((stage) => stageAccuracy(stage, input))
  const stages = built.map((b) => b.accuracy)
  const all = built.flatMap((b) => b.tracked)
  const withMarket = all.filter((m) => m.marketPA !== undefined)
  const surprises = built
    .flatMap(({ accuracy, tracked }) =>
      tracked
        .filter((m) => m.pWinner < 0.5)
        .map(
          (m): Surprise => ({
            winner: m.winner,
            loser: m.winner === m.teamA ? m.teamB : m.teamA,
            pWinner: m.pWinner,
            stageName: accuracy.stage.name,
            roundLabel: roundLabel(accuracy.stage, m.round),
          }),
        ),
    )
    .sort((a, b) => a.pWinner - b.pWinner)
    .slice(0, 5)

  return {
    stages,
    scored: all.length,
    favouriteWon: all.filter((m) => m.hit).length,
    toPlay: stages.reduce((sum, s) => sum + s.toPlay, 0),
    brier: all.length > 0 ? brierScore(all.map(scoredOf)) : undefined,
    market:
      withMarket.length > 0
        ? {
            matches: withMarket.length,
            model: brierScore(withMarket.map(scoredOf)),
            market: brierScore(withMarket.map((m) => ({ ...scoredOf(m), p: m.marketPA ?? 0.5 }))),
          }
        : undefined,
    calibration: favouriteCalibration(all.map(scoredOf)),
    surprises,
  }
}
