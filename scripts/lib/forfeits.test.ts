import { describe, expect, it } from 'vitest'
import { MatchResult, type Ratings } from '../../data/schemas/index.ts'
import { slipOutcome, winnersByPair } from '../../engine/bet-slips.ts'
import { seriesScore } from '../../engine/market-picks.ts'
import { catchUpRatings } from '../../engine/ratings/catch-up.ts'
import { stageTrackRecord } from '../../engine/track-record.ts'
import { readBracketPage, readStagePage, UnknownMapError } from './liquipedia-results.ts'
import { loadParams } from './model-versions.ts'

/** How Liquipedia really marks forfeits; each shape names the page it was read from (2026-12-22). */
const options = {
  idPrefix: 'next/',
  stageId: 'group',
  resolveTeam: (name: string) => name.replaceAll(' ', '-'),
  resolveMap: (name: string) => {
    const id = name.toLowerCase().replace(' ii', '2').replace(' ', '')
    if (!['mirage', 'inferno', 'cache', 'anubis', 'ancient', 'dust2'].includes(id))
      throw new UnknownMapError(name)
    return id
  },
  source: { name: 'made-up page', retrievedAt: '2026-12-22' },
}
const swiss = (match: string) =>
  readStagePage(`{{Matchlist|id=x|matchsection=Round 2\n|{{Match\n${match}\n}}\n}}`, options)
const played = (map: string, t1: number, t2: number) =>
  `{{Map|map=${map}|finished=true|t1firstside=t|t1t=${t1}|t1ct=0|t2t=${t2}|t2ct=0}}`
const only = (page: ReturnType<typeof swiss>) => {
  expect(page.results).toHaveLength(1)
  return MatchResult.parse(page.results[0])
}

describe('forfeits on a stage page', () => {
  // PGL/2026/Bucharest, round 2: FaZe v Wildcard, "finished" left empty.
  const whole =
    swiss(`|opponent1={{TeamOpponent|faze|score=FF}}|opponent2={{TeamOpponent|wildcard|score=W}}
    |date=April 5, 2026 - 19:00 {{Abbr/EEST}} |finished=
    |map1={{Map}}|map2={{Map}}|map3={{Map}}|comment='''[[FaZe Clan]]''' forfeit the match.`)

  it('records a match nobody played as a result without maps', () => {
    expect(only(whole)).toMatchObject({
      id: 'next/group-r2-faze-wildcard',
      format: 'bo3',
      maps: [],
      forfeit: true,
      winner: 'wildcard',
    })
    expect(whole.announced.size).toBe(0)
  })

  it('records a forfeit during map 1 without the unfinished map (CCT/2026/Europe/Contenders 12)', () => {
    const page =
      swiss(`|opponent1={{TeamOpponent|trafficpills|score=FF}}|opponent2={{TeamOpponent|poohank|score=W}}|finished=true
      |map1={{Map|map=Cache|finished=|t1firstside=t|t1t=5|t2ct=6}}|map2={{Map|map=Anubis}}|map3={{Map|map=Dust II}}`)
    expect(only(page)).toMatchObject({ maps: [], forfeit: true, winner: 'poohank' })
  })

  it('counts a map given away at 3-2 for the other team, not by its rounds (CCT/2026/Europe/Series 15)', () => {
    const page =
      swiss(`|opponent1={{TeamOpponent|hype tech}}|opponent2={{TeamOpponent|baks}}|finished=true
      |map1=${played('Mirage', 7, 13)}
      |map2={{Map|map=Inferno|finished=true|t1firstside=t|t1t=2|t1ct=|t2t=|t2ct=3|score1=W|score2=FF}}
      |map3=${played('Cache', 13, 7)}`)
    const result = only(page)
    expect(result).toMatchObject({
      winner: 'hype-tech',
      decider: 'cache',
      forfeitedMaps: [{ map: 'inferno', winner: 'hype-tech' }],
    })
    expect(result.forfeit).toBeUndefined()
    expect(result.maps.map((m) => m.map)).toEqual(['mirage', 'cache'])
    expect(seriesScore(result)).toBe('2-1')
  })

  it('gives a 2-0 with one map given away its winner (CCT/2026/Europe/Series 15, semifinal)', () => {
    const page =
      swiss(`|opponent1={{TeamOpponent|nuclear tigeres}}|opponent2={{TeamOpponent|xmeta}}|finished=true
      |map1={{Map|map=Anubis|finished=true|score1=W|score2=FF}}
      |map2=${played('Ancient', 13, 3)}|map3={{Map|map=Dust II|finished=skip}}`)
    const result = only(page)
    expect(result).toMatchObject({ winner: 'nuclear-tigeres', decider: 'dust2' })
    expect(seriesScore(result)).toBe('2-0')
  })

  it('follows an overturned result, not the maps (IEM/Season XVI/Fall/Asia/Qualifier)', () => {
    const page =
      swiss(`|opponent1={{TeamOpponent|team nkt|score=W}}|opponent2={{TeamOpponent|checkmate|score=L}}|winner=1|finished=true|overturned=true
      |map1=${played('Mirage', 9, 16)}|map2=${played('Cache', 4, 16)}|map3={{Map|map=Inferno|finished=skip}}`)
    expect(only(page)).toMatchObject({ winner: 'team-nkt', forfeit: true })
  })

  it('reports a match both teams forfeited instead of guessing', () => {
    const page =
      swiss(`|opponent1={{TeamOpponent|a|score=FF}}|opponent2={{TeamOpponent|b|score=FF}}|finished=true
      |map1={{Map}}|map2={{Map}}|map3={{Map}}`)
    expect(page.results).toEqual([])
    expect(page.undecided).toEqual([expect.stringContaining('a v b')])
  })

  it('reads one in a bracket too (CROSSFIRE/Europe/Frost & Fire Cup/2026, third place)', () => {
    const { results } = readBracketPage(
      `{{Bracket|Bracket/4|id=x\n|R1M1={{Match|opponent1={{TeamOpponent|}}|opponent2={{TeamOpponent|}}}}
      |RxMTP={{Match|opponent1={{TeamOpponent|dimonix|score=W}}|opponent2={{TeamOpponent|project vcb|score=FF}}|finished=true|map1={{Map}}|map2={{Map}}|map3={{Map}}}}}}`,
      options,
    )
    expect(results).toMatchObject([
      { id: 'next/group-r1-dimonix-project-vcb-third', winner: 'dimonix', forfeit: true, maps: [] },
    ])
  })

  it('still wants the decider to be the last map when no map was given away', () => {
    const page = swiss(`|opponent1={{TeamOpponent|a}}|opponent2={{TeamOpponent|b}}|finished=true
      |map1=${played('Mirage', 7, 13)}|map2=${played('Inferno', 13, 7)}|map3=${played('Cache', 13, 7)}`)
    const result = only(page)
    expect(result.decider).toBe('cache')
    expect(MatchResult.safeParse({ ...result, decider: 'mirage' }).success).toBe(false)
  })

  it('refuses a result without maps that was not forfeited', () => {
    const { forfeit: _, ...rest } = only(whole)
    expect(MatchResult.safeParse(rest).success).toBe(false)
  })
})

