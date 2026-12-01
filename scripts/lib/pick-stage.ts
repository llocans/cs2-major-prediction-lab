/**
 * Which stage the poller reads today (Swiss → Swiss → playoffs). The stage state comes in as
 * functions, so the choice is tested over the event's real calendar without files or network
 * (`pick-stage.test.ts`); the poller passes the real ones (`scripts/poll-liquipedia.ts`).
 */
import type { EventConfig, PlayoffStage, SwissStage } from '../../data/schemas/index.ts'

export interface StageState {
  /** Every match of the Swiss stage is in results.json. */
  isSwissFinished(stageId: string): boolean
  /** Seeds the next stage from a finished Swiss stage; does nothing once it has. */
  advance(stageId: string): void
  /** All of the Swiss stage's teams are known (entry seeds plus advanced ones). */
  isSwissSeeded(stageId: string): boolean
  /** The playoffs are seeded and the final is not decided yet. */
  isPlayoffOpen(stage: PlayoffStage): boolean
}

const shift = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10)

/** A stage is polled from the day before its start to the day after its end. */
export function inPollWindow(stage: { start: string; end: string }, today: string): boolean {
  return today >= shift(stage.start, -1) && today <= shift(stage.end, 1)
}

/**
 * The stage to poll today: the first unfinished, fully seeded Swiss stage in its window (a finished
 * one advances its teams on the way), else the playoffs in their window while still open. A forced
 * stage id replaces the window: only that stage is considered.
 */
export function pickStage(
  stages: EventConfig['stages'],
  today: string,
  forced: string | undefined,
  state: StageState,
): SwissStage | PlayoffStage | undefined {
  const candidates = stages.filter((s): s is SwissStage =>
    forced ? s.id === forced && s.type === 'swiss' : s.type === 'swiss' && inPollWindow(s, today),
  )
  for (const candidate of candidates) {
    if (state.isSwissFinished(candidate.id)) {
      state.advance(candidate.id)
      continue
    }
    if (!state.isSwissSeeded(candidate.id)) continue
    return candidate
  }
  return stages.find(
    (s): s is PlayoffStage =>
      s.type === 'single-elimination' &&
      (forced ? s.id === forced : inPollWindow(s, today)) &&
      state.isPlayoffOpen(s),
  )
}
