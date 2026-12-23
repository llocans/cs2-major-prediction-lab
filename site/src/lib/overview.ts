/**
 * What the event overview shows (canvas `EvOverview`, `EvOverviewDone`, `EvBacktest`): each
 * stage's state and who came through, the matches still to play, who can still win and with what
 * chance, the final standings and the model's record. Pure: the caller passes the event's files and
 * today's date. Every number comes from a saved snapshot or a real result.
 */
import type {
  BookmakerOdds,
  Confidence,
  EventConfig,
  MatchFormat,
  MatchResult,
  PlayoffStage,
  Snapshot,
  Stage,
  SwissStage,
} from '../../../data/schemas/index.ts'
import { bracketMatchCount } from '../../../engine/event-status.ts'
import { stageTrackRecord, UPSET_BELOW } from '../../../engine/track-record.ts'
import { ordinal, playoffRoundName } from './format.ts'

export type StageState = 'upcoming' | 'live' | 'finished'

const pairKey = (stageId: string, round: number, a: string, b: string) =>
  `${stageId}|${round}|${[a, b].sort().join('|')}`

/**
 * A Swiss stage's size: how many matches it plays and how many teams go through, from its rules
 * (16 teams, 3 wins or 3 losses: 33 matches, 8 through; 8, 8, 8, 6 and 3 matches a round). Each
 * record group plays among itself.
 */
export function swissShape(
  stage: Pick<SwissStage, 'teamCount' | 'winsToAdvance' | 'lossesToEliminate'>,
) {
  let groups = new Map<string, number>([['0-0', stage.teamCount]])
  const rounds: number[] = []
  let through = 0
  while (groups.size > 0) {
    const next = new Map<string, number>()
    let matches = 0
    const add = (wins: number, losses: number, n: number) => {
      if (wins >= stage.winsToAdvance) through += n
      else if (losses < stage.lossesToEliminate) {
        next.set(`${wins}-${losses}`, (next.get(`${wins}-${losses}`) ?? 0) + n)
      }
    }
    for (const [record, n] of groups) {
      const [wins = 0, losses = 0] = record.split('-').map(Number)
      const pairs = Math.floor(n / 2)
      matches += pairs
      add(wins + 1, losses, pairs)
      add(wins, losses + 1, pairs)
    }
    rounds.push(matches)
    groups = next
  }
  return { matches: rounds.reduce((a, b) => a + b, 0), rounds, through }
}

/** How many matches a stage plays in all, from the config. */
export function stageMatchCount(stage: Stage): number {
  return stage.type === 'swiss'
    ? swissShape(stage).matches
    : bracketMatchCount(stage.bracket.length, stage.thirdPlaceDecider)
}

/**
 * A stage's last `count` matches, split by round: those not predicted yet, drawn as empty squares.
 * The third-place match goes with the final. The first group is part of a round when `count` is.
 */
export function lastRounds(stage: Stage, count: number): number[] {
  const sizes: number[] = []
  if (stage.type === 'swiss') sizes.push(...swissShape(stage).rounds)
  else {
    for (let n = stage.bracket.length; n > 1; n /= 2) sizes.push(n)
    sizes.push(stage.thirdPlaceDecider ? 2 : 1)
  }
  const groups: number[] = []
  let left = count
  for (const size of sizes.reverse()) {
    if (left <= 0) break
    groups.unshift(Math.min(size, left))
    left -= size
  }
  return groups
}

/** The stage's matches our predictions can be scored on: all but the forfeited ones. */
export function scorableMatchCount(stage: Stage, results: readonly MatchResult[]): number {
  return stageMatchCount(stage) - results.filter((m) => m.stageId === stage.id && m.forfeit).length
}

/** Each team's wins and losses in one stage. */
function records(stageId: string, results: readonly MatchResult[]) {
  const byTeam = new Map<string, { wins: number; losses: number }>()
  for (const m of results.filter((r) => r.stageId === stageId)) {
    for (const team of [m.teamA, m.teamB]) {
      const r = byTeam.get(team) ?? { wins: 0, losses: 0 }
      if (team === m.winner) r.wins++
      else r.losses++
      byTeam.set(team, r)
    }
  }
  return byTeam
}

export interface StageBox {
  stage: Stage
  state: StageState
  /** Matches with a result, and how many the stage plays. */
  played: number
  total: number
  /** Teams through (Swiss, best record first) or the champion (playoffs), once finished. */
  through: string[]
  /** How many go through: the empty slots drawn while unknown. */
  throughSlots: number
}

