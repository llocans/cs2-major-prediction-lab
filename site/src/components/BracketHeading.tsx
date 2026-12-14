import type { ReactNode } from 'react'
import { SimStatus } from './SimStatus.tsx'

/**
 * The "Bracket" heading with its key on the right and the simulation status at the key's end. The
 * status keeps its space while idle, so "Simulating changes…" never pushes the page down.
 */
export function BracketHeading(props: { running: boolean; children: ReactNode }) {
  const { running, children } = props
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <h2 className="brand-tick font-display text-2xl font-bold uppercase tracking-[0.02em] lg:text-[26px]">
        Bracket
      </h2>
      <p className="flex min-w-0 flex-1 basis-80 flex-wrap items-baseline justify-end gap-x-3 gap-y-1 text-[13px] leading-6 text-ink-3 max-md:justify-start">
        {children}
        <SimStatus running={running} reserve className="" />
      </p>
    </div>
  )
}

/** "62%" in the accent, then what it is. */
export function ChanceKey({ label }: { label: string }) {
  return (
    <span>
      <span className="font-semibold text-accent" data-keep-accent>
        62%
      </span>{' '}
      {label}
    </span>
  )
}