describe('what a forfeit counts for', () => {
  const forfeit = MatchResult.parse({
    id: 'next/group-r1-a-b',
    stageId: 'group',
    round: 1,
    teamA: 'a',
    teamB: 'b',
    format: 'bo3',
    maps: [{ map: 'mirage', scoreA: 13, scoreB: 2 }],
    forfeit: true,
    winner: 'b',
    source: options.source,
  })

  it('moves no rating, but is applied once like any result', () => {
    const team = { rating: 1600.4, rd: 52.3, maps: {}, sources: [options.source] }
    const before: Ratings = {
      schemaVersion: 1,
      asOf: '2027-01-17T09:00:00.000Z',
      reason: 'prior',
      teams: { a: team, b: { ...team, rating: 1500 } },
      applied: [],
    }
    const now = '2027-01-17T10:00:00.000Z'
    const after = catchUpRatings(before, [forfeit], loadParams('0.4.0'), [], now)
    expect(after.teams).toEqual(before.teams)
    expect(after.applied).toEqual([forfeit.id])
    // A new time: every saved change of a rating set gets its own history file.
    expect(after.asOf).toBe(now)
  })

  it('is neither a hit nor a miss, nor still to play', () => {
    const record = stageTrackRecord(
      'group',
      [
        {
          schemaVersion: 1,
          eventId: 'next',
          stageId: 'group',
          beforeRound: 1,
          createdAt: '2027-01-17T00:00:00Z',
          modelVersion: 't',
          seed: 1,
          runs: 1,
          maxStandardError: 0,
          resultsCount: 0,
          ratingsAsOf: '2027-01-17T00:00:00Z',
          matches: [
            { teamA: 'a', teamB: 'b', format: 'bo3', pA: 0.8, confidence: 'high', reason: '' },
          ],
          teams: [],
        },
      ],
      [forfeit],
    )
    expect(record.pending).toBe(0)
    expect(record.brier).toBeUndefined()
    expect(record.rounds[0]?.matches).toEqual([])
  })

  it('drops out of a bet slip', () => {
    const slip = {
      kind: 'safer' as const,
      legs: [
        { teamA: 'a', teamB: 'b', pick: 'a', chance: 0.8 },
        { teamA: 'c', teamB: 'd', pick: 'c', chance: 0.5 },
      ],
    }
    const other = { stageId: 'group', round: 1, teamA: 'c', teamB: 'd', winner: 'c' }
    const winners = winnersByPair([forfeit, other], 'group', 1)
    expect(slipOutcome(slip, winners, () => 2)).toMatchObject({ status: 'won', odds: 2, units: 1 })
  })

  it('voids a slip whose only match was forfeited', () => {
    const slip = {
      kind: 'safer' as const,
      legs: [{ teamA: 'a', teamB: 'b', pick: 'a', chance: 0.8 }],
    }
    const winners = winnersByPair([forfeit], 'group', 1)
    const outcome = slipOutcome(slip, winners, () => 2)
    expect(outcome.status).toBe('void')
    expect(outcome.units).toBeUndefined()
  })
})
