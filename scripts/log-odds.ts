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
 * Afterwards the round's bet slips are built (`lib/round-slips.ts`) when the stage's `marketRule`
 * has a slips rule.
 */
import { EventConfig, TeamRegistry } from '../data/schemas/index.ts'
import { readJson, repoPath } from './lib/files.ts'
import { getPage } from './lib/liquipedia.ts'
import { roundKickoffs } from './lib/liquipedia-results.ts'
import { pairKey } from './lib/market-odds.ts'
import { convertOptions } from './lib/poll-stage.ts'
import { buildSlipsFor, logRoundOdds, readOddsFile, syncKickoffs } from './lib/round-odds.ts'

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
const ref = { eventId, stageId, round }

/** Each pair's kickoff from the stage's Liquipedia page, keyed by pair (never the bookmaker's). */
async function liquipediaKickoffs(): Promise<Map<string, string>> {
  if (!stage?.liquipediaPage) {
    console.warn(`${stageId} has no liquipediaPage in config.json: no kickoffs`)
    return new Map()
  }
  const page = await getPage(stage.liquipediaPage)
  const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
  const { resolveTeam } = convertOptions(config, registry, stage.id, {
    name: page.title,
    retrievedAt: '',
  })
  return roundKickoffs(page.text, stage.type, round, resolveTeam)
}

if (kickoffsOnly) {
  const kickoffs = await liquipediaKickoffs()
  for (const e of readOddsFile(eventId).entries) {
    if (e.stageId !== stageId || e.round !== round) continue
    if (!kickoffs.has(pairKey(e.teamA, e.teamB))) {
      console.warn(`${e.teamA} vs ${e.teamB}: no kickoff on Liquipedia yet`)
    }
  }
  const changes = syncKickoffs(ref, kickoffs)
  for (const change of changes) console.log(change)
  console.log(`${changes.length} kickoff(s) updated in ${stageId} round ${round}`)
  if (changes.length > 0) buildSlipsFor(ref)
  process.exit(0)
}

const [sourceName, sourceUrl] = (source.value ?? '').split('|')
const { logged, replaced } = logRoundOdds(ref, {
  prices: Array.from({ length: quads.length / 4 }, (_, i) => {
    const [teamA = '', oddsA = '', teamB = '', oddsB = ''] = quads.slice(i * 4, i * 4 + 4)
    return { teamA, teamB, oddsA: Number(oddsA), oddsB: Number(oddsB) }
  }),
  source: { name: sourceName ?? '', ...(sourceUrl ? { url: sourceUrl } : {}) },
  // Odds read on an earlier day get no kickoff check: they never go into a slip.
  kickoffs: date.value ? new Map() : await liquipediaKickoffs(),
  now: new Date(),
  ...(date.value ? { date: date.value } : {}),
})
for (const e of logged) {
  if (stage.marketRule?.slips && !date.value && !e.startsAt) {
    console.warn(
      `${e.teamA} vs ${e.teamB}: no kickoff on Liquipedia yet, so no bet slip for it until --kickoffs finds one`,
    )
  }
  const pB = 1 - e.pA
  console.log(`${e.teamA} ${(e.pA * 100).toFixed(1)}% vs ${e.teamB} ${(pB * 100).toFixed(1)}%`)
}
console.log(`${logged.length} logged in ${stageId} round ${round} (${replaced} replaced)`)

// This reading is a batch: build the round's bet slips from the picks not in a slip yet.
buildSlipsFor(ref)
