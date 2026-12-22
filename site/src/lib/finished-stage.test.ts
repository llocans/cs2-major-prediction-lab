import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { SwissStage } from '../../../data/schemas/event-config.ts'
import { EventConfig, EventResults, EventTeams, Snapshot } from '../../../data/schemas/index.ts'
import { stageSeeds } from '../../../engine/swiss/stage-seeds.ts'
import { finalOutlook, finishedRows, stageStart } from './finished-stage.ts'

describe('finalOutlook', () => {
  const rules = { winsToAdvance: 1, lossesToEliminate: 1, initialPairing: [[1, 2]] as const }

  it('is undefined while a team still plays', () => {
    expect(finalOutlook(['a', 'b'], [], rules)).toBeUndefined()
  })

  it('gives each team its final record once everyone is through or out', () => {
    const final = finalOutlook(
      ['a', 'b'],
      [{ round: 1, teamA: 'a', teamB: 'b', winner: 'b' }],
      rules,
    )
    expect(final?.map((t) => [t.teamId, t.record, t.p30, t.pAdvance, t.p03])).toEqual([
      ['b', '1-0', 1, 1, 0],
      ['a', '0-1', 0, 0, 1],
    ])
  })
})

describe('a finished stage at PGL Singapore', () => {
  const dir = new URL('../../../data/events/pgl-major-singapore-2026/', import.meta.url)
  const read = (file: string): unknown => JSON.parse(readFileSync(new URL(file, dir), 'utf8'))
  const config = EventConfig.parse(read('config.json'))
  const teams = EventTeams.parse(read('teams.json')).participants
  const results = EventResults.parse(read('results.json')).matches
  const stage = config.stages.find((s): s is SwissStage => s.id === 'stage-3' && s.type === 'swiss')
  if (!stage) throw new Error('no stage 3')
  const first = Snapshot.parse(read('snapshots/stage-3-r1.json'))
  const second = Snapshot.parse(read('snapshots/stage-3-r2.json'))
  const played = results.filter((m) => m.stageId === stage.id)
  const seeds = stageSeeds(teams, stage.id)

  it('shows the frozen chances from before it, with how each team finished', () => {
    const final = finalOutlook(seeds, played, stage)
    const start = stageStart([second, first], stage)
    if (!final || !start) throw new Error('not finished, or no snapshot')
    const rows = finishedRows(final, start)
    expect(rows).toHaveLength(16)
    for (const row of rows) {
      const saved = first.teams.find((t) => t.teamId === row.teamId)
      expect([row.p30, row.p03, row.pAdvance]).toEqual([saved?.p30, saved?.p03, saved?.pAdvance])
      const wins = played.filter((m) => m.winner === row.teamId).length
      expect(row.finished).toMatch(wins === 3 ? /^3-[012] advanced$/ : /^[012]-3 eliminated$/)
    }
    const order = rows.map((row) => row.pAdvance ?? 0)
    expect(order).toEqual([...order].sort((a, b) => b - a))
  })

  it('is not finished while a team still plays', () => {
    const live = played.filter((m) => m.round < 5)
    expect(finalOutlook(seeds, live, stage)).toBeUndefined()
  })

  it('has no chances to show when none were saved before its first match', () => {
    expect(stageStart([second], stage)).toBeUndefined()
    expect(stageStart([], stage)).toBeUndefined()
  })
})
