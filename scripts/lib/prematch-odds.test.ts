import { describe, expect, it } from 'vitest'
import {
  type ComingFixture,
  type FixtureOdds,
  fallbackAllowed,
  findFixtures,
  offeredPrices,
  parseComing,
  parseOdds,
  type RoundMatch,
  readable,
  readingDue,
  unknownNames,
  unpriced,
} from './prematch-odds.ts'

const at = (time: string) => new Date(`2027-01-${time}:00Z`)
const SAVED = '2027-01-16T20:02:00Z'
const match = (teamA: string, teamB: string, over: Partial<RoundMatch> = {}): RoundMatch => ({
  teamA,
  teamB,
  startsAt: '2027-01-17T10:00:00Z',
  played: false,
  slipped: false,
  ...over,
})
const read = (time: string) => ({ observedAt: `2027-01-${time}:00Z` })

describe('readingDue', () => {
  const later = match('c', 'd', { startsAt: '2027-01-17T15:00:00Z' })

  it('reads first once the prediction is saved, and only while nothing is logged', () => {
    const none = [match('a', 'b'), later]
    expect(readingDue(none, SAVED, at('16T20:03'))).toBe('first')
    expect(readingDue(none, SAVED, at('16T20:17'))).toBe('first')
    expect(readingDue(none, SAVED, at('16T20:32'))).toBeUndefined()
    const one = [match('a', 'b', read('16T20:03')), later]
    expect(readingDue(one, SAVED, at('16T20:17'))).toBeUndefined()
  })

  it('reads again an hour before the first kickoff, once', () => {
    const logged = [match('a', 'b', read('16T20:03')), { ...later, ...read('16T20:03') }]
    expect(readingDue(logged, SAVED, at('17T08:47'))).toBeUndefined()
    expect(readingDue(logged, SAVED, at('17T09:02'))).toBe('refresh')
    const again = [match('a', 'b', read('17T09:02')), { ...later, ...read('17T09:02') }]
    expect(readingDue(again, SAVED, at('17T09:17'))).toBeUndefined()
    // The later matches keep that reading: no request per kickoff.
    expect(readingDue(again, SAVED, at('17T14:17'))).toBeUndefined()
  })

  it('asks again every fourth hour only while a price is missing', () => {
    const missing = [match('a', 'b', read('16T20:03')), later]
    expect(readingDue(missing, SAVED, at('17T00:02'))).toBe('retry')
    expect(readingDue(missing, SAVED, at('17T00:17'))).toBeUndefined()
    expect(readingDue(missing, SAVED, at('17T02:02'))).toBeUndefined()
    const complete = [match('a', 'b', read('16T20:03')), { ...later, ...read('16T20:03') }]
    expect(readingDue(complete, SAVED, at('17T00:02'))).toBeUndefined()
  })

  it('never reads for matches played, slipped or about to start', () => {
    const done = [
      match('a', 'b', { played: true }),
      match('c', 'd', { slipped: true, ...read('16T20:03') }),
    ]
    expect(readingDue(done, SAVED, at('17T09:02'))).toBeUndefined()
    const soon = [match('a', 'b')]
    expect(readingDue(soon, SAVED, at('17T09:02'))).toBe('refresh')
    expect(readingDue(soon, SAVED, at('17T09:55'))).toBeUndefined()
    expect(readingDue(soon, SAVED, at('17T12:02'))).toBeUndefined()
  })

  it('a round drawn within the hour before its first match is read once', () => {
    const drawn = '2027-01-17T09:16:00Z'
    expect(readingDue([match('a', 'b')], drawn, at('17T09:17'))).toBe('first')
    expect(readingDue([match('a', 'b', read('17T09:17'))], drawn, at('17T09:32'))).toBeUndefined()
  })

  it('without any kickoff on the page still reads first and retries', () => {
    const { startsAt: _, ...noTime } = match('a', 'b')
    expect(readingDue([noTime], SAVED, at('16T20:03'))).toBe('first')
    expect(readingDue([noTime], SAVED, at('17T04:02'))).toBe('retry')
    expect(fallbackAllowed(noTime, [noTime], at('17T04:02'))).toBe(false)
  })

  it('spends at most 7 readings on a round drawn the evening before, whatever is missing', () => {
    // Nothing is ever priced: the worst case the budget in docs/sources.md is worked out from.
    const never = [match('a', 'b'), later]
    const due: string[] = []
    for (let t = at('16T20:02').getTime(); t < at('17T10:00').getTime(); t += 15 * 60_000) {
      const kind = readingDue(never, SAVED, new Date(t))
      if (kind) due.push(kind)
    }
    expect(due.filter((k) => k === 'first')).toHaveLength(2)
    expect(due.filter((k) => k === 'retry')).toHaveLength(3)
    expect(due.filter((k) => k === 'refresh')).toHaveLength(2)
  })
})

