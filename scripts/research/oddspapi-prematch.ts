/**
 * Tries the poller's pre-match reading on whatever CS2 matches are coming up, to see that OddsPapi
 * still answers as expected (before an event, or when the status says odds are missing). Prints
 * margin-free chances and the requests used (up to 5 of the month's 250); writes nothing.
 * Usage: node --env-file-if-exists=.env scripts/research/oddspapi-prematch.ts [tournament name pattern]
 */

import { marginFree } from '../../engine/market-picks.ts'
import { readPrices } from '../lib/collect-prematch.ts'
import { liveApi, requestsLeft } from '../lib/oddspapi.ts'
import { type ComingFixture, parseComing } from '../lib/prematch-odds.ts'

const pattern = new RegExp(process.argv[2] ?? '.', 'i')
const before = await requestsLeft()
const now = Date.now()
const listed = parseComing(
  await liveApi.get('fixtures', {
    sportId: '17',
    statusId: '0',
    from: new Date(now).toISOString(),
    to: new Date(now + 9 * 86_400_000).toISOString(),
  }),
).filter((f) => pattern.test(f.tournamentName ?? ''))
// Their names stand in for team ids, so any event works.
const names = [...new Set(listed.flatMap((f) => [f.participant1Name, f.participant2Name]))]
const wanted = listed.map((f: ComingFixture) => ({
  teamA: f.participant1Name,
  teamB: f.participant2Name,
  startsAt: f.startTime,
  fallback: true,
}))
const read = await readPrices(
  liveApi,
  wanted,
  names.map((name) => ({ id: name, names: [name] })),
)
for (const m of wanted) {
  const price = read.prices.find((p) => p.teamA === m.teamA && p.teamB === m.teamB)
  const chance = price
    ? `${(marginFree(price.oddsA, price.oddsB) * 100).toFixed(1)}%  ${price.source?.name}`
    : 'no price'
  console.log(`${m.startsAt}  ${m.teamA} v ${m.teamB}: ${chance}`)
}
for (const note of read.notes) console.log(note)
const left = await requestsLeft()
console.log(`${before - left} requests used, ${left} left this month`)
