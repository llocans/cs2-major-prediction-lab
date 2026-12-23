/**
 * The poller's pre-match odds step: once a round's prediction is saved it reads the round's odds from
 * OddsPapi, again in the hour before the first kickoff, and logs them like a reading by hand
 * (`round-odds.ts`), bet slips included. When: `prematch-odds.ts`. A round with odds logged by hand is
 * left alone. The network and the clock come in as arguments, so the flow check runs this same code.
 *
 * Budget (docs/sources.md): a reading takes 2 requests of the free plan's 250 a month (fixtures and
 * Pinnacle's odds), at most 4 with both fallback bookmakers.
 */
import { globSync } from 'node:fs'
import { EventConfig, EventResults, Snapshot, type Stage } from '../../data/schemas/index.ts'
import { readJson, repoPath, repoRoot, writeJson } from './files.ts'
import { type MarketOddsConfig, pairKey, type TeamNames } from './market-odds.ts'
import { type Api, eventTeamNames, isNotFound, liveApi, redact, requestsLeft } from './oddspapi.ts'
import {
  type ComingFixture,
  type FoundFixture,
  fallbackAllowed,
  findFixtures,
  LEAD_MS,
  offeredPrices,
  parseComing,
  parseOdds,
  type RoundMatch,
  readable,
  readingDue,
  unknownNames,
  unpriced,
} from './prematch-odds.ts'
import {
  buildSlipsFor,
  logRoundOdds,
  type PriceRead,
  type RoundRef,
  readOddsFile,
  slippedPairs,
  syncKickoffs,
} from './round-odds.ts'

const CS2 = '17'
/** Match winner: outcome 171 is participant 1, 172 participant 2 (/v4/markets, 2026-12-02). */
const MARKET: Pick<MarketOddsConfig, 'marketId' | 'outcomes'> = {
  marketId: '171',
  outcomes: ['171', '172'],
}
/** Pinnacle; for a match it does not price, two bookmakers with their own odds, in this order. */
export const BOOKS = ['pinnacle', 'unibet', '1xbet'] as const
const DAY = 86_400_000
/** Below this many requests left in the month nothing is read: a last margin for work by hand. */
export const KEEP_REQUESTS = 10
/** How the poller's entries in bookmaker-odds.json are told from ones logged by hand. */
const SOURCE_PREFIX = 'OddsPapi pre-match odds'
const DOCS = 'https://oddspapi.io/docs/get-odds-by-tournaments'
const sourceOf = (book: string, fixtureId?: string) => ({
  name: `${SOURCE_PREFIX} (${book}), margin removed${fixtureId ? `, fixture ${fixtureId}` : ''}`,
  url: DOCS,
})

export interface WantedMatch extends Pick<RoundMatch, 'teamA' | 'teamB' | 'startsAt'> {
  /** May take a fallback bookmaker's price in this reading. */
  fallback: boolean
}

export interface PricesRead {
  prices: PriceRead[]
  /**
   * The event's tournament: the one the prices came from (`priced`), else the one that lists most of
   * the wanted matches; absent when none does.
   */
  tournament?: Pick<ComingFixture, 'tournamentId' | 'tournamentName'> & { priced: boolean }
  requests: number
  notes: string[]
}

