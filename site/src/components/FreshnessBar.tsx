import { useEffect, useState } from 'react'
import type { SyncStatus } from '../../../data/schemas/sync.ts'
import { freshness, nearestQuarterHour } from '../lib/freshness.ts'

interface Props {
  sync: SyncStatus | undefined
  stage: { start: string; end: string }
  /**
   * When the stage's ratings last changed: they update with every logged result, so this is when
   * the last new result arrived (a rare full rebuild also moves it).
   */
  ratingsAsOf: string
  /** Set on a finished stage: when its odds were locked. */
  lockedAt?: string
  /** Every match is played (a finished stage without locked odds, e.g. the playoffs). */
  finished?: boolean
  /** Where the stage is, said first ("Round 4 next"). */
  lead?: string | undefined
}

const STYLE = {
  live: { mark: 'bg-live', word: 'text-live' },
  waiting: { mark: 'bg-ink-3', word: 'text-ink-2' },
  problem: { mark: 'bg-loss', word: 'text-loss' },
  final: { mark: '', word: 'text-ink' },
} as const

/**
 * Are these numbers current? One word you can read at a glance (Live, Waiting, Final, Problem) and
 * one line; only a Problem gets a (red) box.
 */
export function FreshnessBar({ sync, stage, ratingsAsOf, lockedAt, finished, lead }: Props) {
  const now = useNow(30_000)
  const done = finished === true || lockedAt !== undefined
  const status = freshness(now, sync, stage, done, ratingsAsOf)
  const style = STYLE[status.state]
  const when = (iso: string) =>
    new Date(iso).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  const detail = lockedAt
    ? `Results are final; odds locked ${when(nearestQuarterHour(lockedAt))}.`
    : done
      ? 'Results are final.'
      : status.detail
  const badge = status.state === 'final'

  return (
    <div
      className={
        // A quiet line while all is well; a box only when something needs attention.
        status.state === 'problem'
          ? 'num w-fit max-w-full rounded-sm border border-loss px-3 py-2'
          : 'num'
      }
      role={status.state === 'problem' ? 'alert' : 'status'}
    >
      <p className="flex items-baseline gap-2 text-sm">
        {!badge && (
          <span
            className={`mt-2 inline-block h-2 w-2 shrink-0 self-start rounded-sm ${style.mark}`}
            aria-hidden="true"
          />
        )}
        <span
          className={`font-display font-bold uppercase tracking-wider ${style.word} ${badge ? 'rounded-sm border border-rule-2 px-1.5 text-xs' : 'text-base'}`}
        >
          {status.label}
        </span>
        <span className="text-ink-2">
          {lead && !done && `${lead} · `}
          {detail}
          {!done && status.followUp && (
            <>
              <br />
              {status.followUp}
            </>
          )}
        </span>
      </p>
    </div>
  )
}

/** Current time, re-rendered every `intervalMs` so "x min ago" stays true. */
function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}
