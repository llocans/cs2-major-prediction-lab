import type { MatchModel } from './match-model.ts'
import { createRng } from './rng.ts'

/** Mixed into the seed of each batch's draw, so it is a stream of its own. */
const DRAW_SEED_SALT = 0x5bd1e995

/**
 * The model each Monte Carlo run plays with. With strength draws on, runs come in batches of
 * `model.strengthDrawEvery`, and each batch plays with its own drawn strengths
 * (`MatchModel.drawStrengths`). The draw depends only on the seed and the batch number, never on a
 * simulation's own random stream, so the current stage and the later stages of one run (simulated
 * from two streams, `simulate-event.ts`) play with the same strengths. Off: always `model`.
 */
export function modelsByRun(model: MatchModel, seed: number): (run: number) => MatchModel {
  const every = model.strengthDrawEvery
  if (every <= 0) return () => model
  let batch = -1
  let drawn = model
  return (run) => {
    const wanted = Math.floor(run / every)
    if (wanted !== batch) {
      batch = wanted
      drawn = model.drawStrengths(
        createRng((seed ^ DRAW_SEED_SALT ^ Math.imul(wanted, 0x9e3779b1)) >>> 0),
      )
    }
    return drawn
  }
}
