import { describe, expect, it } from 'vitest'
import { type EventView, eventHref, parseHash } from './router.ts'

const CURRENT = 'pgl-major-singapore-2026'
const route = (hash: string) => parseHash(hash, CURRENT).route

describe('site-wide routes', () => {
  it.each([
    ['', { page: 'home' }],
    ['#/', { page: 'home' }],
    ['#/events', { page: 'events' }],
    ['#/teams', { page: 'teams' }],
    ['#/teams/furia', { page: 'teams', teamId: 'furia' }],
    ['#/track-record', { page: 'track-record' }],
    ['#/methodology', { page: 'methodology' }],
  ])('%s', (hash, expected) => {
    expect(route(hash)).toEqual(expected)
  })
})

describe('event routes', () => {
  const views: Array<[string, EventView]> = [
    ['/', { tab: 'overview' }],
    ['/stage/stage-3', { tab: 'stage', stageId: 'stage-3' }],
    ['/playoffs', { tab: 'playoffs' }],
    ['/pickem', { tab: 'pickem' }],
    ['/pickem/stage-2', { tab: 'pickem', stageId: 'stage-2' }],
    ['/market', { tab: 'market' }],
    ['/market/stage-1', { tab: 'market', stageId: 'stage-1' }],
    ['/accuracy', { tab: 'accuracy' }],
  ]
  it.each(views)('#/e/<id>%s', (path, view) => {
    const hash = `#/e/blast-malta-2027${path}`
    expect(route(hash)).toEqual({ page: 'event', eventId: 'blast-malta-2027', view })
    // eventHref writes the same address back.
    expect(route(eventHref('blast-malta-2027', view))).toEqual(route(hash))
  })

  it('writes the overview with a trailing slash', () => {
    expect(eventHref('x', { tab: 'overview' })).toBe('#/e/x/')
  })

  it('keeps the query', () => {
    const location = parseHash('#/e/x/stage/stage-1?team=furia&w=1', CURRENT)
    expect(location.query.get('team')).toBe('furia')
  })
})

describe('old routes redirect', () => {
  it.each([
    ['#/stage/stage-3', `#/e/${CURRENT}/stage/stage-3`],
    ['#/stage/stage-3?team=furia', `#/e/${CURRENT}/stage/stage-3?team=furia`],
    ['#/playoffs', `#/e/${CURRENT}/playoffs`],
    ['#/pickem', `#/e/${CURRENT}/pickem`],
    ['#/pickem/stage-1', `#/e/${CURRENT}/pickem/stage-1`],
    ['#/market/stage-2', `#/e/${CURRENT}/market/stage-2`],
    ['#/team/furia', '#/teams/furia'],
  ])('%s → %s', (hash, to) => {
    expect(route(hash)).toEqual({ page: 'redirect', to })
  })
})

describe('not found', () => {
  it.each([
    '#/match/furia/navi',
    '#/odds',
    '#/nope',
    '#/e',
    '#/e/x/stage',
    '#/e/x/playoffs/extra',
    '#/e/x/unknown',
    '#/stage',
    '#/teams/a/b',
    '#/events/x',
  ])('%s', (hash) => {
    expect(route(hash)).toEqual({ page: 'not-found' })
  })
})
