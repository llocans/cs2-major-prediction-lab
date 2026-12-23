import type { Square } from '../lib/overview.ts'

/** A match square's fill (design.md, "Brackets and squares"). */
export const SQUARE: Record<Square, string> = {
  won: 'bg-win-mark',
  close: 'square-close',
  upset: 'square-upset',
  open: 'border-[1.5px] border-ink-4',
}

const ITEMS: Array<[Square, string]> = [
  ['won', 'Favourite won'],
  ['close', 'Favourite lost a close one'],
  ['upset', 'Upset (winner had under 40%)'],
  ['open', 'To play'],
]

/** What the squares mean, under the rows of the Accuracy tab and the Track record page. */
export function SquareLegend() {
  return (
    <p className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-ink-3 sm:flex sm:flex-wrap">
      {ITEMS.map(([kind, text]) => (
        <span key={kind} className="inline-flex items-center gap-[7px]">
          <span className={`box-border size-3 shrink-0 rounded-sm ${SQUARE[kind]}`} />
          {text}
        </span>
      ))}
    </p>
  )
}
