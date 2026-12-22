import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  BookmakerOdds,
  EventConfig,
  EventResults,
  EventTeams,
  MatchResult,
  Snapshot,
} from '../../../data/schemas/index.ts'
import { scoreFor, seriesScore, stageMarketPicks } from '../../../engine/market-picks.ts'
import { eventAccuracy, mapsWon } from './accuracy.ts'
import { eventHighlights } from './event-highlights.ts'
import { fullSummary } from './event-summary.ts'
import { predictionRows, stageBoxes } from './overview.ts'
import { teamResults, teamRoad } from './teams.ts'
import { stagePicks } from './verdict.ts'

/**
 * The fictional event of `site/fixtures/events/fixture-forfeits-2026/` (seen in `vite --mode states`):
 * a Swiss match (1win beat Falcons, round 2) and the final (FURIA beat NAVI) were forfeited. A
 * forfeit decides who goes on and shows as W-FF; it is no part of how we score our predictions.
 */
const dir = new URL('../../fixtures/events/fixture-forfeits-2026/', import.meta.url)
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, dir), 'utf8'))
const config = EventConfig.parse(read('config.json'))
const teams = EventTeams.parse(read('teams.json'))
const results = EventResults.parse(read('results.json'))
const odds = BookmakerOdds.parse(read('bookmaker-odds.json')).entries
const snapshots = readdirSync(new URL('snapshots/', dir)).map((f) =>
  Snapshot.parse(read(`snapshots/${f}`)),
)
const matches = results.matches
const forfeited = matches.filter((m) => m.forfeit)

describe('a forfeited match on the site', () => {
  it('is in the fixture once in the Swiss stage and once in the playoffs', () => {
    expect(forfeited.map((m) => [m.stageId, m.winner])).toEqual([
      ['stage-1', '1win'],
      ['playoffs', 'furia'],
    ])
  })

  it('reads W-FF from the winner, FF-W from the other side', () => {
    const [swiss] = forfeited
    if (!swiss) throw new Error('no forfeit')
    expect(seriesScore(swiss)).toBe('W-FF')
    expect(scoreFor(swiss, '1win')).toBe('W-FF')
    expect(scoreFor(swiss, 'falcons')).toBe('FF-W')
  })

  it('counts a single map given away in the score', () => {
    const played = matches.find((m) => m.maps.length === 3)
    if (!played) throw new Error('no three-map match')
    const [first, second, third] = played.maps
    if (!first || !second || !third) throw new Error('no maps')
    const given = MatchResult.parse({
      ...played,
      decider: undefined,
      maps: [first, second],
      forfeitedMaps: [{ map: third.map, winner: played.winner }],
    })
    expect(seriesScore(given)).toBe('2-1')
    const road = teamRoad(given.winner, config, [given], [])
    expect(road[0]?.result).toEqual({ won: true, score: '2-1' })
    const loser = given.winner === given.teamA ? given.teamB : given.teamA
    expect(mapsWon(given, given.winner)).toEqual([2, 1])
    expect(mapsWon(given, loser)).toEqual([1, 2])
    // A Bo1's score is in rounds; its card still counts one map.
    const bo1 = MatchResult.parse({ ...played, format: 'bo1', decider: undefined, maps: [first] })
    const mapWinner = first.scoreA > first.scoreB ? played.teamA : played.teamB
    expect(mapsWon({ ...bo1, winner: mapWinner }, mapWinner)).toEqual([1, 0])
  })

  it('decides the stage, the bracket and the title', () => {
    expect(stageBoxes(config, matches, '2026-12-22').map((b) => [b.state, b.played])).toEqual([
      ['finished', 33],
      ['finished', 8],
    ])
    const summary = fullSummary({ config, teams, results }, '2026-12-22')
    expect(summary.champion).toBe('furia')
    expect(summary.final).toMatchObject({ winner: 'furia', loser: 'navi', score: 'W-FF' })
  })

  it("is in a team's road and last results, without our chance", () => {
    const final = teamRoad('navi', config, matches, snapshots).at(-1)
    expect(final).toMatchObject({ label: 'Final', result: { won: false, score: 'FF-W' } })
    expect(final?.p).toBeUndefined()
    expect(teamResults('furia', [{ config, results }]).at(-1)?.won).toBe(true)
  })

  it('is in no score of ours, and leaves nothing "to play"', () => {
    const accuracy = eventAccuracy({
      config,
      participants: teams.participants,
      results: matches,
      snapshots,
      alongsideSnapshots: [],
      benchmarks: [],
    })
    expect(accuracy.stages.map((s) => [s.scored, s.toPlay, s.unpredicted, s.forfeited])).toEqual([
      [32, 0, 0, 1],
      [7, 0, 0, 1],
    ])
    expect(accuracy.calibration.reduce((sum, bin) => sum + bin.count, 0)).toBe(39)
    const rows = predictionRows(config, matches, snapshots)
    expect(rows.map((row) => [row.scored, row.rounds.flat().length])).toEqual([
      [32, 32],
      [7, 7],
    ])
    expect(rows.flatMap((row) => row.rounds.flat())).not.toContain('open')
    expect(stagePicks(snapshots, matches, 'playoffs').size).toBe(7)
  })

  it('is no value pick, won or lost', () => {
    const shown = eventHighlights({ config, results, snapshots, odds })
    expect(shown.scored).toBe(39)
    expect(shown.latest?.nextMatches).toEqual([])
    // The same event with the two matches played: exactly their picks are gone.
    const asPlayed = matches.map((m) => ({ ...m, forfeit: undefined }))
    const picksOf = (of: MatchResult[]) =>
      config.stages.flatMap((stage) =>
        stage.marketRule
          ? stageMarketPicks(stage.id, stage.marketRule, snapshots, odds, of).rounds.flatMap((r) =>
              r.matches.flatMap((m) => (m.pick ? [`${stage.id} r${r.round} ${m.pick}`] : [])),
            )
          : [],
      )
    const left = picksOf(matches)
    expect(picksOf(asPlayed).filter((pick) => !left.includes(pick))).toEqual([
      'stage-1 r2 1win',
      'playoffs r3 furia',
    ])
    expect(shown.picks.won + shown.picks.lost).toBe(left.length)
  })
})
