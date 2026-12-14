/**
 * Design options for the user's fourth review round (docs/visual-upgrade-plan.md, "Review round
 * 4"), switched in the dev server by `?copy=a&stat=b…` before the `#`, or with the switcher in the
 * corner. A normal build has no switcher and always shows the defaults. Temporary: the losing
 * options are removed once the user picks.
 */
import { useSyncExternalStore } from 'react'

export const OPTIONS = {
  copy: {
    a: "Two lines as the headline: the model's odds against the bookmakers, value picks",
    b: '"Find the gap." over the same two lines, smaller',
    c: '"Model vs market." over the same two lines, smaller',
  },
  stat: {
    a: 'Value picks: units won at fair odds, with picks won and lost',
    b: 'Against the bookmakers: our average error and theirs (lower is better)',
    c: 'Confident calls: favourites we gave 70% or more, how many won',
  },
  record: {
    a: 'Every match as a square, one row per event, with the count',
    b: 'One big number with its context: favourites won, against guessing and the market',
    c: 'A scoreboard of three: favourites, the bookmakers, value picks',
  },
  mark: {
    a: "The event's colour line (as now)",
    b: 'A trophy mark we draw ourselves, neutral',
    c: "The event's art as a small thumbnail, as on Upcoming",
  },
  champ: {
    a: 'Gold: a gold top edge and label, a faint gold wash',
    b: "Event art: the champion over the event's banner art, gold edge",
    c: "Big logo: the winner's logo, faint and oversized behind, gold edge",
  },
} as const

export type Axis = keyof typeof OPTIONS
export type Choice<A extends Axis> = keyof (typeof OPTIONS)[A] & string

/** What a normal build shows (the recommendation). */
export const DEFAULTS: { [A in Axis]: Choice<A> } = {
  copy: 'a',
  stat: 'a',
  record: 'a',
  mark: 'c',
  champ: 'a',
}

/** Whether this build lets the viewer switch (the dev server only; a normal build strips it). */
export const SWITCHABLE = import.meta.env.DEV

const read = <A extends Axis>(axis: A): Choice<A> => {
  if (!SWITCHABLE) return DEFAULTS[axis]
  const value = new URLSearchParams(window.location.search).get(axis)
  return value && value in OPTIONS[axis] ? (value as Choice<A>) : DEFAULTS[axis]
}

const EVENT = 'variants-change'

/** Sets one option in the address (before the `#`, so page links keep it). */
export function setVariant(axis: Axis, choice: string) {
  const url = new URL(window.location.href)
  url.searchParams.set(axis, choice)
  window.history.replaceState(window.history.state, '', url)
  window.dispatchEvent(new Event(EVENT))
}

export function useVariant<A extends Axis>(axis: A): Choice<A> {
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
