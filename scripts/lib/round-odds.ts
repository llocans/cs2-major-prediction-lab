/**
 * Logs one round's match-winner odds, for the Market odds page: the one path for odds read by hand
 * (`log-odds.ts`) and by the poller (`collect-prematch.ts`). `bookmaker-odds.json` gets the
 * margin-free chance; the decimal odds go to the git-ignored `local/market-odds.json` (never
 * committed, docs/sources.md), where the round's bet slips read them. A benchmark only.
 */
import { existsSync } from 'node:fs'
import {
  BookmakerOdds,
  EventSlips,
  EventTeams,
  LocalMarketOdds,
  type Source,
} from '../../data/schemas/index.ts'
import { marginFree } from '../../engine/market-picks.ts'
import { readJson, repoPath, writeJson } from './files.ts'
import { splitSnapshotsQuietly } from './gap-parts.ts'
import { pairKey } from './market-odds.ts'
import { buildRoundSlips, isoSeconds } from './round-slips.ts'

export type OddsEntry = BookmakerOdds['entries'][number]

export interface RoundRef {
  eventId: string
  stageId: string
  round: number
}

/** One match's decimal odds. `source` when it differs from the reading's (a fallback bookmaker). */
export interface PriceRead {
  teamA: string
  teamB: string
  oddsA: number
  oddsB: number
  source?: Pick<Source, 'name' | 'url'>
}

const pairOf = (e: { teamA: string; teamB: string }) => pairKey(e.teamA, e.teamB)

const eventFile = (eventId: string, ...parts: string[]) =>
  repoPath('data/events', eventId, ...parts)
const inRound = (ref: RoundRef) => (e: { stageId: string; round: number }) =>
  e.stageId === ref.stageId && e.round === ref.round

export function readOddsFile(eventId: string): BookmakerOdds {
  const path = eventFile(eventId, 'bookmaker-odds.json')
  return existsSync(path)
    ? readJson(path, BookmakerOdds)
    : { schemaVersion: 1, eventId, entries: [] }
}
const writeOddsFile = (file: BookmakerOdds) =>
  writeJson(eventFile(file.eventId, 'bookmaker-odds.json'), BookmakerOdds, file)

/** The round's pairs already in a frozen bet slip: they keep the odds they were slipped at. */
export function slippedPairs(ref: RoundRef): Set<string> {
  const path = eventFile(ref.eventId, 'slips.json')
  if (!existsSync(path)) return new Set()
  const batches = readJson(path, EventSlips).batches.filter(inRound(ref))
  return new Set(batches.flatMap((b) => b.slips.flatMap((s) => s.legs.map(pairOf))))
}

/**
 * Builds the round's bet slips for the latest reading, after splitting any prediction not split yet
 * (the Market odds page shows each pick's parts).
 */
export function buildSlipsFor(
  ref: RoundRef,
  now = new Date(),
  options: { realOnly?: boolean } = {},
): void {
  splitSnapshotsQuietly(ref.eventId)
  buildRoundSlips(ref.eventId, ref.stageId, ref.round, now, options)
}

export interface Reading {
  prices: readonly PriceRead[]
  source: Pick<Source, 'name' | 'url'>
  /** Kickoffs by `pairKey`, from Liquipedia (never the bookmaker's). */
  kickoffs: ReadonlyMap<string, string>
  /** When the odds were read. */
  now: Date
  /** Odds read on an earlier day (YYYY-MM-DD), so without a time: they never go into a slip. */
  date?: string
}

