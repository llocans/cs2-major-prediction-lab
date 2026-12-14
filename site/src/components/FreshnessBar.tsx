import { useEffect, useId, useState } from 'react'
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
  problem: { mark: 'bg-ink', word: 'text-ink' },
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
  if (status.state === 'live' && !done && sync) {
    return (
      <LiveLine
        parts={[lead, `updated ${clock(sync.checkedAt)}`]}
        detail={`${detail}.`}
        label={status.label}
      />
    )
  }

  return (
    <div
      className={
        // A quiet line while all is well; a box only when something needs attention.
        status.state === 'problem'
          ? 'num w-fit max-w-full rounded-sm border border-ink px-3 py-2'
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
        <span className="max-w-prose text-ink-2">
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

const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

/**
 * "LIVE · Round 4 next · updated 14:02": the line while all is well. When the last check was made
 * and when the next is due show on hover, or on a tap or key press.
 */
function LiveLine(props: { label: string; parts: Array<string | undefined>; detail: string }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="num group relative" role="status">
      <button
        type="button"
        className="flex min-h-11 items-center gap-2 text-left text-sm text-ink-2"
        aria-expanded={open}
        aria-describedby={id}
        onClick={() => setOpen((value) => !value)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
      >
        <span className="inline-block h-2 w-2 shrink-0 rounded-sm bg-live" aria-hidden="true" />
        <span className="font-display text-base font-bold uppercase tracking-wider text-live">
          {props.label}
        </span>
        <span>
          {props.parts
            .filter(Boolean)
            .map((part) => `· ${part}`)
            .join(' ')}
        </span>
      </button>
      <p
        id={id}
        className={`absolute top-full left-0 z-40 w-max max-w-[min(20rem,85vw)] rounded-md border border-rule-2 bg-paper-3 px-3 py-2 text-xs text-ink-2 md:right-0 md:left-auto ${open ? 'block' : 'hidden group-hover:block'}`}
      >
        {props.detail}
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
