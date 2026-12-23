import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import oddsJson from '../../../data/events/pgl-major-singapore-2026/bookmaker-odds.json'
import configJson from '../../../data/events/pgl-major-singapore-2026/config.json'
import resultsJson from '../../../data/events/pgl-major-singapore-2026/results.json'
import {
  BookmakerOdds,
  EventConfig,
  EventResults,
  type PlayoffStage,
  Snapshot,
  type SwissStage,
} from '../../../data/schemas/index.ts'
import {
  lastRounds,
  nextMatches,
  oddsBeforeStages,
  playoffPlaces,
  predictionRows,
  roundLabel,
  stageBoxes,
  standings,
  swissShape,
  titleRace,
  wentTo,
} from './overview.ts'
import { parseAsOf, resultsAsOf, snapshotsAsOf, todayAsOf } from './preview.ts'

const config = EventConfig.parse(configJson)
const results = EventResults.parse(resultsJson).matches
const odds = BookmakerOdds.parse(oddsJson).entries
const dir = new URL('../../../data/events/pgl-major-singapore-2026/snapshots/', import.meta.url)
const snapshots = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => Snapshot.parse(JSON.parse(readFileSync(new URL(f, dir), 'utf8'))))
const playoffs = config.stages.find((s): s is PlayoffStage => s.type === 'single-elimination')
const stage3 = config.stages.find((s): s is SwissStage => s.id === 'stage-3')
if (!playoffs || !stage3) throw new Error('PGL Singapore config changed')

/** Singapore as it stood when a snapshot was saved: real data, only earlier. */
function at(cut: string) {
  const asOf = parseAsOf(`pgl-major-singapore-2026/${cut}`)
  return {
    results: resultsAsOf(config, results, asOf),
    snapshots: snapshotsAsOf(config, snapshots, asOf),
    today: todayAsOf(config, asOf) ?? '',
  }
}

describe('swissShape', () => {
  it('gives a 16-team, 3-win Swiss stage 33 matches and 8 teams through', () => {
    expect(swissShape(stage3)).toEqual({
      matches: 33,
      rounds: [8, 8, 8, 6, 3],
      through: 8,
    })
  })
})

describe('lastRounds', () => {
  it('splits the matches not predicted yet by round, from the end of the stage', () => {
    expect(lastRounds(stage3, 33)).toEqual([8, 8, 8, 6, 3])
    expect(lastRounds(stage3, 25)).toEqual([8, 8, 6, 3])
    // A forfeit in round 1 leaves one match fewer to score.
    expect(lastRounds(stage3, 32)).toEqual([7, 8, 8, 6, 3])
    expect(lastRounds(playoffs, 8)).toEqual([4, 2, 2])
    expect(lastRounds(stage3, 0)).toEqual([])
  })
})

describe('stageBoxes', () => {
  it('shows every stage finished at the end, with who came through', () => {
    const boxes = stageBoxes(config, results, '2026-12-13')
    expect(boxes.map((b) => b.state)).toEqual(['finished', 'finished', 'finished', 'finished'])
    expect(boxes[2]?.through).toHaveLength(8)
    // Liquipedia: FURIA beat NAVI in the final.
    expect(boxes[3]?.through).toEqual(['furia'])
  })

  it('shows the playoffs live before the quarterfinals', () => {
    const live = at('playoffs-r1')
    const boxes = stageBoxes(config, live.results, live.today)
    expect(boxes.map((b) => b.state)).toEqual(['finished', 'finished', 'finished', 'live'])
    expect(boxes[3]).toMatchObject({ played: 0, total: 8, through: [] })
  })

  it('shows later stages upcoming during Stage 1', () => {
    const live = at('stage-1-r3')
    expect(stageBoxes(config, live.results, live.today).map((b) => b.state)).toEqual([
      'live',
      'upcoming',
      'upcoming',
      'upcoming',
    ])
  })

  it('reads a stage past its last day as finished, results or not (a backtest not run)', () => {
    const boxes = stageBoxes(config, [], '2026-12-20')
    expect(boxes.every((b) => b.state === 'finished' && b.through.length === 0)).toBe(true)
    expect(boxes.map((b) => b.throughSlots)).toEqual([8, 8, 8, 1])
  })
})

describe('nextMatches', () => {
  it('lists the quarterfinals before they start, soonest first, with kickoffs', () => {
    const live = at('playoffs-r1')
    const next = nextMatches(config, live.results, live.snapshots, odds)
    expect(next).toHaveLength(4)
    expect(next.every((m) => m.stageId === 'playoffs' && m.round === 1)).toBe(true)
    const kickoffs = next.map((m) => m.startsAt ?? '')
    expect(kickoffs).toEqual([...kickoffs].sort())
  })

  it('is empty once the event is over', () => {
    expect(nextMatches(config, results, snapshots, odds)).toEqual([])
  })

  it('names the round', () => {
    expect(roundLabel(playoffs, 1)).toBe('Quarterfinals')
    expect(roundLabel(stage3, 2)).toBe('Round 2')
  })
})