/** Logs a reading; a pair logged before is replaced. Throws for a pair already in a bet slip. */
export function logRoundOdds(
  ref: RoundRef,
  reading: Reading,
): { logged: OddsEntry[]; replaced: number } {
  const { eventId, stageId, round } = ref
  const teams = readJson(eventFile(eventId, 'teams.json'), EventTeams)
  const known = new Set(teams.participants.map((p) => p.teamId))
  for (const team of reading.prices.flatMap((p) => [p.teamA, p.teamB])) {
    if (!known.has(team)) throw new Error(`Unknown team id "${team}" in ${eventId}/teams.json`)
  }
  const slipped = slippedPairs(ref)
  const clash = reading.prices.filter((p) => slipped.has(pairOf(p)))
  if (clash.length > 0) {
    throw new Error(
      `Already in a bet slip, not re-logged: ${clash.map((e) => `${e.teamA}-${e.teamB}`).join(', ')}`,
    )
  }

  const retrievedAt = reading.date ?? reading.now.toISOString().slice(0, 10)
  const observed = reading.date ? {} : { observedAt: isoSeconds(reading.now) }
  const file = readOddsFile(eventId)
  const previous = new Map(file.entries.filter(inRound(ref)).map((e) => [pairOf(e), e]))
  const logged = reading.prices.map((p): OddsEntry => {
    // A pair Liquipedia lists no time for keeps a kickoff it already had.
    const startsAt = reading.kickoffs.get(pairOf(p)) ?? previous.get(pairOf(p))?.startsAt
    return {
      stageId,
      round,
      teamA: p.teamA,
      teamB: p.teamB,
      pA: Math.round(marginFree(p.oddsA, p.oddsB) * 10000) / 10000,
      source: { ...(p.source ?? reading.source), retrievedAt },
      ...observed,
      ...(startsAt ? { startsAt } : {}),
    }
  })
  const now = new Set(logged.map(pairOf))
  const isReplaced = (e: { stageId: string; round: number; teamA: string; teamB: string }) =>
    inRound(ref)(e) && now.has(pairOf(e))
  const kept = file.entries.filter((e) => !isReplaced(e))
  writeOddsFile({ ...file, entries: [...kept, ...logged] })

  // The decimal odds, kept locally for the slips' value check and real payouts (git-ignored).
  const localPath = eventFile(eventId, 'local', 'market-odds.json')
  const local: LocalMarketOdds = existsSync(localPath)
    ? readJson(localPath, LocalMarketOdds)
    : { schemaVersion: 1, eventId, entries: [] }
  writeJson(localPath, LocalMarketOdds, {
    ...local,
    entries: [
      ...local.entries.filter((e) => !isReplaced(e)),
      ...reading.prices.map(({ teamA, teamB, oddsA, oddsB }) => ({
        stageId,
        round,
        teamA,
        teamB,
        oddsA,
        oddsB,
        retrievedAt,
        ...observed,
      })),
    ],
  })
  return { logged, replaced: file.entries.length - kept.length }
}

/**
 * Brings the round's stored kickoffs in line with Liquipedia. `dropInPlay` also removes a price that
 * turns out to have been read after the (corrected) kickoff, unless it is in a slip already. Returns
 * what changed, in words.
 */
export function syncKickoffs(
  ref: RoundRef,
  kickoffs: ReadonlyMap<string, string>,
  options: { dropInPlay?: boolean } = {},
): string[] {
  const file = readOddsFile(ref.eventId)
  const slipped = slippedPairs(ref)
  const changes: string[] = []
  const entries = file.entries.flatMap((e) => {
    const startsAt = inRound(ref)(e) ? kickoffs.get(pairOf(e)) : undefined
    if (!startsAt || startsAt === e.startsAt) return [e]
    if (
      options.dropInPlay &&
      e.observedAt &&
      Date.parse(e.observedAt) >= Date.parse(startsAt) &&
      !slipped.has(pairOf(e))
    ) {
      changes.push(
        `${e.teamA} vs ${e.teamB}: started ${startsAt}, before its odds were read; removed`,
      )
      return []
    }
    changes.push(`${e.teamA} vs ${e.teamB}: ${e.startsAt ?? 'none'} -> ${startsAt}`)
    return [{ ...e, startsAt }]
  })
  if (changes.length > 0) writeOddsFile({ ...file, entries })
  return changes
}
