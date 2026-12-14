import { useState } from 'react'
import { type Choice, OPTIONS, setVariant, useVariant } from '../lib/variants.ts'

/**
 * Preview only (dev server): switches the closing section of the home page (`lib/variants.ts`). A
 * normal build never includes it.
 */
export function VariantSwitcher() {
  // Folded on a phone, where it would cover the page.
  const [open, setOpen] = useState(() => window.innerWidth >= 1024)
  const current = useVariant()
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
        End of home (preview)
        <span aria-hidden="true">{open ? '–' : '+'}</span>
      </button>
      {open && (
        <div className="border-t border-rule py-2">
          <div className="flex gap-1">
            {(Object.keys(OPTIONS) as Choice[]).map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={current === choice}
                onClick={() => {
                  setVariant(choice)
                  document.getElementById('home-end')?.scrollIntoView({ block: 'center' })
                }}
                className={`h-8 w-8 rounded-sm border font-display text-sm font-bold uppercase ${current === choice ? 'border-ink bg-ink text-paper' : 'border-rule-2 text-ink-2 hover:text-ink'}`}
              >
                {choice}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-3">{OPTIONS[current]}</p>
        </div>
      )}
    </aside>
  )
}
