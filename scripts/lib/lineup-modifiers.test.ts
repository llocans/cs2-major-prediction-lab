import { describe, expect, it } from 'vitest'
import type { EventCheck, Modifier } from '../../data/schemas/index.ts'
import { lineupNewsPrefix, syncLineupModifiers } from './lineup-modifiers.ts'

const span = { start: '2027-01-17', end: '2027-01-24' }
const source = { name: 'made up', retrievedAt: '2027-01-10' }
const lineup = (delta: number, out: string[]): EventCheck['lineups'][number] => ({
  teamId: 'falcons',
  players: ['a'],
  rated: [],
  out,
  joined: [],
  standIns: [],
  open: 0,
  delta,
  readOn: '2027-01-10',
  source,
})
const other: Modifier = {
  id: 'by-hand',
  teamId: 'falcons',
  delta: 5,
  reason: 'something else entirely',
  source,
  createdAt: '2027-01-01',
  expires: '2027-01-24',
}
const news = (delta: number): Modifier => ({
  ...other,
  id: `${lineupNewsPrefix('ev', 'falcons')}2027-01-16`,
  delta,
  createdAt: '2027-01-16',
})
const sync = (before: Modifier[], now: EventCheck['lineups'][number], today: string) =>
  syncLineupModifiers(before, 'ev', [now], span, today)
const two = lineup(-10, ['x', 'y'])

describe('syncLineupModifiers', () => {
  it('adds one adjustment, keeps it while nothing changes and never touches others', () => {
    const first = sync([other], two, '2027-01-10')
    expect(first.map((m) => [m.id, m.delta])).toEqual([
      ['by-hand', 5],
      ['lineup-ev-falcons-2027-01-10', -10],
    ])
    expect(sync(first, two, '2027-01-12')).toEqual(first)
    expect(sync(first, lineup(0, []), '2027-01-12')).toEqual([other])
  })

  it('waits while the team still plays another event', () => {
    const later = () => '2027-01-15'
    const waiting = syncLineupModifiers([], 'ev', [two], span, '2027-01-10', later)
    expect(waiting.map((m) => m.createdAt)).toEqual(['2027-01-15'])
    expect(syncLineupModifiers(waiting, 'ev', [two], span, '2027-01-11', later)).toEqual(waiting)
    // One made before the other event was known starts later too.
    const early = sync([], two, '2027-01-10')
    const moved = syncLineupModifiers(early, 'ev', [two], span, '2027-01-11', later)
    expect(moved.map((m) => m.createdAt)).toEqual(['2027-01-15'])
  })

  it('ends one during the event instead of removing it', () => {
    const first = sync([], two, '2027-01-10')
    expect(sync(first, lineup(0, []), '2027-01-19')).toEqual([
      { ...first[0], expires: '2027-01-18' },
    ])
  })

  it('counts late news instead of its own until the page shows as much', () => {
    const first = [...sync([], two, '2027-01-10'), news(-25)]
    expect(sync(first, two, '2027-01-16').map((m) => m.delta)).toEqual([-25])
    expect(sync([news(-25)], lineup(0, []), '2027-01-16')).toEqual([news(-25)])
    const shown = sync([news(-25)], lineup(-25, ['x']), '2027-01-16')
    expect(shown.map((m) => m.id)).toEqual(['lineup-ev-falcons-2027-01-16'])
  })
})