/** Reads the wanted matches' prices: 1 request for the fixtures, 1 per bookmaker asked. */
export async function readPrices(
  api: Api,
  wanted: readonly WantedMatch[],
  teams: readonly TeamNames[],
  config: Pick<MarketOddsConfig, 'marketId' | 'outcomes'> & { tournamentId?: number } = MARKET,
): Promise<PricesRead> {
  const asked = api.now().getTime()
  // By date over all of CS2, not by tournament: an event can be listed again under a new id.
  const listed = await orNothing(
    api.get('fixtures', {
      sportId: CS2,
      statusId: '0',
      from: new Date(asked).toISOString(),
      to: new Date(asked + 9 * DAY).toISOString(),
    }),
  )
  const fixtures = parseComing(listed)
  const found = findFixtures(wanted, fixtures, teams, config.tournamentId)
  const all = [...found.values()].flat()
  const read: PricesRead = { prices: [], requests: 1, notes: [] }
  const notFound = wanted.filter((m) => !found.has(pairKey(m.teamA, m.teamB)))
  for (const name of unknownNames(notFound, fixtures, teams)) {
    read.notes.push(`odds: OddsPapi team "${name}" is not a name in registry.json`)
  }
  if (all.length === 0) return read
  const count = (id: number) =>
    [...found.values()].filter((list) => list.some((f) => f.fixture.tournamentId === id)).length
  const ids = [...new Set(all.map((f) => f.fixture.tournamentId))].sort(
    (a, b) => count(b) - count(a),
  )
  const setTournament = (id: number | undefined, isPriced: boolean) => {
    const fixture = all.find((f) => f.fixture.tournamentId === id)?.fixture
    if (!fixture) return
    const { tournamentId, tournamentName } = fixture
    read.tournament = { tournamentId, tournamentName, priced: isPriced }
  }
  setTournament(ids[0], false)
  const priced = new Set<string>()
  for (const [i, book] of BOOKS.entries()) {
    const missing = wanted.filter((m) => {
      const key = pairKey(m.teamA, m.teamB)
      return found.has(key) && !priced.has(key) && (i === 0 || m.fallback)
    })
    if (missing.length === 0) continue
    let odds: ReturnType<typeof parseOdds>
    try {
      read.requests++
      odds = parseOdds(
        await orNothing(
          // At most 5 tournaments a request; more than one only when an event is listed twice.
          api.get('odds-by-tournaments', {
            tournamentIds: ids.slice(0, 5).join(','),
            bookmaker: book,
          }),
        ),
      )
    } catch (error) {
      // A failing bookmaker never costs the prices already read.
      read.notes.push(`odds: ${redact(String(error)).slice(0, 120)}`)
      continue
    }
    const now = api.now()
    for (const m of missing) {
      const key = pairKey(m.teamA, m.teamB)
      if (m.startsAt && now.getTime() >= Date.parse(m.startsAt) - LEAD_MS) continue
      const price = firstPrice(found.get(key) ?? [], odds, book, config, now)
      if (!price) continue
      priced.add(key)
      if (!read.tournament?.priced) setTournament(price.tournamentId, true)
      read.prices.push({
        teamA: m.teamA,
        teamB: m.teamB,
        ...price.odds,
        source: sourceOf(book, price.fixtureId),
      })
    }
  }
  return read
}

/** The first of a pair's listings that has a price, turned to our team order. */
function firstPrice(
  listings: readonly FoundFixture[],
  odds: ReturnType<typeof parseOdds>,
  book: string,
  market: Pick<MarketOddsConfig, 'marketId' | 'outcomes'>,
  now: Date,
) {
  for (const { fixture, teamAIsParticipant1 } of listings) {
    const answer = odds.find((o) => o.fixtureId === fixture.fixtureId)
    const offer = answer && offeredPrices(answer, book, market, now)
    if (!offer) continue
    const [one, two] = offer
    return {
      fixtureId: fixture.fixtureId,
      tournamentId: fixture.tournamentId,
      odds: teamAIsParticipant1 ? { oddsA: one, oddsB: two } : { oddsA: two, oddsB: one },
    }
  }
  return undefined
}

/** OddsPapi answers "nothing listed" or "no prices from this bookmaker" with a 404. */
async function orNothing(answer: Promise<unknown>): Promise<unknown> {
  try {
    return await answer
  } catch (error) {
    if (isNotFound(error)) return []
    throw error
  }
}

export interface PrematchOutcome {
  /** What was logged, in words, for the commit and the changelog. */
  changes: string[]
  /** For the status message. */
  notes: string[]
}

