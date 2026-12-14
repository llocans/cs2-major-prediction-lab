/**
 * Design options for the user's third review round, step 1b (docs/visual-upgrade-plan.md, "Review
 * round 3"): the brand and the hero line, switched in the dev server (5176, 5177) by
 * `?brand=a&copy=a` before the `#`, or with the switcher in the corner. A normal build has no
 * switcher and always shows the defaults. Temporary: the losing options are removed once the user
 * picks. Picks already built in: header B, event name B, palette C (grey grounds, the event's colour
 * on its pages), home A, the Teams top-three metals.
 */
import { useSyncExternalStore } from 'react'

export const OPTIONS = {
  brand: {
    a: 'Arena: a stage-light photo and broadcast scan lines in the header, footer and banners; the % sight mark',
    b: 'Sight: an LED wall glow in the header, footer and banners; the mark lit like it; the name huge in the footer',
    c: 'On the record: a stamped seal (saved before the round, scored after) on printed paper grain',
  },
  copy: {
    a: '"Every Major, played 12,000 times before it\'s played once."',
    b: '"Odds before the round. Receipts after."',
    c: '"Find the gap."',
  },
} as const

export type Axis = keyof typeof OPTIONS
export type Choice<A extends Axis> = keyof (typeof OPTIONS)[A] & string

/** What a normal build shows (the recommendation). */
export const DEFAULTS: { [A in Axis]: Choice<A> } = {
  brand: 'a',
  copy: 'a',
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
