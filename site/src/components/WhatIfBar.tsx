import { PHONE, useMediaQuery } from '../lib/useMediaQuery.ts'

/** The filled bar and the empty slot are the same height, so nothing moves on the first what-if. */
const HEIGHT = 'min-h-[70px] max-md:min-h-[62px]'

/**
 * The what-if slot above a bracket (design.md, "Real vs predicted"). While no win is forced it is
 * one quiet line saying how to; then it is the accent bar that names every forced win and has the
 * one "Reset". Nothing is saved; the picks live in the page's address only.
 */
export function WhatIfBar(props: {
  picks: ReadonlyArray<{ winner: string; loser: string }>
  /** A match is still to play, so a what-if can be tried. */
  available: boolean
  onReset: () => void
}) {
  const { picks, available, onReset } = props
  const phone = useMediaQuery(PHONE)
  if (picks.length === 0) {
    if (!available) return null
    return (
      <p
        className={`flex items-center rounded-md border border-dashed border-rule-2 px-4 text-sm text-ink-3 max-md:px-3 ${HEIGHT}`}
      >
        {phone ? 'Tap' : 'Click'} a team's % in a match still to play to try a what-if.
      </p>
    )
  }
  const names = picks.map((pick, i) => (
    <span key={`${pick.winner}-${pick.loser}`}>
      {i > 0 && (i === picks.length - 1 ? ' and ' : ', ')}
      <b className="text-ink">{pick.winner}</b> {phone ? 'over' : 'to beat'} {pick.loser}
    </span>
  ))
  return (
    <section
      role="status"
      // Sticks to the top, so it and "Reset" stay in view from anywhere in the bracket.
      className={`sticky top-2 z-30 flex items-center gap-x-5 rounded-md border border-accent bg-panel px-4 py-2 max-md:gap-x-3 max-md:px-3 ${HEIGHT}`}
    >
      <span
        className="shrink-0 font-display text-base font-bold uppercase tracking-wider text-accent"
        data-keep-accent
      >
        What-if
      </span>
      <p className="line-clamp-2 min-w-0 flex-1 text-sm text-ink-2">
        {phone ? names : <>You picked {names} (W*)</>}
        {!phone &&
          `. The bracket and the odds below include ${picks.length === 1 ? 'it' : 'them'}; nothing is saved.`}
      </p>
      <button
        type="button"
        className="min-h-11 shrink-0 rounded-md border border-accent px-4 text-sm font-semibold text-ink hover:bg-accent-soft max-md:px-3"
        aria-label={`Reset ${picks.length} what-if${picks.length === 1 ? '' : 's'}`}
        onClick={onReset}
      >
        {phone ? 'Reset' : `Reset ${picks.length} what-if${picks.length === 1 ? '' : 's'}`}
      </button>
    </section>
  )
}