describe('fallbackAllowed', () => {
  const first = match('a', 'b')
  const late = match('c', 'd', { startsAt: '2027-01-17T15:00:00Z' })
  const all = [first, late]
  it('waits for Pinnacle until its last chance before the match', () => {
    expect(fallbackAllowed(first, all, at('16T20:03'))).toBe(false)
    expect(fallbackAllowed(first, all, at('17T08:02'))).toBe(false)
    expect(fallbackAllowed(first, all, at('17T09:02'))).toBe(true)
    // Six hours to go: the 12:00 reading is still ahead.
    expect(fallbackAllowed(late, all, at('17T09:02'))).toBe(false)
    expect(fallbackAllowed(late, all, at('17T12:02'))).toBe(true)
  })
})

it('readable and unpriced leave out matches that are played, slipped or starting', () => {
  const now = at('17T09:57')
  const all = [
    match('a', 'b'),
    match('c', 'd', { startsAt: '2027-01-17T12:00:00Z' }),
    match('e', 'f', { startsAt: '2027-01-17T12:00:00Z', ...read('16T20:03') }),
    match('g', 'h', { startsAt: '2027-01-17T12:00:00Z', slipped: true }),
    match('i', 'j', { played: true }),
  ]
  expect(readable(all, now).map((m) => m.teamA)).toEqual(['c', 'e'])
  expect(unpriced(all, now).map((m) => m.teamA)).toEqual(['c'])
})

const coming = (
  id: string,
  p1: string,
  p2: string,
  tournamentId: number,
  startTime = '2027-01-17T10:00:00Z',
): ComingFixture => ({
  fixtureId: id,
  tournamentId,
  tournamentName: `T${tournamentId}`,
  participant1Name: p1,
  participant2Name: p2,
  startTime,
  statusId: 0,
})
const teams = ['Alpha', 'Beta', 'Gamma', 'Delta'].map((n) => ({ id: n.toLowerCase(), names: [n] }))

describe('findFixtures', () => {
  const wanted = [match('alpha', 'beta'), match('gamma', 'delta')]
  it('finds pairs in either order and puts the tournament with most of the round first', () => {
    const found = findFixtures(
      wanted,
      [
        coming('old', 'Alpha Esports', 'Beta', 1),
        coming('new', 'Beta', 'Alpha', 2),
        coming('gd', 'Team Gamma', 'Delta', 2),
        coming('x', 'Alpha', 'Someone', 3),
      ],
      teams,
    )
    expect(found.get('alpha|beta')?.map((f) => f.fixture.fixtureId)).toEqual(['new', 'old'])
    expect(found.get('alpha|beta')?.map((f) => f.teamAIsParticipant1)).toEqual([false, true])
    expect(found.get('delta|gamma')?.[0]?.fixture.fixtureId).toBe('gd')
  })
  it('on a tie keeps the id the event has', () => {
    const twice = [coming('old', 'Alpha', 'Beta', 1), coming('new', 'Alpha', 'Beta', 2)]
    const found = findFixtures([match('alpha', 'beta')], twice, teams, 2)
    expect(found.get('alpha|beta')?.map((f) => f.fixture.fixtureId)).toEqual(['new', 'old'])
  })
  it('without a kickoff takes only a tournament that is surely the event', () => {
    const noTime = wanted.map(({ startsAt: _, ...m }) => m)
    const elsewhere = coming('x', 'Alpha', 'Beta', 3)
    expect(findFixtures(noTime, [elsewhere], teams).size).toBe(0)
    expect(findFixtures(noTime, [elsewhere], teams, 3).size).toBe(1)
    expect(findFixtures(noTime, [elsewhere, coming('y', 'Gamma', 'Delta', 3)], teams).size).toBe(2)
  })
  it('leaves out the same pair on another day', () => {
    const other = coming('later', 'Alpha', 'Beta', 9, '2027-01-19T10:00:00Z')
    expect(findFixtures(wanted, [other], teams).size).toBe(0)
  })
})

