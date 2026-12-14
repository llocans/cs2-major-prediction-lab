import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'

/** Pixels a press has to move before it counts as a drag rather than a click. */
const SLOP = 5

/** Pixels that must be out of view on a side before its arrow shows. */
const HIDDEN = 16

/**
 * A row that scrolls sideways without a visible scrollbar (home's season row): drag it with the
 * mouse or a finger, or use the arrow buttons that sit over its edges while there is more to see.
 * Phones have no arrows: they would cover the tile peeking in, and a finger swipes the row.
 * Keyboard: the links inside scroll into view as they get focus, and the edge buttons are buttons.
 */
export function DragRow(props: { children: ReactNode; className?: string }) {
  const row = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ left: false, right: false })
  const drag = useRef<{ x: number; scroll: number; moved: boolean } | null>(null)

  const measure = useCallback(() => {
    const el = row.current
    if (!el) return
    // A few pixels of edge padding out of view is not "more to see": no arrow for that.
    setEdges({
      left: el.scrollLeft > HIDDEN,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - HIDDEN,
    })
  }, [])

  useEffect(() => {
    const el = row.current
    if (!el) return
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    for (const child of Array.from(el.children)) observer.observe(child)
    // Touch scrolls natively; the mouse drags by hand (pointer events), and a drag never ends in
    // a click on the tile under it.
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      drag.current = { x: e.clientX, scroll: el.scrollLeft, moved: false }
    }
    const move = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      const dx = e.clientX - d.x
      if (!d.moved && Math.abs(dx) < SLOP) return
      if (!d.moved) {
        d.moved = true
        el.setPointerCapture(e.pointerId)
      }
      el.scrollLeft = d.scroll - dx
    }
    // Cleared after the click that follows the release has been stopped.
    const up = () => setTimeout(() => (drag.current = null), 0)
    const cancel = () => {
      drag.current = null
    }
    const click = (e: MouseEvent) => {
      if (!drag.current?.moved) return
      e.preventDefault()
      e.stopPropagation()
    }
    const noDrag = (e: DragEvent) => e.preventDefault()
    const listeners = [
      ['scroll', measure],
      ['pointerdown', down],
      ['pointermove', move],
      ['pointerup', up],
      ['pointercancel', cancel],
      ['dragstart', noDrag],
    ] as const
    for (const [type, fn] of listeners) el.addEventListener(type, fn as EventListener)
    el.addEventListener('click', click, true)
    return () => {
      observer.disconnect()
      for (const [type, fn] of listeners) el.removeEventListener(type, fn as EventListener)
      el.removeEventListener('click', click, true)
    }
  }, [measure])

  const step = (direction: -1 | 1) => {
    const el = row.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <div className={`relative ${props.className ?? ''}`}>
      <div
        ref={row}
        data-scrolls
        className="no-scrollbar -mx-4 cursor-grab overflow-x-auto px-4 select-none active:cursor-grabbing sm:-mx-8 sm:px-8"
      >
        {props.children}
      </div>
      <EdgeButton side="left" show={edges.left} onClick={() => step(-1)} />
      <EdgeButton side="right" show={edges.right} onClick={() => step(1)} />
    </div>
  )
}

function EdgeButton(props: { side: 'left' | 'right'; show: boolean; onClick: () => void }) {
  const left = props.side === 'left'
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-label={left ? 'Scroll back' : 'Scroll on'}
      // Out of the tab order and hidden while there is nothing more that way.
      tabIndex={props.show ? 0 : -1}
      aria-hidden={!props.show}
      className={`absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center max-sm:hidden justify-center rounded-md border border-banner-rule bg-banner/85 text-banner-ink backdrop-blur-sm transition-opacity hover:bg-banner ${left ? '-left-1 sm:-left-3' : '-right-1 sm:-right-3'} ${props.show ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
      </svg>
    </button>
  )
}
