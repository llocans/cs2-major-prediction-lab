import { useState } from 'react'
import { type Axis, OPTIONS, setVariant, useVariant } from '../lib/variants.ts'

const LABEL: Record<Axis, string> = {
  copy: 'Hero text',
  stat: 'Hero stat',
  record: 'Our record',
  mark: 'Finished cards',
  champ: 'Champion',
}

function Row({ axis }: { axis: Axis }) {
  const current = useVariant(axis)
  const options: Record<string, string> = OPTIONS[axis]
  const choices = Object.keys(options)
  return (
    <div className="border-t border-rule py-2.5 first:border-t-0">
      <div className="flex items-center justify-between gap-3">
        <span className="font-display text-sm font-bold uppercase tracking-[0.08em]">
          {LABEL[axis]}
        </span>
        <span className="flex gap-1">
          {choices.map((choice) => (
            <button
              key={choice}
              type="button"
              aria-pressed={current === choice}
              onClick={() => setVariant(axis, choice)}
              className={`h-8 w-8 rounded-sm border font-display text-sm font-bold uppercase ${current === choice ? 'border-ink bg-ink text-paper' : 'border-rule-2 text-ink-2 hover:text-ink'}`}
            >
              {choice}
            </button>
          ))}
        </span>
      </div>
      <p className="mt-1.5 text-xs text-ink-3">{options[current]}</p>
    </div>
  )
}

/**
 * Preview only (dev server): switches the design options of the fourth review round
 * (`lib/variants.ts`). A normal build never includes it.
 */
export function VariantSwitcher() {
  // Folded on a phone, where it would cover the page.
  const [open, setOpen] = useState(() => window.innerWidth >= 1024)
  return (
    <aside
      aria-label="Design options"
      className="fixed right-3 bottom-3 z-[60] w-[300px] max-w-[calc(100vw-24px)] rounded-md border border-rule-2 bg-paper-2 px-3.5 py-2 text-ink"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-8 w-full items-center justify-between text-left font-display text-xs font-bold uppercase tracking-[0.14em] text-ink-3"
      >
        Design options (preview)
        <span aria-hidden="true">{open ? '–' : '+'}</span>
      </button>
      {open && (
        <div>
          {(Object.keys(OPTIONS) as Axis[]).map((axis) => (
            <Row key={axis} axis={axis} />
          ))}
        </div>
      )}
    </aside>
  )
}