/** One check's work for the stage's current round. Throws when OddsPapi fails outright. */
export async function collectPrematchOdds(
  eventId: string,
  stage: Stage,
  /** The round's kickoffs on the Liquipedia page read in this check, by `pairKey`. */
  kickoffsOf: (round: number) => ReadonlyMap<string, string>,
  api: Api = liveApi,
): Promise<PrematchOutcome> {
  const nothing: PrematchOutcome = { changes: [], notes: [] }
  // Without a pick rule the stage has no Market odds page (and `npm run validate` refuses odds).
  if (!stage.marketRule) return nothing
  const snapshot = latestSnapshot(eventId, stage.id)
  if (!snapshot) return nothing
  const ref: RoundRef = { eventId, stageId: stage.id, round: snapshot.beforeRound }
  const logged = () =>
    readOddsFile(eventId).entries.filter((e) => e.stageId === ref.stageId && e.round === ref.round)
  // Read by hand from another bookmaker: one round never mixes the two.
  if (logged().some((e) => !e.source.name.startsWith(SOURCE_PREFIX))) return nothing

  const changes: string[] = []
  const notes: string[] = []
  const where = `${stage.name} round ${ref.round}`
  const kickoffs = kickoffsOf(ref.round)
  const played = new Set(
    readJson(repoPath('data/events', eventId, 'results.json'), EventResults)
      .matches.filter((m) => m.stageId === ref.stageId && m.round === ref.round)
      .map((m) => pairKey(m.teamA, m.teamB)),
  )
  const open = new Map([...kickoffs].filter(([key]) => !played.has(key)))
  const moved = syncKickoffs(ref, open, { dropInPlay: true })
  for (const change of moved) console.log(`kickoff: ${change}`)
  if (moved.length > 0) changes.push(`kickoffs of ${where}`)

  const roundMatches = (): RoundMatch[] => {
    const entries = new Map(logged().map((e) => [pairKey(e.teamA, e.teamB), e]))
    const slipped = slippedPairs(ref)
    return snapshot.matches.map(({ teamA, teamB }) => {
      const key = pairKey(teamA, teamB)
      const entry = entries.get(key)
      const startsAt = kickoffs.get(key) ?? entry?.startsAt
      return {
        teamA,
        teamB,
        played: played.has(key),
        slipped: slipped.has(key),
        ...(startsAt ? { startsAt } : {}),
        ...(entry?.observedAt ? { observedAt: entry.observedAt } : {}),
      }
    })
  }

  const matches = roundMatches()
  const due = readingDue(matches, snapshot.createdAt, api.now())
  let toSlip = moved.length > 0
  if (due) {
    try {
      const left = await requestsLeft(api)
      if (left < KEEP_REQUESTS) {
        notes.push(`odds: only ${left} OddsPapi requests left this month, not read`)
      } else {
        const config = readJson(repoPath('data/events', eventId, 'config.json'), EventConfig)
        const now = api.now()
        const read = await readPrices(
          api,
          // A retry is only for matches without a price: the others keep the odds they have.
          (due === 'retry' ? unpriced(matches, now) : readable(matches, now)).map((m) => ({
            ...m,
            fallback: fallbackAllowed(m, matches, now),
          })),
          eventTeamNames(eventId),
          config.marketOdds,
        )
        notes.push(...read.notes)
        const { prices, tournament, requests } = read
        console.log(
          `odds, ${due} reading of ${where}: ${prices.length} priced, ${requests} requests`,
        )
        const known = config.marketOdds?.tournamentId
        // An id we have is only replaced by one that has the prices, never by a mere listing.
        if (
          tournament &&
          tournament.tournamentId !== known &&
          (known === undefined || tournament.priced)
        ) {
          rememberTournament(eventId, config, tournament, api.now())
          changes.push(`OddsPapi id ${tournament.tournamentId}`)
        }
        if (prices.length > 0) {
          logRoundOdds(ref, { prices, source: sourceOf(BOOKS[0]), kickoffs, now: api.now() })
          const s = prices.length === 1 ? '' : 'es'
          changes.push(`pre-match odds for ${prices.length} match${s} of ${where}`)
          toSlip = true
        }
      }
    } catch (error) {
      notes.push(`odds not read: ${redact(String(error)).slice(0, 120)}`)
    }
  }
  if (toSlip) {
    try {
      buildSlipsFor(ref, api.now(), { realOnly: true })
    } catch (error) {
      // The odds stand without slips; the next reading builds them.
      notes.push(`bet slips not built: ${String(error).slice(0, 120)}`)
    }
  }
  const missing = unpriced(roundMatches(), api.now())
  if (missing.length > 0) {
    notes.push(`no odds yet: ${missing.map((m) => `${m.teamA} v ${m.teamB}`).join(', ')}`)
  }
  return { changes, notes }
}

/** The stage's newest saved prediction: its round is the one being played or up next. */
function latestSnapshot(eventId: string, stageId: string): Snapshot | undefined {
  return globSync(`data/events/${eventId}/snapshots/*.json`, { cwd: repoRoot })
    .map((path) => readJson(repoPath(path), Snapshot))
    .filter((s) => s.stageId === stageId)
    .sort((a, b) => b.beforeRound - a.beforeRound)[0]
}

/** Keeps the event's id in its config, where the closing-line step reads it. */
function rememberTournament(
  eventId: string,
  config: EventConfig,
  { tournamentId, tournamentName }: NonNullable<PricesRead['tournament']>,
  now: Date,
): void {
  writeJson(repoPath('data/events', eventId, 'config.json'), EventConfig, {
    ...config,
    marketOdds: {
      provider: 'oddspapi',
      ...MARKET,
      bookmakers: [BOOKS[0]],
      ...config.marketOdds,
      tournamentId,
      source: {
        name: `OddsPapi API: /v4/fixtures (sportId 17, coming days): tournament ${tournamentId} ("${tournamentName ?? 'no name'}") lists the event's matches; market 171 "Winner" from /v4/markets (2026-12-02)`,
        url: 'https://oddspapi.io/docs/get-fixtures',
        retrievedAt: now.toISOString().slice(0, 10),
      },
    },
  })
}
