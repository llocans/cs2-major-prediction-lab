/**
 * With an event id: exit code 0 if the event is in its keep-alive window today (see
 * scripts/lib/event-window.ts), 1 if not. Used by .github/poll-loop.sh to decide whether an idle
 * poll ends the chain.
 * Without one: prints the id of the event the poller follows today (the event configs' dates,
 * `activeEvent`, counting LATE_DAYS after a stage's end so a stage polled late keeps its event) and
 * exits 0, or exits 1 when no event's window is open. Used by poll-loop.sh to
 * pick its event, so no event id is written in the workflow.
 * Usage: node scripts/event-window.ts [<event-id>]
 */
import { globSync } from 'node:fs'
import { EventConfig } from '../data/schemas/index.ts'
import { activeEvent, isEventWindowOpen } from './lib/event-window.ts'
import { readJson, repoPath } from './lib/files.ts'
import { LATE_DAYS } from './lib/pick-stage.ts'

const [eventId] = process.argv.slice(2)
const today = new Date().toISOString().slice(0, 10)

if (!eventId) {
  const configs = globSync('data/events/*/config.json', { cwd: repoPath() }).map((file) =>
    readJson(repoPath(file), EventConfig),
  )
  const active = activeEvent(configs, today, LATE_DAYS)
  if (!active) {
    console.error(`no event window open on ${today}`)
    process.exit(1)
  }
  console.log(active)
  process.exit(0)
}

const config = readJson(repoPath('data/events', eventId, 'config.json'), EventConfig)
const open = isEventWindowOpen(config.stages, today)
console.log(`${eventId}: event window ${open ? 'open' : 'closed'} on ${today}`)
process.exit(open ? 0 : 1)
