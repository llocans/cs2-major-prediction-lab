import { pct } from '../lib/format.ts'
import type { Pick } from '../lib/verdict.ts'

/**
 * The model's pre-match pick on a finished match: muted green ✓ if it won, muted red and crossed out
 * if not, close calls included. Shared by the Swiss and playoff brackets.
 */
export function PickMark({ pick }: { pick: Pick }) {
  const label = `Model's pick before the match: ${pct(pick.p)}, ${pick.verdict === 'hit' ? 'won' : 'lost'}`
  return (
    <span
      className={[
        'num shrink-0 text-xs font-semibold',
        pick.verdict === 'hit' ? 'text-win-muted' : 'text-loss-muted',
      ].join(' ')}
      title={label}
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">
        <span className={pick.verdict === 'miss' ? 'line-through' : ''}>{pct(pick.p)}</span>
        {pick.verdict === 'hit' && ' ✓'}
        {pick.verdict === 'miss' && ' ✗'}
      </span>
    </span>
  )
}
