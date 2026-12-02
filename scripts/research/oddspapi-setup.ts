/**
 * One-off: finds what an event's `marketOdds` config needs from OddsPapi. Prints a summary of the
 * account's plan (free of quota; never the key or the email), CS2 tournaments that match the
 * pattern or have fixtures coming up (1 request), the tournaments of the next seven days' fixtures
 * (1 request; the list can miss a re-listed event), and the winner/moneyline markets with their
 * outcome ids (1 request). Writes nothing; the values go into data/events/<id>/config.json by hand,
 * with this run as the source.
 * Usage: node --env-file-if-exists=.env scripts/research/oddspapi-setup.ts [name-pattern]
 */
import { oddsPapiGet } from '../lib/oddspapi.ts'

const CS2_SPORT_ID = '17'
const pattern = new RegExp(process.argv[2] ?? 'pgl|singapore|major', 'i')
type Row = Record<string, unknown>
const rows = (json: unknown): Row[] =>
  Array.isArray(json) ? json.filter((r): r is Row => typeof r === 'object' && r !== null) : []

// Account: plan summary only. The response also holds the key and the email: never print those.
const account = (await oddsPapiGet('account', {})) as Row
const subscriptions = rows(account.subscriptions)
const active = subscriptions.find((s) => s.is_active === true) ?? subscriptions[0] ?? {}
const books = Object.keys((active.bookmakers as Row | undefined) ?? {}).sort()
const limits = Object.fromEntries(
  Object.entries(active).filter(([k]) => /request|limit|quota|price|valid/i.test(k)),
)
console.log('Plan:', JSON.stringify(limits))
console.log(`Bookmakers (${books.length}): ${books.join(', ')}`)

const tournaments = rows(await oddsPapiGet('tournaments', { sportId: CS2_SPORT_ID }))
const coming = (t: Row) =>
  Number(t.futureFixtures ?? 0) + Number(t.upcomingFixtures ?? 0) + Number(t.liveFixtures ?? 0)
console.log(`\nCS2 tournaments matching ${pattern} or with fixtures coming up:`)
for (const t of tournaments.filter(
  (t) => pattern.test(String(t.tournamentName)) || coming(t) > 0,
)) {
  console.log(
    `  ${t.tournamentId}  ${t.tournamentName} (${t.categoryName})  future ${t.futureFixtures}, next 24 h ${t.upcomingFixtures}, live ${t.liveFixtures}`,
  )
}

// The tournament list can miss an event that OddsPapi re-listed under a new id (PGL Singapore:
// 51216 was left empty, its fixtures sit under 400014, found on 2026-12-02). The fixtures of the
// next seven days carry the id actually in use (1 request).
const now = new Date()
const fixtures = rows(
  await oddsPapiGet('fixtures', {
    sportId: CS2_SPORT_ID,
    from: now.toISOString(),
    to: new Date(now.getTime() + 7 * 86_400_000).toISOString(),
  }),
)
const inUse = new Map<string, number>()
for (const f of fixtures) {
  const key = `${f.tournamentId}  ${f.tournamentName}`
  inUse.set(key, (inUse.get(key) ?? 0) + 1)
}
console.log('\nCS2 tournaments with fixtures in the next 7 days (prefer this id for the event):')
for (const [key, count] of [...inUse].sort()) console.log(`  ${key}  (${count} fixtures)`)

const markets = rows(await oddsPapiGet('markets', {}))
console.log('\nMarkets named winner/moneyline (pick the series winner, not a map market):')
for (const m of markets.filter(
  (m) => String(m.sportId) === CS2_SPORT_ID && /winner|moneyline/i.test(JSON.stringify(m)),
)) {
  console.log(`  ${JSON.stringify(m).slice(0, 400)}`)
}
