/**
 * When the poller reads a round's odds before its matches, and how an OddsPapi answer becomes a
 * price. Pure: the calls and files are in `collect-prematch.ts`. Nothing is remembered between
 * checks (each may run on another machine), so what is due follows from the clock and the files.
 * Market odds are a benchmark only, never a model input.
 */
import { z } from 'zod'
import { type MarketOddsConfig, matchTeam, pairKey, type TeamNames } from './market-odds.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** Each reading has two checks (15 minutes apart) to succeed in, then waits for the next one. */
const TRY_MS = 20 * MINUTE
/** Second reading: this long before the round's first kickoff. */
export const REFRESH_MS = HOUR
/** A match still without a price is asked for again every this many hours (UTC 0, 4, 8, ...). */
export const RETRY_HOURS = 4
/** No price is taken this close to a kickoff: a match can start a little early. */
export const LEAD_MS = 5 * MINUTE

export interface RoundMatch {
  teamA: string
  teamB: string
  /** Kickoff from Liquipedia, when it lists one. */
  startsAt?: string
  played: boolean
  /** Already in a frozen bet slip, so its odds stay. */
  slipped: boolean
  /** When its logged odds were read; absent: no odds yet. */
  observedAt?: string
}

export type ReadingKind = 'first' | 'refresh' | 'retry'

const firstKickoff = (matches: readonly RoundMatch[]): number =>
  Math.min(...matches.flatMap((m) => (m.startsAt ? [Date.parse(m.startsAt)] : [])))

/** Not played and, as far as Liquipedia says, not about to start. */
const isOpen = (m: RoundMatch, now: number) =>
  !m.played && (!m.startsAt || now < Date.parse(m.startsAt) - LEAD_MS)

/** The matches a reading may still price: open and not in a slip. */
export const readable = (matches: readonly RoundMatch[], now: Date): RoundMatch[] =>
  matches.filter((m) => isOpen(m, now.getTime()) && !m.slipped)

/** Open matches without a price, for the status message. */
export const unpriced = (matches: readonly RoundMatch[], now: Date): RoundMatch[] =>
  readable(matches, now).filter((m) => !m.observedAt)

/**
 * Which reading is due now, if any. `first`: the round's prediction (`savedAt`) is new and nothing
 * is logged. `refresh`: an hour before the round's first kickoff, once. `retry`: a match has no
 * price, on the first check of every fourth hour.
 */
export function readingDue(
  matches: readonly RoundMatch[],
  savedAt: string,
  now: Date,
): ReadingKind | undefined {
  const t = now.getTime()
  const wanted = readable(matches, now)
  if (wanted.length === 0) return undefined
  const kickoff = firstKickoff(matches)
  const lastHour = kickoff - REFRESH_MS
  const refreshing = t >= lastHour && t < lastHour + 1.5 * TRY_MS
  const readSince = (from: number) =>
    matches.some((m) => m.observedAt && Date.parse(m.observedAt) >= from)
  if (!matches.some((m) => m.observedAt) && t < Date.parse(savedAt) + TRY_MS) return 'first'
  if (refreshing && !readSince(lastHour)) return 'refresh'
  const slot = now.getUTCHours() % RETRY_HOURS === 0 && now.getUTCMinutes() < 15
  return slot && wanted.some((m) => !m.observedAt) ? 'retry' : undefined
}

/**
 * Whether a match may take another bookmaker's price now: only when Pinnacle has no later chance,
 * that is, the round's last-hour reading is due or past and the match starts before the next retry.
 */
export function fallbackAllowed(
  match: RoundMatch,
  matches: readonly RoundMatch[],
  now: Date,
): boolean {
  const t = now.getTime()
  if (!match.startsAt || t < firstKickoff(matches) - REFRESH_MS) return false
  return Date.parse(match.startsAt) - t <= RETRY_HOURS * HOUR + 15 * MINUTE
}

/** One coming fixture from GET /v4/fixtures (only the fields we use; the API sends more). */
const ComingFixture = z.object({
  fixtureId: z.string(),
  tournamentId: z.number(),
  tournamentName: z.string().nullish(),
  participant1Name: z.string(),
  participant2Name: z.string(),
  startTime: z.string(),
  statusId: z.number(),
})
export type ComingFixture = z.infer<typeof ComingFixture>

/** The list, entry by entry: a slot whose teams are not known yet is skipped. */
export function parseComing(json: unknown): ComingFixture[] {
  if (!Array.isArray(json)) throw new Error('OddsPapi fixtures: expected a list')
  return json.flatMap((item) => {
    const parsed = ComingFixture.safeParse(item)
    return parsed.success ? [parsed.data] : []
  })
}

/** How far the provider's start may be from Liquipedia's for it to be the same match. */
const SAME_MATCH_MS = 18 * HOUR

export interface FoundFixture {
  fixture: ComingFixture
  teamAIsParticipant1: boolean
}

/**
 * The provider's fixtures for the wanted pairs, by `pairKey`. A pair can be listed twice (an event
 * listed again under a new id), so all are kept, those of the tournament with most of the round first
 * (on a tie, `current`: the id the event has now). Without a kickoff to compare, only a tournament
 * that is surely this event counts: `current`, or one that lists two of the matches.
 */