export function stageBoxes(
  config: EventConfig,
  results: readonly MatchResult[],
  today: string,
): StageBox[] {
  return config.stages.map((stage) => {
    const played = results.filter((m) => m.stageId === stage.id).length
    const total = stageMatchCount(stage)
    // From results and dates (a stage past its last day is over, results logged or not).
    const state: StageState =
      played >= total || today > stage.end
        ? 'finished'
        : played > 0 || today >= stage.start
          ? 'live'
          : 'upcoming'
    let through: string[] = []
    if (state === 'finished' && stage.type === 'swiss') {
      through = [...records(stage.id, results)]
        .filter(([, r]) => r.wins >= stage.winsToAdvance)
        .sort((a, b) => a[1].losses - b[1].losses)
        .map(([team]) => team)
    }
    if (state === 'finished' && stage.type === 'single-elimination') {
      const final = playoffPlaces(stage, results)?.[0]
      through = final ? [final] : []
    }
    return {
      stage,
      state,
      played,
      total,
      through,
      throughSlots: stage.type === 'swiss' ? swissShape(stage).through : 1,
    }
  })
}

/** The latest saved snapshot, by stage order then round. */
export function latestSnapshot(
  config: EventConfig,
  snapshots: readonly Snapshot[],
): Snapshot | undefined {
  const order = new Map(config.stages.map((s, i) => [s.id, i]))
  return [...snapshots].sort(
    (a, b) =>
      (order.get(a.stageId) ?? -1) - (order.get(b.stageId) ?? -1) || a.beforeRound - b.beforeRound,
  )[snapshots.length - 1]
}

export interface NextMatch {
  stageId: string
  round: number
  teamA: string
  teamB: string
  format: MatchFormat
  /** Our chance for teamA, from the snapshot saved before the round. */
  pA: number
  confidence: Confidence
  /** Kickoff from the Liquipedia stage page (logged with the round's odds), if known. */
  startsAt?: string
}

/**
 * The latest snapshot's matches still without a result, soonest first (unknown kickoffs last).
 * Empty between rounds, until the next round's snapshot is saved.
 */
export function nextMatches(
  config: EventConfig,
  results: readonly MatchResult[],
  snapshots: readonly Snapshot[],
  odds: BookmakerOdds['entries'] = [],
): NextMatch[] {
  const latest = latestSnapshot(config, snapshots)
  if (!latest) return []
  const played = new Set(results.map((m) => pairKey(m.stageId, m.round, m.teamA, m.teamB)))
  const kickoff = new Map(
    odds.flatMap((o) =>
      o.startsAt ? [[pairKey(o.stageId, o.round, o.teamA, o.teamB), o.startsAt] as const] : [],
    ),
  )
  return latest.matches
    .flatMap((m): NextMatch[] => {
      const key = pairKey(latest.stageId, latest.beforeRound, m.teamA, m.teamB)
      if (played.has(key)) return []
      const startsAt = kickoff.get(key)
      return [
        {
          stageId: latest.stageId,
          round: latest.beforeRound,
          teamA: m.teamA,
          teamB: m.teamB,
          format: m.format,
          pA: m.pA,
          confidence: m.confidence,
          ...(startsAt && { startsAt }),
        },
      ]
    })
    .sort((a, b) => (a.startsAt ?? '~').localeCompare(b.startsAt ?? '~'))
}

/** "Quarterfinals" or "Round 3", for a stage's round. */
export function roundLabel(stage: Stage, round: number): string {
  if (stage.type === 'swiss') return `Round ${round}`
  const rounds = Math.log2(stage.bracket.length * 2)
  return playoffRoundName(round, rounds, stage.thirdPlaceDecider)
}

/** Teams out of the title race by real results: any playoff loss, or a Swiss elimination. */
function knockedOut(config: EventConfig, results: readonly MatchResult[]): Set<string> {
  const out = new Set<string>()
  for (const stage of config.stages) {
    if (stage.type === 'single-elimination') {
      for (const m of results.filter((r) => r.stageId === stage.id)) {
        out.add(m.winner === m.teamA ? m.teamB : m.teamA)
      }
    } else {
      for (const [team, r] of records(stage.id, results)) {
        if (r.losses >= stage.lossesToEliminate) out.add(team)
      }
    }
  }
  return out
}

export interface TitleContender {
  teamId: string
  pTitle: number
  /** The steps still ahead, with our chance to reach each: e.g. Semifinal, Final, Title. */
  path: Array<{ label: string; p: number }>
  /** Its next match, if the snapshot has one still to play: the opponent and its chance. */
  next?: { opponent: string; p: number; startsAt?: string }
}

