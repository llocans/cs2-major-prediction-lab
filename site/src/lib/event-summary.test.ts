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
import { announcedSummary, fullSummary } from './event-summary.ts'

const config = EventConfig.parse(configJson)
const teams = EventTeams.parse(teamsJson)
const results = EventResults.parse(resultsJson)

describe('fullSummary', () => {
  it('derives PGL Singapore 2026 from its config and results', () => {
    expect(fullSummary({ config, teams, results }, '2026-12-13')).toMatchObject({
      id: 'pgl-major-singapore-2026',
      kind: 'full',
      start: '2026-11-24',
      end: '2026-12-13',
      teamCount: 32,
      // The final is logged (FURIA beat NAVI), so it is finished on its last day already.
      status: 'finished',
      champion: 'furia',
      // Liquipedia: FURIA beat NAVI in the Bo5 final.
      final: { winner: 'furia', loser: 'navi' },
      prizePoolUsd: 1250000,
      look: { banner: 'pgl-major-singapore-2026.webp' },
    })
  })

  it('is live with no champion before the final is logged', () => {
    const withoutFinal = {
      ...results,
      matches: results.matches.filter((m) => !(m.stageId === 'playoffs' && m.round === 3)),
    }
    const summary = fullSummary({ config, teams, results: withoutFinal }, '2026-12-12')
    expect(summary.status).toBe('live')
    expect(summary.champion).toBeUndefined()
  })
})

describe('announcedSummary', () => {
  it('is upcoming before its start', () => {
    const event = AnnouncedEvent.parse({
      schemaVersion: 1,
      id: 'example-cup-2027',
      name: 'Example Cup 2027',
      organizer: 'Example',
      start: '2027-03-01',
      end: '2027-03-10',
      teamCount: 16,
      stages: [],
      teams: [],
      qualifiers: [],
      location: { city: 'Valletta', country: 'Malta' },
      tier: { liquipedia: 'A-Tier' },
      look: { colour: '#9b7bff', mark: 'Example' },
      detailsSource: [{ name: 'test', retrievedAt: '2026-12-13' }],
      source: [{ name: 'test', retrievedAt: '2026-12-13' }],
    })
    expect(announcedSummary(event, '2026-12-13')).toMatchObject({
      kind: 'announced',
      status: 'upcoming',
      teamCount: 16,
    })
  })
})

describe('backtest', () => {
  it('marks a backtest config', () => {
    const summary = fullSummary(
      { config: { ...config, backtest: true }, teams, results },
      '2026-12-13',
    )
    expect(summary.backtest).toBe(true)
    expect(fullSummary({ config, teams, results }, '2026-12-13').backtest).toBeUndefined()
  })
})
