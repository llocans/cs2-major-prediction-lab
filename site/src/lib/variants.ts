/**
 * Design options for the user's fifth review round (docs/visual-upgrade-plan.md, "Review round
 * 5"): what closes the home page. Switched in the dev server by `?end=a|b|c|x` before the `#`, or
 * with the switcher in the corner. A normal build has no switcher and no section. Temporary: the
 * losing options are removed once the user picks.
 */
import { useSyncExternalStore } from 'react'

export const OPTIONS = {
  a: 'Top teams: the five best rated now, with their moves',
  b: 'Value picks: the latest ones and the running record',
  c: 'How it works: three steps, then Methodology and Track record',
  x: 'Nothing (as before)',
} as const

export type Choice = keyof typeof OPTIONS

export const SWITCHABLE: boolean = import.meta.env.DEV

const listeners = new Set<() => void>()

function read(): Choice {
  if (!SWITCHABLE) return 'x'
  const value = new URLSearchParams(window.location.search).get('end')
  return value && value in OPTIONS ? (value as Choice) : 'a'
}

export function setVariant(choice: Choice) {
  const url = new URL(window.location.href)
  url.searchParams.set('end', choice)
  window.history.replaceState(null, '', url)
  for (const listener of listeners) listener()
}

export function useVariant(): Choice {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, read)
}
