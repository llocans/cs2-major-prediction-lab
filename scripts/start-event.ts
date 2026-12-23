/**
 * Sets up a drafted event for real, after the user's go (scripts/lib/start-event.ts): the site then
 * shows its pages and chances, and the poller follows it from 3 days before its first stage. Refuses
 * stand-in seeds (run seed-event.ts first). Tries everything on a throwaway copy first, so a problem
 * leaves this checkout as it was. Saves no prediction and commits nothing.
 * Usage: node scripts/start-event.ts <event-id>
 */
import { spawnSync } from 'node:child_process'
import { startEvent } from './lib/start-event.ts'
import { enterTempCopy } from './lib/temp-copy.ts'

const TRIAL = '--trial'
const eventId = process.argv[2]
if (!eventId || eventId.startsWith('--')) {
  console.error('Usage: node scripts/start-event.ts <event-id>')
  process.exit(1)
}
if (process.argv.includes(TRIAL)) {
  enterTempCopy(import.meta.filename, [eventId, TRIAL], 'cs2-start-event-')
  startEvent(eventId)
  process.exit(0)
}
const trial = spawnSync(process.execPath, [import.meta.filename, eventId, TRIAL], {
  stdio: ['ignore', 'ignore', 'inherit'],
})
if (trial.status !== 0) {
  console.error('Nothing changed here: the trial on a copy failed.')
  process.exit(1)
}
startEvent(eventId)
console.log(`${eventId} is set up: data/events/${eventId}/, ratings built, all data valid`)
