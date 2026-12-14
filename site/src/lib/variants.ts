/**
 * Design options for the user's third review round (docs/visual-upgrade-plan.md, "Review round 3"):
 * the palette, the logo, the home page and its hero line, switched in the dev server (5173, 5175)
 * by `?palette=a&logo=a&home=a&copy=a` before the `#`, or with the switcher in the corner. A normal
 * build has no switcher and always shows the defaults. Temporary: the losing options are removed
 * once the user picks. Round 2's picks are built in: header B (tabs on the bar), event name B (two
 * lines).
 */
import { useSyncExternalStore } from 'react'

export const OPTIONS = {
  palette: {
    a: 'Cobalt: a blue brand colour, blue-black grounds; the brand on every page',
    b: 'Ultraviolet: a violet brand colour, plum-black grounds; the brand on every page',
    c: "Event-led: grey grounds, a blue logo; on an event's pages its own colour takes the brand's place",
    x: 'Off: greyscale, as built (to compare)',
  },
  logo: {
    a: 'Block: the mark, CS2 and PREDICTION LAB in one brand-coloured block',
    b: 'Lockup: a brand mark and brand CS2 over PREDICTION LAB, no block',
  },
  home: {
    a: 'Season + board: the season row, then Live, Upcoming and Finished as three columns',
    b: 'Season + desk: the season row, then Live (with its next matches), Upcoming and our record',
  },
  copy: {
    a: '"Called before the round."',
    b: '"No hindsight."',
    c: '"Every call on the record."',
  },
} as const

export type Axis = keyof typeof OPTIONS
export type Choice<A extends Axis> = keyof (typeof OPTIONS)[A] & string

/** What a normal build shows (the recommendation). */
export const DEFAULTS: { [A in Axis]: Choice<A> } = {
  palette: 'a',
  logo: 'a',
  home: 'b',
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
