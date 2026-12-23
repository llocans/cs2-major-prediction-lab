import type { MatchResult } from '../../data/schemas/index.ts'
import { matchId } from '../../engine/match-id.ts'
import type { Pairing } from '../../engine/swiss/types.ts'
import { matchWinner, parseBracketMatches, parseSwissMatches, type WikiMatch } from './wikitext.ts'

/** A Liquipedia map name that is not in the event's map pool ("TBD", "Default", a typo). */
export class UnknownMapError extends Error {
  constructor(name: string) {
    super(`Liquipedia map "${name}" is not in the event map pool`)
    this.name = 'UnknownMapError'
  }
}

export interface ConvertOptions {
  stageId: string
  /** The event's match ID prefix (`matchIdPrefix`, engine/match-id.ts). */
  idPrefix: string
  /** Liquipedia team name → our team ID. Throws for unknown teams. */
  resolveTeam: (liquipediaName: string) => string
  /** Liquipedia map name ("Dust II") → map ID ("dust2"). Throws `UnknownMapError` for a map outside the pool. */
  resolveMap: (liquipediaMapName: string) => string
  source: MatchResult['source']
}

export interface StagePageData {
  results: MatchResult[]
  /** Pairings with both teams known but no result yet, by round. */
  announced: Map<number, Pairing[]>
  /** Matches marked finished that nothing decides (e.g. both teams forfeited): not logged. */
  undecided: string[]
}

/** Converts a Swiss stage page into finished results and announced pairings. Pure. */
export function readStagePage(text: string, options: ConvertOptions): StagePageData {
  const results: MatchResult[] = []
  const announced = new Map<number, Pairing[]>()
  const undecided: string[] = []
  for (const match of parseSwissMatches(text)) {
    if (!match.opponent1 || !match.opponent2) continue
    const teamA = options.resolveTeam(match.opponent1)
    const teamB = options.resolveTeam(match.opponent2)
    const winner = matchWinner(match)
    if (match.finished && winner) {
      results.push(toResult(match, teamA, teamB, winner, options))
    } else if (!winner) {
      if (match.finished) undecided.push(undecidedNote(match))
      const list = announced.get(match.round) ?? []
      list.push({ teamA, teamB })
      announced.set(match.round, list)
    }
  }
  return { results, announced, undecided }
}

export interface Kickoff {
  /** The page's round (Swiss: the round; bracket: the column, not the config's round). */
  round: number
  teamA: string
  teamB: string
  /** UTC, ISO. */
  startsAt: string
}

/**
 * Each match's kickoff as the stage page lists it (Swiss Matchlists or Bracket templates): matches
 * with both teams and a time in a known zone only. Pure.
 */
export function readKickoffs(
  text: string,
  kind: 'swiss' | 'single-elimination',
  resolveTeam: ConvertOptions['resolveTeam'],
): Kickoff[] {
  const matches = kind === 'swiss' ? parseSwissMatches(text) : parseBracketMatches(text)
  return matches.flatMap((match) =>
    match.opponent1 && match.opponent2 && match.startsAt
      ? [
          {
            round: match.round,
            teamA: resolveTeam(match.opponent1),
            teamB: resolveTeam(match.opponent2),
            startsAt: match.startsAt,
          },
        ]
      : [],
  )
}

/** One round's kickoffs, keyed by the pair's sorted team ids ("a|b"). */
export function roundKickoffs(
  text: string,
  kind: 'swiss' | 'single-elimination',
  round: number,
  resolveTeam: ConvertOptions['resolveTeam'],
): Map<string, string> {
  const kickoffs = readKickoffs(text, kind, resolveTeam)
  // Swiss: the round must match (a pair can meet again); a bracket's columns are not config rounds.
  const wanted = kind === 'swiss' ? kickoffs.filter((k) => k.round === round) : kickoffs
  return new Map(wanted.map((k) => [[k.teamA, k.teamB].sort().join('|'), k.startsAt]))
}

/**
 * Finished results of a single-elimination stage page (Bracket template), plus a note for each match
 * marked finished whose maps decide no winner (skipped). Rounds and formats here come from the page;
 * logResults replaces them with the bracket slot's round and format from config. Pure.
 */
export function readBracketPage(
  text: string,
  options: ConvertOptions,
): { results: MatchResult[]; skipped: string[] } {
  const results: MatchResult[] = []
  const skipped: string[] = []
  for (const match of parseBracketMatches(text)) {
    const winner = matchWinner(match)
    if (match.finished && !winner) {
      skipped.push(undecidedNote(match))
    }
    if (!match.finished || !winner) continue
    const teamA = options.resolveTeam(match.opponent1)
    const teamB = options.resolveTeam(match.opponent2)
    results.push(toResult(match, teamA, teamB, winner, options, match.thirdPlace))
  }
  return { results, skipped }
}

const undecidedNote = (match: WikiMatch) =>
  `${match.opponent1} v ${match.opponent2}: marked finished but its maps decide no winner`

function toResult(
  match: WikiMatch,
  teamA: string,
  teamB: string,
  winner: 1 | 2,
  options: ConvertOptions,
  thirdPlace = false,
): MatchResult {
  const side = (n: 1 | 2) => (n === 1 ? teamA : teamB)
  const given = (match.forfeitedMaps ?? []).map((f) => ({
    ...optionalMap(f.map, options.resolveMap),
    winner: side(f.winner),
  }))
  // Decided without a single map played: a forfeit, also when the page only marks the maps.
  const forfeit = match.awarded !== undefined || match.maps.length === 0
  return {
    id: matchId(options.idPrefix, {
      stageId: options.stageId,
      round: match.round,
      teamA,
      teamB,
      thirdPlace,
    }),
    stageId: options.stageId,
    round: match.round,
    teamA,
    teamB,
    format: match.mapSlots === 1 ? 'bo1' : match.mapSlots > 3 ? 'bo5' : 'bo3',
    maps: match.maps.map((map) => ({
      map: options.resolveMap(map.map),
      scoreA: map.score1,
      scoreB: map.score2,
      ...(map.sides
        ? {
            sides: {
              aCt: map.sides.ct1,
              aT: map.sides.t1,
              bCt: map.sides.ct2,
              bT: map.sides.t2,
              ...(map.sides.firstSide1 ? { aFirstSide: map.sides.firstSide1 } : {}),
            },
          }
        : {}),
    })),
    ...(forfeit ? { forfeit: true as const } : {}),
    ...(given.length > 0 ? { forfeitedMaps: given } : {}),
    ...(forfeit ? {} : optionalDecider(match.decider, options.resolveMap)),
    winner: side(winner),
    source: options.source,
  }
}

/** A map name as `{ map }`, or nothing when it is empty or not a pool map ("TBD", "Default"). */
function optionalMap(name: string, resolveMap: ConvertOptions['resolveMap']): { map?: string } {
  if (!name) return {}
  try {
    return { map: resolveMap(name) }
  } catch (error) {
    if (error instanceof UnknownMapError) return {}
    throw error
  }
}

/** The decider, when it is a pool map: extra information that must never stop a result. */
function optionalDecider(
  name: string | undefined,
  resolveMap: ConvertOptions['resolveMap'],
): { decider?: string } {
  const { map } = optionalMap(name ?? '', resolveMap)
  return map === undefined ? {} : { decider: map }
}