export interface TitleRace {
  snapshot: Snapshot
  /** Still in the race, highest chance first. */
  teams: TitleContender[]
}

/**
 * Who can still win, from the latest snapshot that simulated the whole event (its title chances add
 * up to 1; a Swiss snapshot before every team is in the same stage covers only its stage's teams
 * and is not used). Teams knocked out by a real result since the snapshot are left out.
 */
export function titleRace(
  config: EventConfig,
  results: readonly MatchResult[],
  snapshots: readonly Snapshot[],
  odds: BookmakerOdds['entries'] = [],
): TitleRace | undefined {
  const snapshot = latestSnapshot(config, snapshots)
  if (!snapshot) return undefined
  const playoff = snapshot.playoffTeams ?? []
  const swiss = snapshot.teams.flatMap((t) =>
    t.pTitle === undefined ? [] : [{ ...t, pTitle: t.pTitle }],
  )
  const total = (playoff.length > 0 ? playoff : swiss).reduce((sum, t) => sum + t.pTitle, 0)
  if (Math.abs(total - 1) > 0.01) return undefined
  const out = knockedOut(config, results)
  const next = nextMatches(config, results, snapshots, odds)
  const nextFor = (teamId: string): TitleContender['next'] => {
    const match = next.find((m) => m.teamA === teamId || m.teamB === teamId)
    if (!match) return undefined
    const isA = match.teamA === teamId
    return {
      opponent: isA ? match.teamB : match.teamA,
      p: isA ? match.pA : 1 - match.pA,
      ...(match.startsAt && { startsAt: match.startsAt }),
    }
  }
  // Steps already sure at the snapshot (a team through to the semis) are not shown.
  const ahead = (steps: Array<{ label: string; p: number | undefined }>) =>
    steps.flatMap((s) => (s.p === undefined || s.p > 0.9995 ? [] : [{ label: s.label, p: s.p }]))
  const teams: TitleContender[] =
    playoff.length > 0
      ? playoff.map((t) => ({
          teamId: t.teamId,
          pTitle: t.pTitle,
          path: ahead([
            { label: 'Semifinal', p: t.pSemifinal },
            { label: 'Final', p: t.pFinal },
            { label: 'Title', p: t.pTitle },
          ]),
          next: nextFor(t.teamId),
        }))
      : swiss.map((t) => ({
          teamId: t.teamId,
          pTitle: t.pTitle,
          path: ahead([
            { label: 'Playoffs', p: t.pPlayoffs },
            { label: 'Title', p: t.pTitle },
          ]),
          next: nextFor(t.teamId),
        }))
  return {
    snapshot,
    teams: teams
      .filter((t) => t.pTitle > 0 && !out.has(t.teamId))
      .sort((a, b) => b.pTitle - a.pTitle),
  }
}

/**
 * Final places from a single-elimination stage's results, best first: champion, runner-up, then
 * the losers of each earlier round (with a third-place match: its winner, then its loser). Each
 * entry is one team; teams that share a place (e.g. both quarterfinal losers) follow in bracket
 * order. Undefined until the final is played.
 */
export function playoffPlaces(
  stage: PlayoffStage,
  results: readonly MatchResult[],
): string[] | undefined {
  const played = results.filter((m) => m.stageId === stage.id)
  const rounds = Math.log2(stage.bracket.length * 2)
  const last = played.filter((m) => m.round === rounds)
  const semiWinners = new Set(played.filter((m) => m.round === rounds - 1).map((m) => m.winner))
  const final = last.find((m) => semiWinners.has(m.teamA) && semiWinners.has(m.teamB))
  if (!final) return undefined
  const loser = (m: MatchResult) => (m.winner === m.teamA ? m.teamB : m.teamA)
  const places = [final.winner, loser(final)]
  const third = last.find((m) => m !== final)
  if (third) places.push(third.winner, loser(third))
  for (let round = rounds - (third ? 2 : 1); round >= 1; round--) {
    places.push(...played.filter((m) => m.round === round).map(loser))
  }
  return places
}

/**
 * How far each team went in a finished playoff: the round it first lost in ("Quarterfinal"; the
 * third-place match changes nothing), or "Champion".
 */
