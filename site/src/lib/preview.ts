/**
 * Preview states for checking pages that today's data cannot show (docs/visual-upgrade-plan.md,
 * "Built in phase 6"). Never on in a normal build: set through Vite env variables, e.g.
 * `vite --mode states` (site/.env.states) or `VITE_PREVIEW_AS_OF=… npm run ui-audit`.
 *
 * - `VITE_PREVIEW_AS_OF=<event-id>/<stage-id>-r<round>`: the event as it stood when that snapshot
 *   was saved: later results and snapshots are left out, so a finished event shows live. Real
 *   data, only earlier; nothing is invented.
 * - `VITE_PREVIEW_FIXTURES=1`: also loads the fictional events in `site/fixtures/events/` (an
 *   announced event, a backtest not run yet, a finished event with two forfeited matches), clearly named as fixtures.
 *
 * Pure: the caller passes the files.
 */
import type { EventConfig, MatchResult, Snapshot } from '../../../data/schemas/index.ts'

export interface AsOf {
  eventId: string
  stageId: string
  beforeRound: number
}

/** "pgl-major-singapore-2026/playoffs-r1" → its parts; undefined when unset or malformed. */
export function parseAsOf(value: string | undefined): AsOf | undefined {
  const match = value?.trim().match(/^([a-z0-9-]+)\/([a-z0-9-]+)-r(\d+)$/)
  if (!match?.[1] || !match[2] || !match[3]) return undefined
  return { eventId: match[1], stageId: match[2], beforeRound: Number(match[3]) }
}

/** Whether (stageId, round) comes before the cut: an earlier stage, or the same one, earlier round. */
function before(
  config: EventConfig,
  asOf: AsOf,
  stageId: string,
  round: number,
  inclusive: boolean,
) {
  const order = config.stages.map((s) => s.id)
  const at = order.indexOf(asOf.stageId)
  const index = order.indexOf(stageId)
  if (index !== at) return index < at
  return inclusive ? round <= asOf.beforeRound : round < asOf.beforeRound
}

/** The results known when the snapshot was saved (a snapshot is saved before its round). */
export function resultsAsOf(
  config: EventConfig,
  matches: readonly MatchResult[],
  asOf: AsOf | undefined,
): MatchResult[] {
  if (!asOf || asOf.eventId !== config.id) return [...matches]
  return matches.filter((m) => before(config, asOf, m.stageId, m.round, false))
}

/** The snapshots saved up to and including the cut. */
export function snapshotsAsOf(
  config: EventConfig,
  snapshots: readonly Snapshot[],
  asOf: AsOf | undefined,
): Snapshot[] {
  if (!asOf || asOf.eventId !== config.id) return [...snapshots]
  return snapshots.filter((s) => before(config, asOf, s.stageId, s.beforeRound, true))
}

/**
 * "Today" at the cut: the day the cut round is played (a Swiss round's date when the config has
 * it), else its stage's first day. Undefined for other events (they use the real date).
 */
export function todayAsOf(config: EventConfig, asOf: AsOf | undefined): string | undefined {
  if (!asOf || asOf.eventId !== config.id) return undefined
  const stage = config.stages.find((s) => s.id === asOf.stageId)
  if (!stage) return undefined
  const roundDate =
    stage.type === 'swiss'
      ? stage.rounds.find((r) => r.round === asOf.beforeRound)?.date
      : undefined
  return roundDate ?? stage.start
}
