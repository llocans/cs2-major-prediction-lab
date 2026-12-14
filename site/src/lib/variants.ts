/**
 * Design options for the user's second review round (docs/visual-upgrade-plan.md): the home page,
 * the header and the event name, each in two or three directions, switched in the dev server (5174,
 * 5175) by `?home=b&header=c&name=a` before the `#`, or with the switcher in the corner. A normal
 * build has no switcher and always shows the defaults. Temporary: the losing options are removed
 * once the user picks.
 */
import { useSyncExternalStore } from 'react'

export const OPTIONS = {
  home: {
    a: 'Front page: the site in the hero, then Live, Upcoming and Finished stacked',
    b: 'Live desk: the hero shows what is on now (or what is next), then the season in date order',
    c: 'Board: a short hero, then Live, Upcoming and Finished as three columns',
  },
  header: {
    a: 'Lockup: stacked wordmark, a rule, the pages; a thin live strip above',
    b: 'Bug: the name in an ink block, the pages as tabs on the bar',
    c: 'Masthead: a name row and a navigation row',
  },
  name: {
    a: 'Place big: the series small above "SINGAPORE 2026"',
    b: 'Two lines: "PGL MAJOR" over "SINGAPORE 2026" in grey',
    c: 'One line: the full name (as built)',
  },
} as const

export type Axis = keyof typeof OPTIONS
export type Choice = 'a' | 'b' | 'c'

/** What a normal build shows (the recommendation). */
export const DEFAULTS: Record<Axis, Choice> = { home: 'a', header: 'c', name: 'a' }

/** Whether this build lets the viewer switch (the dev server only; a normal build strips it). */
export const SWITCHABLE = import.meta.env.DEV

const read = (axis: Axis): Choice => {
  if (!SWITCHABLE) return DEFAULTS[axis]
  const value = new URLSearchParams(window.location.search).get(axis)
  return value && value in OPTIONS[axis] ? (value as Choice) : DEFAULTS[axis]
}

const EVENT = 'variants-change'

/** Sets one option in the address (before the `#`, so page links keep it). */
export function setVariant(axis: Axis, choice: Choice) {
  const url = new URL(window.location.href)
  url.searchParams.set(axis, choice)
  window.history.replaceState(window.history.state, '', url)
  window.dispatchEvent(new Event(EVENT))
}

export function useVariant(axis: Axis): Choice {
  return useSyncExternalStore(
    (changed) => {
      window.addEventListener(EVENT, changed)
      window.addEventListener('popstate', changed)
      return () => {
        window.removeEventListener(EVENT, changed)
        window.removeEventListener('popstate', changed)
      }
    },
    () => read(axis),
  )
}
