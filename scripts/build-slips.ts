/**
 * Builds one batch of bet slips for a round from its value picks and freezes it in
 * `data/events/<id>/slips.json` (`lib/round-slips.ts`, which `log-odds.ts` and the poller run after
 * every odds reading; each run is a batch of the picks not in a slip yet).
 * Usage:
 *   node scripts/build-slips.ts <event> <stage> <round>
 *   node scripts/build-slips.ts <event> <stage> --replay   (every round, margin-free, prints only)
 */
import { buildRoundSlips, replayStageSlips } from './lib/round-slips.ts'

const [eventId, stageId, roundArg] = process.argv.slice(2)
if (!eventId || !stageId || !roundArg) {
  console.error('Usage: node scripts/build-slips.ts <event> <stage> <round|--replay>')
  process.exit(1)
}
if (roundArg === '--replay') replayStageSlips(eventId, stageId)
else buildRoundSlips(eventId, stageId, Number(roundArg))
