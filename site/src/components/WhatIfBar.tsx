/**
 * The accent bar that says a what-if is on (design.md, "Real vs predicted"): it names every forced
 * win and has the one "Reset". Nothing is saved; the picks live in the page's address only.
 */
export function WhatIfBar(props: {
  picks: ReadonlyArray<{ winner: string; loser: string }>
  onReset: () => void
}) {
  const { picks, onReset } = props
  if (picks.length === 0) return null
  return (
    <section
      role="status"
      // Sticks to the top, so it and "Reset" stay in view from anywhere in the bracket (on a phone
      // the bar appears above the screen otherwise).
      className="sticky top-2 z-30 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-md border border-accent bg-paper px-4 py-3 max-md:justify-between max-md:gap-y-1 max-md:px-3 max-md:py-2"
    >
      <span
        className="font-display text-base font-bold uppercase tracking-wider text-accent"
        data-keep-accent
      >
        What-if
      </span>
      <p className="min-w-0 flex-1 basis-72 text-sm text-ink-2 max-md:order-last max-md:line-clamp-2 max-md:basis-full">
        You picked{' '}
        {picks.map((pick, i) => (
          <span key={`${pick.winner}-${pick.loser}`}>
            {i > 0 && (i === picks.length - 1 ? ' and ' : ', ')}
            <b className="text-ink">{pick.winner}</b> to beat {pick.loser}
          </span>
        ))}{' '}
        (W*)
        <span className="max-md:hidden">
          . The bracket and the odds below include {picks.length === 1 ? 'it' : 'them'}; nothing is
          saved.
        </span>
      </p>
      <button
        type="button"
        className="min-h-11 rounded-md border border-accent px-4 text-sm font-semibold text-ink hover:bg-accent-soft"
        onClick={onReset}
      >
        Reset {picks.length} what-if{picks.length === 1 ? '' : 's'}
      </button>
    </section>
  )
}
