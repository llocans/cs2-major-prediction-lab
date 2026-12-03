/**
 * Logs one bookmaker's match-winner odds for a round, for the Market odds page. The committed
 * `bookmaker-odds.json` gets the margin-free probability; the decimal odds go to the git-ignored
 * `local/market-odds.json` (never committed, docs/sources.md). Re-logging a pair replaces it.
 * Usage:
 *   node --env-file-if-exists=.env scripts/log-odds.ts <event> <stage> <round> <teamA> <oddsA> <teamB> <oddsB> [...] --source "<name>|<url>" [--date YYYY-MM-DD]
 *   node --env-file-if-exists=.env scripts/log-odds.ts <event> <stage> <round> --kickoffs
 * Example:
 *   node scripts/log-odds.ts pgl-major-singapore-2026 stage-1 3 parivision 1.78 faze 2.08 --source "CSGOEmpire match-winner odds, margin removed|https://csgoempire.com/match-betting"
 * `--date` is for odds read on an earlier day (e.g. from a screenshot); without it the odds count as
 * read now and get a timestamp. Each pair's kickoff comes from the stage's Liquipedia page (one API
 * request, cached; never from the bookmaker); odds read after a kickoff never go into a bet slip, and
 * a pair the page lists no time for stays out of slips until its kickoff is known. `--kickoffs`
 * only refreshes the round's stored kickoffs from Liquipedia (schedule moved, time listed late).
 * Afterwards the round's bet slips are built (`scripts/build-slips.ts`) when the stage's `marketRule`
 * has a slips rule.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import {
  BookmakerOdds,
  EventConfig,
  EventSlips,
  EventTeams,
  LocalMarketOdds,
  TeamRegistry,
} from '../data/schemas/index.ts'
import { marginFree } from '../engine/market-picks.ts'
import { readJson, repoPath, writeJson } from './lib/files.ts'
import { splitSnapshotsQuietly } from './lib/gap-parts.ts'
import { getPage } from './lib/liquipedia.ts'
import { readKickoffs } from './lib/liquipedia-results.ts'
import { convertOptions } from './lib/poll-stage.ts'

function option(args: string[], name: string): { value?: string; rest: string[] } {
  const index = args.indexOf(name)
  if (index === -1) return { rest: args }
  const value = args[index + 1]
  if (value === undefined) throw new Error(`${name} needs a value`)
  return { value, rest: [...args.slice(0, index), ...args.slice(index + 2)] }
}

const kickoffsOnly = process.argv.includes('--kickoffs')
const source = option(
  process.argv.slice(2).filter((a) => a !== '--kickoffs'),
  '--source',
)
const date = option(source.rest, '--date')
const [eventId, stageId, roundArg, ...quads] = date.rest

const usage =
  'Usage: node --env-file-if-exists=.env scripts/log-odds.ts <event> <stage> <round> <teamA> <oddsA> <teamB> <oddsB> [...] --source "<name>|<url>" [--date YYYY-MM-DD]\n' +
  '       node --env-file-if-exists=.env scripts/log-odds.ts <event> <stage> <round> --kickoffs'
if (
  !eventId ||
  !stageId ||
  !roundArg ||
  (kickoffsOnly ? quads.length > 0 : !source.value || quads.length === 0 || quads.length % 4 !== 0)
) {
  console.error(usage)
  process.exit(1)
}

const round = Number(roundArg)
const config = readJson(repoPath('data/events', eventId, 'config.json'), EventConfig)
const stage = config.stages.find((s) => s.id === stageId)
if (!stage) throw new Error(`${eventId}: no stage "${stageId}"`)
const teams = readJson(repoPath('data/events', eventId, 'teams.json'), EventTeams)
const known = new Set(teams.participants.map((p) => p.teamId))
const pair = (a: string, b: string) => [a, b].sort().join('|')
const keyOf = (e: { stageId: string; round: number; teamA: string; teamB: string }) =>
  `${e.stageId}|${e.round}|${pair(e.teamA, e.teamB)}`

/** Each pair's kickoff from the stage's Liquipedia page, keyed by pair (never the bookmaker's). */
async function liquipediaKickoffs(): Promise<Map<string, string>> {
  if (!stage?.liquipediaPage) {
    console.warn(`${stageId} has no liquipediaPage in config.json: no kickoffs`)
    return new Map()
  }
  const page = await getPage(stage.liquipediaPage)
  const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
  const { resolveTeam } = convertOptions(config, registry, stageId ?? '', {
    name: page.title,
    retrievedAt: '',
  })
  const kickoffs = readKickoffs(page.text, stage.type, resolveTeam)
  // Swiss: the round must match (a pair can meet again); a bracket's columns are not config rounds.
  const inRound = stage.type === 'swiss' ? kickoffs.filter((k) => k.round === round) : kickoffs
  return new Map(inRound.map((k) => [pair(k.teamA, k.teamB), k.startsAt]))
}

const path = repoPath('data/events', eventId, 'bookmaker-odds.json')
const file: BookmakerOdds = existsSync(path)
  ? readJson(path, BookmakerOdds)
  : { schemaVersion: 1, eventId, entries: [] }

/**
 * Builds the round's bet slips for this reading, when the stage has a slips rule, after splitting
 * any prediction not split yet (the Market odds page shows each pick's parts).
 */
function buildRoundSlips(): void {
  splitSnapshotsQuietly(eventId ?? '')
  execFileSync(
    process.execPath,
    [repoPath('scripts/build-slips.ts'), eventId ?? '', stageId ?? '', String(round)],
    { stdio: 'inherit' },
  )
}

