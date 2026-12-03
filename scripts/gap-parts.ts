/**
 * Splits every saved match prediction of an event into its parts: the chance from the pre-event
 * rating, then plus this event's results, the maps and the news (`scripts/lib/gap-parts.ts`).
 * Adds entries for snapshots not split yet to `data/events/<id>/gap-parts.json`. The poller and
 * `log-odds.ts` run the same after saving a snapshot or logging odds; by hand for a backfill.
 * Usage: node scripts/gap-parts.ts <event> [--check]   (--check: print, write nothing)
 */
import { splitSnapshots } from './lib/gap-parts.ts'

const [eventId, ...flags] = process.argv.slice(2)
if (!eventId) {
  console.error('Usage: node scripts/gap-parts.ts <event> [--check]')
  process.exit(1)
}
const check = flags.includes('--check')
const { added, skipped } = splitSnapshots(eventId, { write: !check })
const pp = (x: number) => `${Math.round(x * 1000) / 10}%`
for (const e of added) {
  const c = e.chances
  console.log(
    `${e.stageId} r${e.round} ${e.teamA}-${e.teamB}: rating ${pp(c.rating)} → results ${pp(c.results)} → maps ${pp(c.maps)} → news ${pp(c.news)}`,
  )
}
for (const reason of skipped) console.warn(`${reason}, skipped`)
console.log(
  added.length === 0
    ? `${eventId}: nothing new to split`
    : `${added.length} new entries${check ? ' (--check: nothing written)' : ''}`,
)
