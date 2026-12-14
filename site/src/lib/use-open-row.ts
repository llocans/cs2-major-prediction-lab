import { useLayoutEffect, useRef } from 'react'
import { setQuery } from './router.ts'

/**
 * Rows that open below themselves, one at a time, kept in the address (`?key=id`). Closing the row
 * open above would move the clicked one away, so the page is scrolled to keep it where it was.
 */
export function useOpenRow(query: URLSearchParams, key: string) {
  const open = query.get(key)
  const anchor = useRef<{ row: Element; top: number }>(undefined)
  useLayoutEffect(() => {
    const kept = anchor.current
    anchor.current = undefined
    if (kept) window.scrollBy(0, kept.row.getBoundingClientRect().top - kept.top)
  })
  const toggle = (id: string, row: Element) => {
    anchor.current = { row, top: row.getBoundingClientRect().top }
    const next = new URLSearchParams(query)
    if (open === id) next.delete(key)
    else next.set(key, id)
    setQuery(next)
  }
  return [open, toggle] as const
}
