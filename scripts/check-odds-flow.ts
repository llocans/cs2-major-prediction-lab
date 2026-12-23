/**
 * End-to-end check of the poller's pre-match odds step on made-up OddsPapi answers, in a throwaway
 * copy of the repo: one round of 8 matches from its draw to its first kickoff, with an event listed
 * twice, a match listed late, one Pinnacle never prices, a moved kickoff, a match that started early,
 * odds logged by hand, no requests left and an API that fails. No network, writes nothing here.
 * Usage: node scripts/check-odds-flow.ts   (exit code 1 if any check fails)
 */
import { existsSync, readFileSync, rmSync } from 'node:fs'
import {
  EventConfig,
  EventSlips,
  LocalMarketOdds,
  Snapshot,
  TeamRegistry,
} from '../data/schemas/index.ts'
import { collectPrematchOdds } from './lib/collect-prematch.ts'
import { readJson, repoPath, writeJson } from './lib/files.ts'
import { ensureRoundSnapshot } from './lib/log-results.ts'
import { pairKey } from './lib/market-odds.ts'
import type { Api } from './lib/oddspapi.ts'
import { logRoundOdds, readOddsFile } from './lib/round-odds.ts'
import { snapshotPath } from './lib/snapshot.ts'
import { enterTempCopy, resetEventProgress } from './lib/temp-copy.ts'
import { validateAllData } from './lib/validate-data.ts'

const EVENT = 'pgl-major-singapore-2026'
enterTempCopy(import.meta.filename, [], 'cs2-odds-flow-')

