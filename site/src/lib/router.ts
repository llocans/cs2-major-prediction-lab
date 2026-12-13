import { useEffect, useState } from 'react'

/**
 * Hash routes, so the static build works on any host without server rewrites. The route list is in
 * docs/visual-upgrade-plan.md, "Routes": site-wide pages at the top, each event under `#/e/<id>/`.
 */

/** A page inside one event. Pick'Em and Market odds may name a stage. */
export type EventView =
  | { tab: 'overview' }
  | { tab: 'stage'; stageId: string }
  | { tab: 'playoffs' }
  | { tab: 'pickem'; stageId?: string }
  | { tab: 'market'; stageId?: string }
  | { tab: 'accuracy' }

export type Route =
  | { page: 'home' }
  | { page: 'events' }
  | { page: 'event'; eventId: string; view: EventView }
  | { page: 'teams'; teamId?: string }
  | { page: 'track-record' }
  | { page: 'methodology' }
  | { page: 'not-found' }
  /** An old link: replaced by `to` (a hash) without a new history entry. */
  | { page: 'redirect'; to: string }

export interface Location {
  route: Route
  query: URLSearchParams
}

/** The hash of a page inside an event, e.g. `#/e/pgl-major-singapore-2026/stage/stage-3`. */
export function eventHref(eventId: string, view: EventView): string {
  const base = `#/e/${eventId}`
  switch (view.tab) {
    case 'overview':
      return `${base}/`
    case 'stage':
      return `${base}/stage/${view.stageId}`
    case 'pickem':
    case 'market':
      return `${base}/${view.tab}${view.stageId ? `/${view.stageId}` : ''}`
    case 'playoffs':
    case 'accuracy':
      return `${base}/${view.tab}`
  }
}

/** The view a path inside an event names (`stage/x`, `playoffs`, …), or undefined if none. */
function parseView(parts: string[]): EventView | undefined {
  const [tab, id, extra] = parts
  if (extra !== undefined) return undefined
  if (tab === undefined) return { tab: 'overview' }
  if (tab === 'stage') return id ? { tab: 'stage', stageId: id } : undefined
  if (tab === 'pickem' || tab === 'market') return id ? { tab, stageId: id } : { tab }
  if ((tab === 'playoffs' || tab === 'accuracy') && id === undefined) return { tab }
  return undefined
}

/**
 * Reads a hash. `currentEventId` is the event today's old event links (`#/stage/x`, `#/playoffs`,
 * `#/pickem`, `#/market`) redirect to, so links shared before the multi-event site keep working.
 */
export function parseHash(hash: string, currentEventId: string): Location {
  const [path = '', search = ''] = hash.replace(/^#/, '').split('?')
  const parts = path.split('/').filter(Boolean)
  const query = new URLSearchParams(search)
  const keep = search ? `?${search}` : ''
  const [head, ...rest] = parts
  const route: Route = (() => {
    if (head === undefined) return { page: 'home' }
    if (head === 'events' && rest.length === 0) return { page: 'events' }
    if (head === 'e') {
      const [eventId, ...inside] = rest
      const view = eventId ? parseView(inside) : undefined
      return eventId && view ? { page: 'event', eventId, view } : { page: 'not-found' }
    }
    if (head === 'teams' && rest.length <= 1) {
      return rest[0] ? { page: 'teams', teamId: rest[0] } : { page: 'teams' }
    }
    if ((head === 'track-record' || head === 'methodology') && rest.length === 0) {
      return { page: head }
    }
    // Old routes, before the multi-event site.
    if (head === 'team' && rest.length === 1)
      return { page: 'redirect', to: `#/teams/${rest[0]}${keep}` }
    if (head === 'stage' || head === 'playoffs' || head === 'pickem' || head === 'market') {
      const view = parseView(parts)
      if (view) return { page: 'redirect', to: `${eventHref(currentEventId, view)}${keep}` }
    }
    return { page: 'not-found' }
  })()
  return { route, query }
}

/** Reads the address bar; an old link is replaced by its new address on the spot. */
function readLocation(currentEventId: string): Location {
  const location = parseHash(window.location.hash, currentEventId)
  if (location.route.page !== 'redirect') return location
  window.history.replaceState(null, '', location.route.to)
  return parseHash(location.route.to, currentEventId)
}

export function useLocation(currentEventId: string): Location {
  const [location, setLocation] = useState(() => readLocation(currentEventId))
  useEffect(() => {
    const onChange = () => setLocation(readLocation(currentEventId))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [currentEventId])
  return location
}

/** Replaces the query part of the current hash without adding a history entry per click. */
export function setQuery(query: URLSearchParams): void {
  const [path = ''] = window.location.hash.replace(/^#/, '').split('?')
  const search = query.toString()
  const next = `#${path}${search ? `?${search}` : ''}`
  window.history.replaceState(null, '', next)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}
