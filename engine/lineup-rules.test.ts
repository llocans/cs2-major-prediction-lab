import { describe, expect, it } from 'vitest'
import { describeChange, LINEUP_DELTA, lineupChange, samePlayer } from './lineup-rules.ts'

const five = ['a', 'b', 'c', 'd', 'e']
const change = (players: string[], standIns: string[] = [], rated = [five]) => {
  const result = lineupChange(rated, { players, standIns })
  if (!result) throw new Error('no change')
  return result
}

describe('lineupChange', () => {
  it('counts the players of the rated five who are missing, named replacement or not', () => {
    expect(change(five).delta).toBe(0)
    expect(change(['a', 'b', 'c', 'd', 'x']).delta).toBe(LINEUP_DELTA.one)
    expect(change(['a', 'b', 'c'])).toMatchObject({ out: ['d', 'e'], open: 2, delta: -10 })
    expect(change(['a', 'b', 'c', 'x', 'y'])).toMatchObject({ open: 0, delta: -10 })
    expect(change(['a', 'b', 'x', 'y', 'z']).delta).toBe(-25)
  })

  it('takes a stand-in once, whatever else changed', () => {
    expect(change(['a', 'b', 'c', 'd', 'x'], ['x']).delta).toBe(-25)
    expect(change(['a', 'b', 'x', 'y', 'z'], ['x']).delta).toBe(-25)
    // Named by the team page only, which does not say for whom.
    expect(change([...five, 'x'], ['x']).delta).toBe(-25)
    // A stand-in who earned the rating too is no change.
    expect(change(five, ['e']).delta).toBe(0)
  })

  it('compares with the nearest of the fives that earned the rating', () => {
    expect(change(five, [], [['a', 'b', 'c', 'd', 'sub'], five]).out).toEqual([])
  })

  it('says nothing when a side is unknown', () => {
    expect(lineupChange([five], { players: [], standIns: [] })).toBeUndefined()
    expect(lineupChange([], { players: five, standIns: [] })).toBeUndefined()
  })
})

describe('samePlayer', () => {
  it('meets the spellings of two sources, not two players', () => {
    expect(samePlayer('Brain', 'Brain47')).toBe(true)
    expect(samePlayer('huNter-', 'hunter')).toBe(true)
    expect(samePlayer('Jame', 'James')).toBe(false)
    expect(samePlayer('910', '91')).toBe(false)
  })
})

describe('describeChange', () => {
  it('reads as a plain sentence', () => {
    expect(describeChange(change(['a', 'b', 'c']))).toBe('d and e are out, 2 places open')
    expect(describeChange(change(['a', 'b', 'c', 'd', 'x'], ['x']))).toBe('e is out, x stands in')
    expect(describeChange(change(['a', 'b', 'c', 'x', 'y'], ['y']))).toBe(
      'd and e are out, x in, y stands in',
    )
  })
})
