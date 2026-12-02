/**
 * One-off: OddsPapi closing-line benchmarks for every logged result that has none, not only the
 * last two days' (the poller's window). For an event whose `marketOdds` was set or fixed mid-event.
 * 1 request of the free plan's allowance plus one historical-odds call per match (free of quota,
 * about 6 s apart). Writes data/events/<event>/benchmarks.json and a changelog line.
 * Usage: node --env-file-if-exists=.env scripts/backfill-market-odds.ts <event>
 */
import { appendChangelog } from './lib/log-results.ts'
import { collectClosingOdds } from './lib/oddspapi.ts'

const eventId = process.argv[2]
if (!eventId) {
  console.error('Usage: node --env-file-if-exists=.env scripts/backfill-market-odds.ts <event>')
  process.exit(1)
}
const now = new Date()
const outcome = await collectClosingOdds(eventId, now.toISOString().slice(0, 10), { all: true })
for (const note of outcome.notes) console.log(note)
console.log(`Added ${outcome.added} benchmark(s).`)
if (outcome.added > 0) {
  const stamp = now.toISOString().slice(0, 16).replace('T', ' ')
  appendChangelog(
    `- ${stamp} UTC · backfill-market-odds · market odds for ${outcome.added} matches (OddsPapi closing line)`,
  )
}
