/**
 * Sets up a drafted event for real once its start check passes (docs/event-blueprint.md, "Start
 * check"): real seeds, a check of its sources younger than 48 hours with nothing to fix, and a full
 * rehearsal on a throwaway copy. The site then shows its pages and chances, and the poller follows it
 * from 3 days before its first stage. When the check does not pass it says why and changes nothing:
 * the event stays "upcoming", try again the next day. Saves no prediction and commits nothing.
 * Usage: node scripts/start-event.ts <event-id> [--check]   (--check: only says whether it may start)
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { EventCheck, EventConfig, EventTeams } from '../data/schemas/index.ts'
import { eventSpan } from './lib/event-calendar.ts'
import { readJson, repoPath } from './lib/files.ts'
import { startBlockers } from './lib/start-check.ts'
import { startEvent } from './lib/start-event.ts'

const [eventId, flag] = process.argv.slice(2)
if (!eventId || eventId.startsWith('--') || (flag && flag !== '--check')) {
  console.error('Usage: node scripts/start-event.ts <event-id> [--check]')
  process.exit(1)
}
if (existsSync(repoPath('data/events', eventId, 'config.json'))) {
  console.log(`${eventId} is set up already, nothing to do`)
  process.exit(0)
}
const draft = repoPath('data/drafts', eventId)
if (!existsSync(`${draft}/config.json`)) throw new Error(`No draft of ${eventId} in data/drafts/`)
const { start } = eventSpan(readJson(`${draft}/config.json`, EventConfig).stages)
const last = existsSync(`${draft}/check.json`)
  ? readJson(`${draft}/check.json`, EventCheck)
  : undefined
const blockers = startBlockers(start, readJson(`${draft}/teams.json`, EventTeams), last, new Date())
if (blockers.length > 0) {
  console.error(`${eventId} stays upcoming, nothing changed:`)
  for (const blocker of blockers) console.error(`- ${blocker}`)
  process.exit(1)
}
// The rehearsal starts it on a copy the same way and plays it through, so a problem shows there.
const rehearsal = spawnSync(process.execPath, [repoPath('scripts/rehearse-event.ts'), eventId], {
  stdio: 'inherit',
})
if (rehearsal.status !== 0) {
  console.error(`${eventId} stays upcoming, nothing changed: the rehearsal failed`)
  process.exit(1)
}
if (flag === '--check') {
  console.log(`${eventId} may start`)
  process.exit(0)
}
startEvent(eventId)
console.log(`${eventId} is set up: data/events/${eventId}/, ratings built, all data valid`)
