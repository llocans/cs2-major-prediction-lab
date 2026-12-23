import { describe, expect, it } from 'vitest'
import configJson from '../../../data/events/pgl-major-singapore-2026/config.json'
import resultsJson from '../../../data/events/pgl-major-singapore-2026/results.json'
import teamsJson from '../../../data/events/pgl-major-singapore-2026/teams.json'
import {
  AnnouncedEvent,
  EventConfig,
  EventResults,
  EventTeams,
} from '../../../data/schemas/index.ts'
import fixtureJson from '../../fixtures/events/fixture-cup-2027/announced.json'
import { latestEvent } from './team-history.ts'
import {
  beforeItStarts,
  bracketRounds,
  groupPlaces,
  placeTimelineLabels,
  stageSummary,
  type TimelinePoint,
  teamSlots,
} from './upcoming.ts'

// A fictional event (site/fixtures/): not real data.
const fixture = AnnouncedEvent.parse(fixtureJson)
const empty = AnnouncedEvent.parse({
  ...fixtureJson,
  teams: [],
  qualifiers: [],
  mapPool: undefined,
})

describe('beforeItStarts', () => {
  it('places today, the qualifiers, the start and the last day to scale', () => {
    const { points, tba } = beforeItStarts(fixture, '2026-12-13')
    expect(points.map((p) => p.label)).toEqual([
      'Today',
      'Qualifier',
      'Group stage starts',
      'Last day',
    ])
    expect(points[0]).toMatchObject({ at: 0, sub: '7 of 16 teams known' })
    expect(points.at(-1)).toMatchObject({ at: 1, sub: 'Final, Bo5' })
    // Jan 1 is 19 of the 42 days to Jan 24.
    expect(points[1]?.at).toBeCloseTo(19 / 42)
    expect(tba).toEqual([
      'Fixture qualifier West',
      'Playoffs dates',
      'Draw',
      'Match times',
      'Prize pool',
    ])
  })

  it('works with no teams known and leaves past steps out', () => {
    const { points, tba } = beforeItStarts(empty, '2027-01-05')
    expect(points[0]?.sub).toBe('No teams announced yet')
    expect(tba).toContain('Map pool')
  })
})

describe('teamSlots', () => {
  const ratings = { navi: { rating: 1650 }, furia: { rating: 1700 }, nip: { rating: 1600 } }

  it('lists rated teams by our rank, then unrated, qualifier and open places', () => {
    const slots = teamSlots(fixture, ratings)
    expect(slots).toHaveLength(16)
    expect(slots.slice(0, 3).map((s) => (s.kind === 'known' ? [s.teamId, s.rank] : []))).toEqual([
      ['furia', 1],
      ['navi', 2],
      ['nip', 3],
    ])
    expect(slots.filter((s) => s.kind === 'known')).toHaveLength(7)
    expect(slots.filter((s) => s.kind === 'qualifier')).toHaveLength(4)
    expect(slots.filter((s) => s.kind === 'open')).toHaveLength(5)
  })

  it('is all open places with no teams known', () => {
    expect(teamSlots(empty, ratings).every((s) => s.kind === 'open')).toBe(true)
  })
})

describe('format', () => {
  const [groups, playoffs] = fixture.stages
  if (!groups || !playoffs) throw new Error('fixture changed')

  it('sums a stage up', () => {
    expect(stageSummary(groups)).toBe('4 groups of 4 · double elimination (GSL) · all Bo3')
    expect(stageSummary(playoffs)).toBe('12 teams · single elimination · Bo3, final Bo5')
  })

  it('draws a 12-team bracket: a round of 12, then halves', () => {
    expect(bracketRounds(playoffs)).toEqual([
      { name: 'Round of 12', matches: 4, format: 'bo3' },
      { name: 'Quarterfinals', matches: 4, format: 'bo3' },
      { name: 'Semifinals', matches: 2, format: 'bo3' },
      { name: 'Final', matches: 1, format: 'bo5' },
    ])
  })

  it('says where each group place goes', () => {
    expect(groupPlaces(groups).map((p) => p.outcome)).toEqual(['best', 'on', 'on', 'out'])
  })
})

describe('latestEvent', () => {
  const event = {
    config: EventConfig.parse(configJson),
    teams: EventTeams.parse(teamsJson),
    results: EventResults.parse(resultsJson),
    status: 'finished' as const,
  }

  it('says how far a team got at its latest event', () => {
    // Liquipedia: FURIA won, NAVI lost the final, G2 won the third-place match.
    expect(latestEvent('furia', [event])?.result).toBe('Champion')
    expect(latestEvent('navi', [event])?.result).toBe('Runner-up')
    expect(latestEvent('g2', [event])?.result).toBe('3rd place')
    expect(latestEvent('vitality', [event])?.result).toBe('Out in the quarterfinals')
    expect(latestEvent('heroic', [event])?.result).toMatch(/^Out in Stage \d · \d-3$/)
    expect(latestEvent('not-a-team', [event])).toBeUndefined()
  })

  it('marks a team still playing at a live event', () => {
    const live = {
      ...event,
      status: 'live' as const,
      results: {
        ...event.results,
        matches: event.results.matches.filter((m) => m.stageId !== 'playoffs'),
      },
    }
    expect(latestEvent('furia', [live])).toMatchObject({ playingNow: true })
  })
})

describe('placeTimelineLabels', () => {
  const point = (at: number, label: string): TimelinePoint => ({
    start: '2027-01-01',
    label,
    kind: 'stage',
    at,
  })

  it('alternates above and below when there is room', () => {
    const labels = placeTimelineLabels([point(0, 'a'), point(0.5, 'b'), point(1, 'c')], 800)
    expect(labels.map((l) => l.lane)).toEqual(['above', 'below', 'above'])
  })

  it('moves a label to the other side when its own side is taken', () => {
    // b and c are 40 px apart: c cannot go below b, so it goes above (a is far away).
    const labels = placeTimelineLabels([point(0, 'a'), point(0.9, 'b'), point(0.95, 'c')], 800)
    expect(labels.map((l) => [l.lane, l.points.map((p) => p.label).join()])).toEqual([
      ['above', 'a'],
      ['below', 'b'],
      ['above', 'c'],
    ])
  })

  it('joins a label to the one before it when neither side has room, and never overlaps', () => {
    // BLAST Open Singapore 2027 at 1024 px: today, 19 Mar, 26 Mar, 28 Mar on about 800 px.
    const points = [
      point(0, 'Today'),
      point(0.913, 'Group'),
      point(0.981, 'Playoffs'),
      point(1, 'Last'),
    ]
    const labels = placeTimelineLabels(points, 800)
    expect(labels.map((l) => l.points.map((p) => p.label).join())).toEqual([
      'Today',
      'Group',
      'Playoffs,Last',
    ])
    for (const lane of ['above', 'below'] as const) {
      const xs = labels.filter((l) => l.lane === lane).map((l) => l.at * 800)
      for (let i = 1; i < xs.length; i++)
        expect((xs[i] ?? 0) - (xs[i - 1] ?? 0)).toBeGreaterThanOrEqual(160)
    }
  })
})