describe('titleRace', () => {
  it('has all eight playoff teams before the quarterfinals, with their path', () => {
    const live = at('playoffs-r1')
    const race = titleRace(config, live.results, live.snapshots, odds)
    expect(race?.teams).toHaveLength(8)
    const [top] = race?.teams ?? []
    // playoffs-r1 snapshot: FURIA 33.5%, the favourite.
    expect(top).toMatchObject({ teamId: 'furia', pTitle: 0.335 })
    expect(top?.path.map((s) => s.label)).toEqual(['Semifinal', 'Final', 'Title'])
    expect(top?.next).toMatchObject({ opponent: 'spirit' })
  })

  it('leaves out the semifinal step once it is sure, and teams knocked out', () => {
    const live = at('playoffs-r2')
    const race = titleRace(config, live.results, live.snapshots, odds)
    expect(race?.teams).toHaveLength(4)
    expect(race?.teams[0]?.path.map((s) => s.label)).toEqual(['Final', 'Title'])
  })

  it('drops teams that lost since the snapshot', () => {
    const live = at('playoffs-r2')
    const semis = results.filter((m) => m.stageId === 'playoffs' && m.round === 2)
    const race = titleRace(config, [...live.results, ...semis], live.snapshots, odds)
    expect(race?.teams.map((t) => t.teamId).sort()).toEqual(['furia', 'navi'])
  })

  it('has none while the snapshot covers only its stage (Stage 2)', () => {
    const live = at('stage-2-r3')
    expect(titleRace(config, live.results, live.snapshots, odds)).toBeUndefined()
  })

  it('covers the whole field in Stage 3', () => {
    const live = at('stage-3-r1')
    const race = titleRace(config, live.results, live.snapshots, odds)
    expect(race?.teams.length).toBeGreaterThan(8)
    expect(race?.teams[0]?.path.map((s) => s.label)).toEqual(['Playoffs', 'Title'])
  })
})

describe('wentTo', () => {
  it('names the round each team first lost in, whatever the third-place match said', () => {
    expect(Object.fromEntries(wentTo(playoffs, results))).toEqual({
      furia: 'Champion',
      navi: 'Final',
      g2: 'Semifinal',
      '1win': 'Semifinal',
      fut: 'Quarterfinal',
      nip: 'Quarterfinal',
      spirit: 'Quarterfinal',
      vitality: 'Quarterfinal',
    })
  })
})

describe('standings', () => {
  it('places the playoff teams from the results', () => {
    // Liquipedia: FURIA beat NAVI in the final; G2 beat THE ONE for third.
    expect(playoffPlaces(playoffs, results)?.slice(0, 4)).toEqual(['furia', 'navi', 'g2', '1win'])
    const groups = standings(playoffs, results)
    expect(groups.map((g) => g.label)).toEqual(['1st', '2nd', '3rd', '4th', '5th–8th'])
    expect(groups[4]?.teams.sort()).toEqual(['fut', 'nip', 'spirit', 'vitality'])
  })

  it('is empty before the final', () => {
    expect(standings(playoffs, at('playoffs-r3').results)).toEqual([])
  })

  it('shares third place without a third-place match', () => {
    const noDecider = { ...playoffs, thirdPlaceDecider: false }
    const withoutThird = results.filter(
      (m) =>
        !(m.stageId === 'playoffs' && m.round === 3 && m.teamA !== 'furia' && m.teamB !== 'furia'),
    )
    expect(standings(noDecider, withoutThird).map((g) => g.label)).toEqual([
      '1st',
      '2nd',
      '3rd–4th',
      '5th–8th',
    ])
  })
})

describe('predictionRows', () => {
  it('scores every match of the event, one square each', () => {
    const rows = predictionRows(config, results, snapshots)
    expect(rows.map((r) => r.rounds.flat().length)).toEqual([33, 33, 33, 8])
    // The home page's record: the favourite won 64 of 107.
    expect(rows.reduce((s, r) => s + r.favouriteWon, 0)).toBe(64)
    expect(rows.reduce((s, r) => s + r.scored, 0)).toBe(107)
    expect(rows.flatMap((r) => r.rounds.flat()).includes('open')).toBe(false)
  })

  it('draws matches still to play as open squares', () => {
    const live = at('playoffs-r1')
    const row = predictionRows(config, live.results, live.snapshots)[3]
    expect(row?.rounds.flat()).toEqual(Array(8).fill('open'))
    expect(row?.scored).toBe(0)
  })

  it('reads TBA (nothing scored) for a backtest without snapshots', () => {
    const rows = predictionRows(config, [], [])
    expect(rows.every((r) => r.scored === 0)).toBe(true)
  })
})

describe('oddsBeforeStages', () => {
  it("gives the champion's title chance before Stage 3 and the playoffs", () => {
    const said = oddsBeforeStages(config, snapshots, 'furia')
    expect(said.map((s) => s.stage.id)).toEqual(['stage-3', 'playoffs'])
    expect(said[1]).toMatchObject({ p: 0.335, rank: 1 })
  })
})