export function wentTo(stage: PlayoffStage, results: readonly MatchResult[]): Map<string, string> {
  const rounds = Math.log2(stage.bracket.length * 2)
  const went = new Map<string, string>()
  const played = results.filter((m) => m.stageId === stage.id).sort((a, b) => a.round - b.round)
  for (const m of played) {
    const loser = m.winner === m.teamA ? m.teamB : m.teamA
    if (!went.has(loser)) went.set(loser, playoffRoundName(m.round, rounds).replace(/s$/, ''))
  }
  for (const m of played) if (!went.has(m.winner)) went.set(m.winner, 'Champion')
  return went
}

export interface Standing {
  /** "1st", "2nd", "3rd", "3rd–4th", "5th–8th". */
  label: string
  teams: string[]
}

/** The places of a finished playoff, grouped: one entry per place (shared places together). */
export function standings(stage: PlayoffStage, results: readonly MatchResult[]): Standing[] {
  const places = playoffPlaces(stage, results)
  if (!places) return []
  const groups: Standing[] = [
    { label: '1st', teams: places.slice(0, 1) },
    { label: '2nd', teams: places.slice(1, 2) },
  ]
  let at = 2
  if (stage.thirdPlaceDecider) {
    groups.push(
      { label: '3rd', teams: places.slice(2, 3) },
      { label: '4th', teams: places.slice(3, 4) },
    )
    at = 4
  }
  // Then each earlier round's losers share a place: 3rd–4th (no third-place match), 5th–8th, …
  let size = stage.thirdPlaceDecider ? 4 : 2
  while (at < places.length) {
    const teams = places.slice(at, at + size)
    groups.push({ label: `${ordinal(at + 1)}–${ordinal(at + teams.length)}`, teams })
    at += teams.length
    size *= 2
  }
  return groups.filter((g) => g.teams.length > 0)
}

export type Square = 'won' | 'close' | 'upset' | 'open'

/** How a scored match reads as a square. */
export function squareOf(match: { hit: boolean; pWinner: number }): Exclude<Square, 'open'> {
  return match.hit ? 'won' : match.pWinner < UPSET_BELOW ? 'upset' : 'close'
}

export interface PredictionRow {
  stage: Stage
  /** One list of squares per round, in order; then empty ones for the matches not predicted yet. */
  rounds: Square[][]
  scored: number
  favouriteWon: number
}

/**
 * The model's record per stage, one square per match: the favourite won, lost a close one (we gave
 * the winner 40-50%), an upset (under 40%), or still to play. Matches not predicted yet are empty
 * squares up to the stage's size, so the whole stage shows; a forfeited match has no square.
 */
export function predictionRows(
  config: EventConfig,
  results: readonly MatchResult[],
  snapshots: readonly Snapshot[],
): PredictionRow[] {
  return config.stages.map((stage) => {
    const record = stageTrackRecord(stage.id, snapshots, results)
    const rounds = record.rounds.map((round): Square[] => [
      ...round.matches.map(squareOf),
      ...round.pendingMatches.map((): Square => 'open'),
    ])
    const shown = rounds.reduce((sum, r) => sum + r.length, 0)
    const rest = Math.max(0, scorableMatchCount(stage, results) - shown)
    if (rest > 0) rounds.push(Array.from({ length: rest }, (): Square => 'open'))
    const scored = record.rounds.reduce((sum, r) => sum + r.matches.length, 0)
    return { stage, rounds, scored, favouriteWon: record.rounds.reduce((s, r) => s + r.hits, 0) }
  })
}

/**
 * What the model said about a team before each stage: its title chance in each stage's first
 * snapshot that simulated the whole event, and its place in our title odds then (1 = our favourite).
 */
export function oddsBeforeStages(
  config: EventConfig,
  snapshots: readonly Snapshot[],
  teamId: string,
): Array<{ stage: Stage; p: number; rank: number }> {
  return config.stages.flatMap((stage) => {
    const first = snapshots.find((s) => s.stageId === stage.id && s.beforeRound === 1)
    if (!first) return []
    const odds = first.playoffTeams?.length
      ? first.playoffTeams.map((t) => ({ teamId: t.teamId, p: t.pTitle }))
      : first.teams.flatMap((t) =>
          t.pTitle === undefined ? [] : [{ teamId: t.teamId, p: t.pTitle }],
        )
    const total = odds.reduce((sum, t) => sum + t.p, 0)
    const own = odds.find((t) => t.teamId === teamId)
    if (!own || Math.abs(total - 1) > 0.01) return []
    const rank = 1 + odds.filter((t) => t.p > own.p).length
    return [{ stage, p: own.p, rank }]
  })
}