let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${what}`)
  if (!ok) failures++
}

// The event before its first match, without any odds, its first stage with the usual pick rule.
resetEventProgress(EVENT)
const dir = repoPath('data/events', EVENT)
for (const file of ['bookmaker-odds.json', 'slips.json', 'gap-parts.json', 'local']) {
  rmSync(`${dir}/${file}`, { recursive: true, force: true })
}
const { marketOdds: _, ...config } = readJson(`${dir}/config.json`, EventConfig)
const first = config.stages[0]
if (!first) throw new Error('no stage')
const stage = {
  ...first,
  marketRule: { minEdge: 0.05, skipLittleData: false, slips: { maxLegs: 4, safeMinChance: 0.5 } },
}
writeJson(`${dir}/config.json`, EventConfig, {
  ...config,
  stages: [stage, ...config.stages.slice(1)],
})
ensureRoundSnapshot(EVENT, stage.id, undefined, { force: true })
const path = snapshotPath(EVENT, stage.id, 1)
const snapshot = { ...readJson(path, Snapshot), createdAt: '2027-01-16T20:02:30.000Z' }
writeJson(path, Snapshot, snapshot)
const matches = snapshot.matches
check(matches.length === 8, 'round 1 has 8 predicted matches')

// Liquipedia: kickoffs from 10:00, an hour and a half apart.
const kickoffs = new Map(
  matches.map((m, i) => [
    pairKey(m.teamA, m.teamB),
    new Date(Date.UTC(2027, 0, 17, 10, i * 90)).toISOString().replace('.000Z', 'Z'),
  ]),
)
const keyOf = (i: number) => pairKey(matches[i]?.teamA ?? '', matches[i]?.teamB ?? '')

// OddsPapi: the event under an old id without prices and under the new one.
const [OLD, NEW] = [51_000, 400_500]
const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const nameOf = (id: string) => registry.teams.find((t) => t.id === id)?.name ?? id
let clock = new Date()
let used = 0
let asked: string[] = []
let failing = false
/** Match 4: the model is just over the pick rule's 5 points, but Pinnacle's margin eats it. */
const THIN = 4
/** Match 6 is listed late, match 7 has no Pinnacle price; prices move by `drift`. */
let listedLate = false
let drift = 0
const requests = () => {
  const list = asked
  asked = []
  return list
}
const fixtureOf = (i: number, tournamentId: number) => {
  const m = matches[i]
  if (!m) throw new Error(`no match ${i}`)
  // Every other fixture lists our second team first.
  const [p1, p2] = i % 2 === 0 ? [m.teamA, m.teamB] : [m.teamB, m.teamA]
  return {
    fixtureId: `od${tournamentId}-${i}`,
    tournamentId,
    tournamentName: 'Made-up event',
    participant1Name: nameOf(p1),
    participant2Name: nameOf(p2),
    startTime: kickoffs.get(keyOf(i)) ?? '',
    statusId: 0,
  }
}
/** Our first team's price is 12 points under the model in the first 4 matches: value picks. */
const chanceA = (i: number) => {
  const model = matches[i]?.pA ?? 0.5
  if (i === THIN) return model - 0.055
  return Math.min(0.9, Math.max(0.1, i < 4 ? model - 0.12 : model + 0.01)) + drift
}
const side = (chance: number, margin: number) => ({
  players: { '0': { active: true, price: Math.round(100_000 / (chance * margin)) / 100_000 } },
})
const api: Api = {
  now: () => clock,
  async get(endpoint, params) {
    if (endpoint === 'account') {
      return { subscriptions: [{ is_active: true, request_limit: 250, request_count: used }] }
    }
    asked.push(params.bookmaker ? `${endpoint} ${params.bookmaker}` : endpoint)
    used++
    if (failing) throw new Error('OddsPapi fixtures: HTTP 503 ?apiKey=secret123&x')
    const listed = matches.flatMap((_m, i) => (i === 6 && !listedLate ? [] : [i]))
    if (endpoint === 'fixtures') {
      return [
        ...listed.slice(0, 2).map((i) => fixtureOf(i, OLD)),
        ...listed.map((i) => fixtureOf(i, NEW)),
      ]
    }
    const book = params.bookmaker ?? ''
    check(
      params.tournamentIds?.split(',')[0] === String(NEW),
      `odds asked for ${params.tournamentIds}: the id with most of the round first`,
    )
    return listed
      .filter((i) => (book === 'pinnacle' ? i !== 7 : book === 'unibet'))
      .map((i) => {
        const p1 = i % 2 === 0 ? chanceA(i) : 1 - chanceA(i)
        const margin = i === THIN ? 1.1 : 1.05
        return {
          ...fixtureOf(i, NEW),
          trueStartTime: null,
          bookmakerOdds: {
            [book]: {
              bookmakerIsActive: true,
              suspended: false,
              markets: {
                '171': {
                  marketActive: true,
                  outcomes: { '171': side(p1, margin), '172': side(1 - p1, margin) },
                },
              },
            },
          },
        }
      })
  },
}
const poll = (time: string) => {
  clock = new Date(`2027-01-${time}:00Z`)
  return collectPrematchOdds(EVENT, stage, () => kickoffs, api)
}
const entries = () => readOddsFile(EVENT).entries
const entry = (i: number) => entries().find((e) => pairKey(e.teamA, e.teamB) === keyOf(i))
const batches = () =>
  existsSync(`${dir}/slips.json`) ? readJson(`${dir}/slips.json`, EventSlips).batches : []

// 1. The evening before: first reading.
let out = await poll('16T20:03')
check(requests().join() === 'fixtures,odds-by-tournaments pinnacle', 'first reading: 2 requests')
check(entries().length === 6, `first reading: ${entries().length} of 8 matches logged`)
check(
  out.notes.length === 1 && out.notes[0]?.startsWith('no odds yet: ') === true,
  `first reading: status says "${out.notes.join('; ')}"`,
)
check(
  [0, 1].every((i) => Math.abs((entry(i)?.pA ?? 0) - chanceA(i)) < 0.001),
  "margin removed, and our first team's chance whichever side OddsPapi lists first",
)
check(
  readJson(`${dir}/config.json`, EventConfig).marketOdds?.tournamentId === NEW,
  "the event's OddsPapi id is found and kept in config.json",
)
const legs = batches().flatMap((b) => b.slips.flatMap((s) => s.legs))
check(batches().length === 1 && legs.length === 4, `one batch of slips with ${legs.length} picks`)
check(batches()[0]?.odds === 'real', "the slips' value check used the bookmaker's own odds")
const local = readJson(`${dir}/local/market-odds.json`, LocalMarketOdds).entries
const committed = ['bookmaker-odds.json', 'slips.json', 'config.json', 'gap-parts.json']
  .map((file) => readFileSync(`${dir}/${file}`, 'utf8'))
  .join('')
check(
  local.length === 6 &&
    local.every(
      (l) => !committed.includes(String(l.oddsA)) && !committed.includes(String(l.oddsB)),
    ),
  'decimal prices are only in the git-ignored local file',
)

const isThinSlipped = () =>
  batches().some((b) =>
    b.slips.some((s) => s.legs.some((l) => pairKey(l.teamA, l.teamB) === keyOf(THIN))),
  )
check(
  batches()[0]?.left.some((l) => pairKey(l.teamA, l.teamB) === keyOf(THIN)) === true,
  "a pick without value at the bookmaker's real odds is left out",
)
/** Another cloud machine: the decimal odds are gone. */
const newMachine = () => rmSync(`${dir}/local`, { recursive: true })
newMachine()

// 2. The next check asks for nothing and still names the matches without odds.
out = await poll('16T20:17')
check(
  requests().length === 0 && out.changes.length === 0 && out.notes.length === 1,
  'next check: no request, nothing written, the missing odds still in the status',
)

// 3. Midnight: the late fixture is listed now; Pinnacle still has no price for match 7.
listedLate = true
out = await poll('17T00:02')
check(
  requests().length === 2 && entries().length === 7 && !entry(7),
  'fourth-hour retry: the late match is priced, no other bookmaker asked yet',
)

// 4. A moved kickoff is followed without a request.
kickoffs.set(keyOf(5), '2027-01-17T18:00:00Z')
out = await poll('17T01:02')
check(
  requests().length === 0 && entry(5)?.startsAt === '2027-01-17T18:00:00Z',
  'a kickoff moved on Liquipedia is followed, no request',
)
check(!isThinSlipped(), 'on a new machine it stays out: no slip without the real odds')
check(
  readJson(`${dir}/config.json`, EventConfig).marketOdds?.tournamentId === NEW,
  'a retry for one match keeps the id',
)
newMachine()

// 5. An hour before the first kickoff: prices refreshed. Match 7 is too far off for another book.
drift = 0.02
const slippedBefore = JSON.stringify(entry(0))
const openBefore = entry(5)?.pA ?? 0
out = await poll('17T09:02')
check(requests().length === 2, 'last-hour reading: 2 requests')
check(JSON.stringify(entry(0)) === slippedBefore, 'a pick already in a slip keeps its odds')
check(Math.abs((entry(5)?.pA ?? 0) - openBefore - 0.02) < 0.001, 'other matches get the new odds')
out = await poll('17T09:17')
check(requests().length === 0, 'the check after it asks for nothing')

// 6. The last match (20:30) waits for Pinnacle until its last retry, then takes another bookmaker's.
const othersBefore = JSON.stringify([1, 5].map(entry))
out = await poll('17T16:02')
check(requests().length === 2 && !entry(7), 'at 16:00 the last match still waits for Pinnacle')
out = await poll('17T20:02')
check(
  requests().join() === 'fixtures,odds-by-tournaments pinnacle,odds-by-tournaments unibet' &&
    entry(7)?.source.name.includes('(unibet)') === true,
  'at 20:00 it gets the next bookmaker’s price, named in its source',
)
check(JSON.stringify([1, 5].map(entry)) === othersBefore, 'a retry leaves the other odds alone')
check(out.notes.length === 0, 'nothing missing any more, nothing in the status')

// 7. Liquipedia corrects a start to before the reading: that price could be in-play, so it goes.
kickoffs.set(keyOf(7), '2027-01-17T20:00:00Z')
out = await poll('17T20:17')
check(!entry(7) && requests().length === 0, 'a price read after the real start is removed')
check(validateAllData().problems.length === 0, 'all data valid')

// 8. A round logged by hand is left alone.
rmSync(`${dir}/bookmaker-odds.json`)
rmSync(`${dir}/slips.json`)
const [m] = matches
if (!m) throw new Error('no match')
logRoundOdds(
  { eventId: EVENT, stageId: stage.id, round: 1 },
  {
    prices: [{ teamA: m.teamA, teamB: m.teamB, oddsA: 1.8, oddsB: 2 }],
    source: { name: 'By hand' },
    kickoffs,
    now: new Date('2027-01-16T20:00:00Z'),
  },
)
const byHand = JSON.stringify(entries())
out = await poll('16T20:03')
const later = await poll('17T09:02')
check(
  requests().length === 0 &&
    JSON.stringify(entries()) === byHand &&
    [out, later].every((o) => o.changes.length === 0 && o.notes.length === 0),
  'odds logged by hand: no request, nothing changed',
)

// 9. No requests left, then a failing API: said in the status, nothing written, the key never shown.
rmSync(`${dir}/bookmaker-odds.json`)
used = 245
out = await poll('16T20:03')
check(
  requests().length === 0 && out.notes[0]?.includes('only 5 OddsPapi requests left') === true,
  `with the month used up: "${out.notes[0]}"`,
)
used = 0
failing = true
out = await poll('16T20:03')
check(
  requests().length === 1 &&
    entries().length === 0 &&
    out.notes[0]?.includes('HTTP 503') === true &&
    !out.notes.join().includes('secret123'),
  `with the API down: "${out.notes[0]}"`,
)

console.log(failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
