import type { SyncStatus } from '../../../data/schemas/sync.ts'

/** The cloud poller checks every 15 minutes while a stage runs (.github/workflows/poll.yml). */
export const POLL_MINUTES = 15
/**
 * Beyond this during a stage something is wrong: 15 minutes between checks, a minute or two when one
 * run hands over to the next, and this Mac syncing every 10 minutes.
 */
export const STALE_MINUTES = 45
/** This Mac copies the poller's work every 10 minutes (automation/launchd/pull.plist.template). */
export const PULL_MINUTES = 10

/**
 * Days after its end that the poller still checks a stage whose results are not all in
 * (`LATE_DAYS` in scripts/lib/pick-stage.ts; a test keeps the two equal).
 */
export const LATE_DAYS = 7

export type FreshnessState = 'live' | 'waiting' | 'problem' | 'final'

export interface Freshness {
  state: FreshnessState
  /** One word for the eye: Live, Waiting, Problem or Final. */
  label: string
  /** One short sentence with the detail. */
  detail: string
  /** A second line under the detail: what happens next (a failed check's retry). */
  followUp?: string
}

const DAY = 86_400_000

/** True while the poller is expected to run for this stage (its dates ±1 day, like the poller). */
export function inStageWindow(now: number, start: string, end: string): boolean {
  return now >= Date.parse(start) - DAY && now < Date.parse(end) + 2 * DAY
}

export function minutesAgo(now: number, iso: string): number {
  return Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))
}

export function formatAgo(minutes: number): string {
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `${hours} h ${minutes % 60} min ago`
  return `${Math.floor(hours / 24)} days ago`
}

/** When the next poller check is due, given minutes since the last one. */
function nextCheck(ago: number): string {
  const next = Math.max(0, POLL_MINUTES - ago)
  return next === 0 ? 'any moment' : `in about ${next} min`
}

const dayMonth = (ms: number) =>
  new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

/**
 * Plain-language status of the automatic result fetching for one stage. A finished stage is Final
 * whatever the poller does next: its results are in and its odds are locked.
 */
export function freshness(
  now: number,
  sync: SyncStatus | undefined,
  stage: { start: string; end: string },
  finished = false,
  /** When the last new result arrived; Live mentions it. */
  lastResultAt?: string,
): Freshness {
  if (finished) {
    return {
      state: 'final',
      label: 'Final',
      detail: 'Results are final and the odds are locked.',
    }
  }
  const live = inStageWindow(now, stage.start, stage.end)
  const before = now < Date.parse(stage.start) - DAY
  // Past its dates but not finished: the poller keeps checking for LATE_DAYS, then stops.
  const ended = `Stage ended ${dayMonth(Date.parse(stage.end))}`
  const late = !live && !before
  const lateStopped = late && now >= Date.parse(stage.end) + (LATE_DAYS + 1) * DAY

  if (sync?.outcome === 'error') {
    const failedAgo = minutesAgo(now, sync.checkedAt)
    // The poller retries on its usual beat; past STALE_MINUTES it may be down, so no promise.
    const retry = failedAgo <= STALE_MINUTES ? `Next check ${nextCheck(failedAgo)}. ` : ''
    return {
      state: 'problem',
      label: 'Problem',
      detail: `The last automatic check failed ${formatAgo(failedAgo)}: ${sync.message ?? 'unknown error'}.`,
      followUp: `${retry}Odds may be out of date.`,
    }
  }
  if (before) {
    return {
      state: 'waiting',
      label: 'Waiting',
      detail: `Automatic result checks start ${dayMonth(Date.parse(stage.start) - DAY)}.`,
    }
  }
  if (lateStopped) {
    return {
      state: 'problem',
      label: 'Problem',
      detail: `${ended}, results still missing. Automatic checks have stopped.`,
    }
  }
  if (!sync) {
    return {
      state: 'problem',
      label: 'Problem',
      detail: 'No automatic check has reached this computer yet. Odds may be out of date.',
    }
  }
  const ago = minutesAgo(now, sync.checkedAt)
  if (ago > STALE_MINUTES) {
    return {
      state: 'problem',
      label: 'Problem',
      detail: `No update for ${formatAgo(ago).replace(' ago', '')}.`,
      // The page is open, so this Mac is awake: its next copy is at most PULL_MINUTES away.
      followUp: `Next check within ${PULL_MINUTES} min. Odds may be out of date.`,
    }
  }
  const checked = `Checked ${formatAgo(ago)}, next ${nextCheck(ago)}`
  if (late) {
    return {
      state: 'waiting',
      label: 'Waiting',
      detail: `${ended}, results still coming in. ${checked}.`,
    }
  }
  return {
    state: 'live',
    label: 'Live',
    detail:
      checked +
      (lastResultAt ? ` · last new result ${formatAgo(minutesAgo(now, lastResultAt))}` : ''),
  }
}

/** The time rounded to the nearest quarter hour (17:02 → 17:00), for a calm label. */
export function nearestQuarterHour(iso: string): string {
  const quarter = 15 * 60_000
  return new Date(Math.round(Date.parse(iso) / quarter) * quarter).toISOString()
}