if (kickoffsOnly) {
  const kickoffs = await liquipediaKickoffs()
  let changed = 0
  const entries = file.entries.map((e) => {
    if (e.stageId !== stageId || e.round !== round) return e
    const startsAt = kickoffs.get(pair(e.teamA, e.teamB))
    if (!startsAt) {
      console.warn(`${e.teamA} vs ${e.teamB}: no kickoff on Liquipedia yet`)
      return e
    }
    if (startsAt === e.startsAt) return e
    console.log(`${e.teamA} vs ${e.teamB}: ${e.startsAt ?? 'none'} -> ${startsAt}`)
    changed++
    return { ...e, startsAt }
  })
  if (changed > 0) writeJson(path, BookmakerOdds, { ...file, entries })
  console.log(`${changed} kickoff(s) updated in ${stageId} round ${round}`)
  if (changed > 0) buildRoundSlips()
  process.exit(0)
}

const [sourceName, sourceUrl] = (source.value ?? '').split('|')
const now = new Date()
const retrievedAt = date.value ?? now.toISOString().slice(0, 10)
// Odds read on an earlier day get no kickoff check: they never go into a slip (no observedAt).
const kickoffs = date.value ? new Map<string, string>() : await liquipediaKickoffs()

const logged = Array.from({ length: quads.length / 4 }, (_, i) => {
  const [teamA = '', oddsA = '', teamB = '', oddsB = ''] = quads.slice(i * 4, i * 4 + 4)
  for (const team of [teamA, teamB]) {
    if (!known.has(team)) throw new Error(`Unknown team id "${team}" in ${eventId}/teams.json`)
  }
  return {
    stageId,
    round,
    teamA,
    teamB,
    pA: Math.round(marginFree(Number(oddsA), Number(oddsB)) * 10000) / 10000,
    source: {
      name: sourceName ?? '',
      ...(sourceUrl ? { url: sourceUrl } : {}),
      retrievedAt,
    },
    ...(date.value ? {} : { observedAt: now.toISOString().replace(/\.\d+Z$/, 'Z') }),
  }
})
const withStart = logged.map((e) => {
  const startsAt = kickoffs.get(pair(e.teamA, e.teamB))
  return startsAt ? { ...e, startsAt } : e
})
const slipsRule = stage.marketRule?.slips
for (const e of withStart) {
  if (slipsRule && !date.value && !('startsAt' in e)) {
    console.warn(
      `${e.teamA} vs ${e.teamB}: no kickoff on Liquipedia yet, so no bet slip for it until --kickoffs finds one`,
    )
  }
}

// A pair already in a frozen bet slip keeps the odds it was slipped at.
const slipsPath = repoPath('data/events', eventId, 'slips.json')
if (existsSync(slipsPath)) {
  const slipped = new Set(
    readJson(slipsPath, EventSlips).batches.flatMap((b) =>
      b.slips.flatMap((s) => s.legs.map((l) => keyOf({ ...b, ...l }))),
    ),
  )
  const clash = logged.filter((e) => slipped.has(keyOf(e)))
  if (clash.length > 0) {
    throw new Error(
      `Already in a bet slip, not re-logged: ${clash.map((e) => `${e.teamA}-${e.teamB}`).join(', ')}`,
    )
  }
}

const replaced = new Set(logged.map(keyOf))
const previous = new Map(file.entries.map((e) => [keyOf(e), e]))
const kept = file.entries.filter((e) => !replaced.has(keyOf(e)))
// A pair Liquipedia lists no time for keeps a kickoff it already had.
const withKickoff = withStart.map((e) => {
  const startsAt = previous.get(keyOf(e))?.startsAt
  return 'startsAt' in e || !startsAt ? e : { ...e, startsAt }
})
writeJson(path, BookmakerOdds, { ...file, entries: [...kept, ...withKickoff] })

// The decimal odds, kept locally for real payouts (git-ignored).
const localPath = repoPath('data/events', eventId, 'local', 'market-odds.json')
const localFile: LocalMarketOdds = existsSync(localPath)
  ? readJson(localPath, LocalMarketOdds)
  : { schemaVersion: 1, eventId, entries: [] }
const localLogged = Array.from({ length: quads.length / 4 }, (_, i) => {
  const [teamA = '', oddsA = '', teamB = '', oddsB = ''] = quads.slice(i * 4, i * 4 + 4)
  const observedAt = logged[i]?.observedAt
  return {
    stageId,
    round,
    teamA,
    teamB,
    oddsA: Number(oddsA),
    oddsB: Number(oddsB),
    retrievedAt,
    ...(observedAt ? { observedAt } : {}),
  }
})
writeJson(localPath, LocalMarketOdds, {
  ...localFile,
  entries: [
    ...localFile.entries.filter(
      (e) => !replaced.has(`${e.stageId}|${e.round}|${pair(e.teamA, e.teamB)}`),
    ),
    ...localLogged,
  ],
})

for (const entry of logged) {
  const pB = 1 - entry.pA
  console.log(
    `${entry.teamA} ${(entry.pA * 100).toFixed(1)}% vs ${entry.teamB} ${(pB * 100).toFixed(1)}%`,
  )
}
console.log(
  `${logged.length} logged in ${stageId} round ${round} (${file.entries.length - kept.length} replaced)`,
)

// This reading is a batch: build the round's bet slips from the picks not in a slip yet.
buildRoundSlips()