export function findFixtures(
  wanted: ReadonlyArray<Pick<RoundMatch, 'teamA' | 'teamB' | 'startsAt'>>,
  fixtures: readonly ComingFixture[],
  teams: readonly TeamNames[],
  current?: number,
): Map<string, FoundFixture[]> {
  const known = fixtures.flatMap((fixture) => {
    const p1 = matchTeam(fixture.participant1Name, teams)
    const p2 = matchTeam(fixture.participant2Name, teams)
    return p1 && p2 ? [{ fixture, p1, key: pairKey(p1, p2) }] : []
  })
  const found = new Map<string, FoundFixture[]>()
  const wantedKeys = new Set(wanted.map((m) => pairKey(m.teamA, m.teamB)))
  const isEvent = (id: number) =>
    id === current ||
    new Set(
      known.filter((f) => f.fixture.tournamentId === id && wantedKeys.has(f.key)).map((f) => f.key),
    ).size > 1
  const perTournament = new Map<number, number>()
  for (const match of wanted) {
    const key = pairKey(match.teamA, match.teamB)
    const hits = known.filter(
      (f) =>
        f.key === key &&
        (match.startsAt
          ? Math.abs(Date.parse(f.fixture.startTime) - Date.parse(match.startsAt)) <= SAME_MATCH_MS
          : isEvent(f.fixture.tournamentId)),
    )
    if (hits.length === 0) continue
    found.set(
      key,
      hits.map(({ fixture, p1 }) => ({ fixture, teamAIsParticipant1: p1 === match.teamA })),
    )
    for (const id of new Set(hits.map((h) => h.fixture.tournamentId))) {
      perTournament.set(id, (perTournament.get(id) ?? 0) + 1)
    }
  }
  const weight = ({ fixture: { tournamentId: id } }: FoundFixture) =>
    (perTournament.get(id) ?? 0) + (id === current ? 0.5 : 0)
  for (const list of found.values()) list.sort((a, b) => weight(b) - weight(a))
  return found
}

/**
 * Fixtures that are probably one of the wanted matches under a name we do not know: one team is in
 * the match, the other matches no team of ours, at about the match's time. For the status message.
 */
export function unknownNames(
  wanted: ReadonlyArray<Pick<RoundMatch, 'teamA' | 'teamB' | 'startsAt'>>,
  fixtures: readonly ComingFixture[],
  teams: readonly TeamNames[],
): string[] {
  const names = fixtures.flatMap((f) => {
    const p1 = matchTeam(f.participant1Name, teams)
    const p2 = matchTeam(f.participant2Name, teams)
    if ((p1 === undefined) === (p2 === undefined)) return []
    const known = p1 ?? p2
    const match = wanted.find((m) => m.teamA === known || m.teamB === known)
    if (!match?.startsAt) return []
    const apart = Math.abs(Date.parse(f.startTime) - Date.parse(match.startsAt))
    return apart <= 3 * HOUR ? [p1 ? f.participant2Name : f.participant1Name] : []
  })
  return [...new Set(names)]
}

const Outcome = z.object({
  players: z.record(
    z.string(),
    z.object({ active: z.boolean().nullish(), price: z.number().nullish() }),
  ),
})
const BookOdds = z.object({
  bookmakerIsActive: z.boolean().nullish(),
  suspended: z.boolean().nullish(),
  markets: z
    .record(
      z.string(),
      z.object({ marketActive: z.boolean().nullish(), outcomes: z.record(z.string(), Outcome) }),
    )
    .nullish(),
})
/** One fixture from GET /v4/odds-by-tournaments (it names no teams, only ids). */
const FixtureOdds = z.object({
  fixtureId: z.string(),
  statusId: z.number(),
  startTime: z.string(),
  trueStartTime: z.string().nullish(),
  bookmakerOdds: z.record(z.string(), BookOdds).nullish(),
})
export type FixtureOdds = z.infer<typeof FixtureOdds>

export function parseOdds(json: unknown): FixtureOdds[] {
  // The docs show a single object, the API sends a list.
  return (Array.isArray(json) ? json : [json]).flatMap((item) => {
    const parsed = FixtureOdds.safeParse(item)
    return parsed.success ? [parsed.data] : []
  })
}

/**
 * Both decimal prices `book` offers now, participant 1 first. None when the match may have started
 * (status, or either start time), or when the bookmaker, market or a price is off or out of date.
 */
export function offeredPrices(
  odds: FixtureOdds,
  book: string,
  market: Pick<MarketOddsConfig, 'marketId' | 'outcomes'>,
  now: Date,
): [number, number] | undefined {
  const starts = [odds.startTime, ...(odds.trueStartTime ? [odds.trueStartTime] : [])]
  if (odds.statusId !== 0) return undefined
  if (!starts.every((s) => now.getTime() < Date.parse(s) - LEAD_MS)) return undefined
  const offer = odds.bookmakerOdds?.[book]
  if (!offer || offer.bookmakerIsActive === false || offer.suspended === true) return undefined
  const line = offer.markets?.[market.marketId]
  if (!line || line.marketActive === false) return undefined
  const price = (outcome: string) => {
    const side = line.outcomes[outcome]?.players['0']
    return side && side.active !== false && side.price && side.price > 1 ? side.price : undefined
  }
  const [one, two] = [price(market.outcomes[0]), price(market.outcomes[1])]
  return one && two ? [one, two] : undefined
}
