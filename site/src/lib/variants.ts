/**
 * Design options for the user's third review round, step 1c (docs/visual-upgrade-plan.md, "Review
 * round 3"): how the header shows the brand image, switched in the dev server (5176, 5177) by
 * `?head=a` before the `#`, or with the switcher in the corner. A normal build has no switcher and
 * always shows the default. Temporary: the losing options are removed once the user picks. Picks
 * already built in: header B, event name B, palette C, home A, the Teams top-three metals, brand A
 * (Arena), hero line C.
 */
import { useSyncExternalStore } from 'react'

export const OPTIONS = {
  head: {
    a: 'As in round 3b: a slice of the truss (steel lattice) under scan lines',
    b: 'Lights: the lit spotlights, softened into light; no scan lines in the bar',
    c: "One photo: the bar sits on the page's own top image (home, banners, events), no seam",
    d: 'Plain: a dark bar without a photo; the arena stays in the banners and the footer',
  },
} as const

export type Axis = keyof typeof OPTIONS
export type Choice<A extends Axis> = keyof (typeof OPTIONS)[A] & string

/** What a normal build shows (the recommendation). */
export const DEFAULTS: { [A in Axis]: Choice<A> } = {
  head: 'c',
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