it('names a team OddsPapi spells in a way we do not know', () => {
  const wanted = [match('alpha', 'beta')]
  const odd = coming('x', 'Alpha', 'Betta Boys', 2)
  const otherDay = coming('y', 'Alpha', 'Someone', 3, '2027-01-19T10:00:00Z')
  expect(unknownNames(wanted, [odd, otherDay], teams)).toEqual(['Betta Boys'])
  expect(unknownNames([], [odd], teams)).toEqual([])
})

describe('offeredPrices', () => {
  // Shaped like a real answer (read 2026-12-23).
  const answer = (over: object = {}, book: object = {}, market: object = {}, side: object = {}) =>
    parseOdds([
      {
        fixtureId: 'od1',
        statusId: 0,
        startTime: '2027-01-17T10:00:00.000Z',
        trueStartTime: null,
        bookmakerOdds: {
          pinnacle: {
            bookmakerIsActive: true,
            suspended: false,
            markets: {
              '171': {
                marketActive: true,
                outcomes: {
                  '171': { players: { '0': { active: true, price: 2.65, limit: 75 } } },
                  '172': { players: { '0': { active: true, price: 1.45, ...side } } },
                },
                ...market,
              },
            },
            ...book,
          },
        },
        ...over,
      },
    ])[0] as FixtureOdds
  const market = { marketId: '171', outcomes: ['171', '172'] as [string, string] }
  const offer = (odds: FixtureOdds, now = at('17T09:02')) =>
    offeredPrices(odds, 'pinnacle', market, now)

  it('gives both prices, participant 1 first', () => {
    expect(offer(answer())).toEqual([2.65, 1.45])
    expect(offeredPrices(answer(), 'unibet', market, at('17T09:02'))).toBeUndefined()
  })
  it('gives nothing once the match may have started', () => {
    expect(offer(answer({ statusId: 1 }))).toBeUndefined()
    expect(offer(answer({ trueStartTime: '2027-01-17T08:58:00Z' }))).toBeUndefined()
    expect(offer(answer(), at('17T09:55'))).toBeUndefined()
    expect(offer(answer(), at('17T10:30'))).toBeUndefined()
  })
  it('gives nothing when the price is off or out of date', () => {
    expect(offer(answer({}, { bookmakerIsActive: false }))).toBeUndefined()
    expect(offer(answer({}, { suspended: true }))).toBeUndefined()
    expect(offer(answer({}, {}, { marketActive: false }))).toBeUndefined()
    expect(offer(answer({}, {}, {}, { active: false }))).toBeUndefined()
    expect(offer(answer({}, {}, {}, { price: null }))).toBeUndefined()
  })
})

it('reads lists entry by entry', () => {
  expect(parseComing([coming('a', 'A', 'B', 1), { fixtureId: 'tbd' }])).toHaveLength(1)
  expect(() => parseComing({ error: 'x' })).toThrow('expected a list')
  expect(parseOdds([{ nope: 1 }])).toEqual([])
})
