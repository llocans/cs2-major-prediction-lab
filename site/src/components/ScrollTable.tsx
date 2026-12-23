import { type ReactNode, useEffect, useRef, useState } from 'react'

/**
 * A wide table in a box that scrolls sideways (design.md, "Phone"): the first column stays put
 * (`STICKY` on its cells, with a background on each row) and a fade marks that there is more.
 */
export function ScrollTable({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState({ wide: false, more: false })

  useEffect(() => {
    const box = ref.current
    if (!box) return
    const update = () => {
      const wide = box.scrollWidth > box.clientWidth + 1
      const more = box.scrollLeft + box.clientWidth < box.scrollWidth - 1
      setState((s) => (s.wide === wide && s.more === more ? s : { wide, more }))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(box)
    if (box.firstElementChild) observer.observe(box.firstElementChild)
    box.addEventListener('scroll', update, { passive: true })
    return () => {
      observer.disconnect()
      box.removeEventListener('scroll', update)
    }
  }, [])

  return (
    <div>
      <div className="relative">
        <div ref={ref} className="overflow-x-auto" data-scrolls>
          {children}
        </div>
        {state.more && (
          <span className="scroll-fade-ground absolute inset-y-0 right-0 w-7" aria-hidden="true" />
        )}
      </div>
      {state.wide && (
        <p className="mt-2 text-xs text-ink-3">Swipe the table sideways for every column.</p>
      )}
    </div>
  )
}

/** The first column of a `ScrollTable`; the row sets the background it inherits. */
export const STICKY = 'sticky left-0 z-[1] [background:inherit]'
