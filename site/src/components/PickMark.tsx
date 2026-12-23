import type { ReactNode } from 'react'
import { pct } from '../lib/format.ts'
import type { Pick } from '../lib/verdict.ts'

/**
 * The chip a % stands on once the model's pick has won (green) or lost (red): in light a tinted
 * ground, in dark the same room without one, so nothing moves between the themes. Shared by both
 * brackets, the team panel and a team's page.
 */
export function PickChip(props: {
  won: boolean
  /** An upset: filled like its match square (lab). */
  upset?: boolean
  className?: string
  title?: string
  children: ReactNode
}) {
  const colour = props.won
    ? 'bg-pick-win-chip text-pick-win'
    : props.upset
      ? 'bg-loss text-page'
      : 'bg-pick-loss-chip text-pick-loss'
  return (
    <span
      className={`num inline-block whitespace-nowrap rounded-sm px-1 py-px ${colour} ${props.className ?? ''}`}
      title={props.title}
    >
      {props.children}
    </span>
  )
}

/**
 * The model's pre-match pick on a finished match: green ✓ if it won, red ✗ if not (no line through
 * it: that read as a cancelled match), close calls included. Shared by the Swiss and playoff brackets.
 */
export function PickMark({ pick, upset }: { pick: Pick; upset?: boolean }) {
  const won = pick.verdict === 'hit'
  const label = `Model's pick before the match: ${pct(pick.p)}, ${won ? 'won' : 'lost'}`
  return (
    <PickChip
      won={won}
      upset={upset}
      className="shrink-0 text-xs leading-4 font-semibold"
      title={label}
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">
        {pct(pick.p)}
        {/* A fixed slot, so the chips under each other are equally wide. */}
        <span className="inline-block w-3.5 text-right">{won ? '✓' : '✗'}</span>
      </span>
    </PickChip>
  )
}
