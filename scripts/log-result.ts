/**
 * Records one real result by hand (manual fallback to the poller).
 * Usage:
 *   node scripts/log-result.ts <event-id> <stage-id> <round> <teamA> <teamB> <map:scoreA-scoreB>... [--forfeit <winning team>] [--source "<name>|<url>"]
 * Example:
 *   node scripts/log-result.ts pgl-major-singapore-2026 stage-1 1 heroic imperial nuke:13-9 --source "HLTV|https://www.hltv.org/matches/2400494"
 * Scores are from teamA's side. The winner and format follow from the maps (1 map = Bo1, otherwise Bo3).
 * A single map given away: <map>:W-FF or <map>:FF-W (from teamA's side), next to the maps played.
 * --forfeit: the match was awarded to that team; give only maps really played to the end, or none.
 * With either, the format comes from the event's config.
 */
import { EventConfig, type MatchFormat, MatchResult } from '../data/schemas/index.ts'
import { matchId, matchIdPrefix } from '../engine/match-id.ts'
import { swissMatchFormat } from '../engine/swiss/format.ts'
import { buildRecords } from '../engine/swiss/records.ts'
import { loadStageContext } from './lib/event-context.ts'
import { readJson, repoPath } from './lib/files.ts'
import { logResults } from './lib/log-results.ts'

const args = process.argv.slice(2)
const sourceIndex = args.indexOf('--source')
const sourceArg = sourceIndex === -1 ? undefined : args[sourceIndex + 1]
const forfeitIndex = args.indexOf('--forfeit')
const awardedTo = forfeitIndex === -1 ? undefined : args[forfeitIndex + 1]
const positional = args.slice(
  0,
  Math.min(...[sourceIndex, forfeitIndex].map((i) => (i === -1 ? args.length : i))),
)
const [eventId, stageId, roundArg, teamA, teamB, ...mapArgs] = positional

if (
  !eventId ||
  !stageId ||
  !roundArg ||
  !teamA ||
  !teamB ||
  (forfeitIndex === -1 ? mapArgs.length === 0 : awardedTo !== teamA && awardedTo !== teamB) ||
  !sourceArg
) {
  console.error(
    'Usage: node scripts/log-result.ts <event> <stage> <round> <teamA> <teamB> <map:a-b | map:W-FF>... [--forfeit <winner>] --source "<name>|<url>"',
  )
  process.exit(1)
}

const given = mapArgs.flatMap((arg) => {
  const match = /^([a-z0-9]+):(W-FF|FF-W)$/i.exec(arg)
  if (!match?.[1] || !match[2]) return []
  return [{ map: match[1], winner: match[2].toUpperCase() === 'W-FF' ? teamA : teamB }]
})
const playedArgs = mapArgs.filter((arg) => !/:(W-FF|FF-W)$/i.test(arg))
const maps = playedArgs.map((arg) => {
  const match = /^([a-z0-9]+):(\d+)-(\d+)$/.exec(arg)
  if (!match?.[1] || !match[2] || !match[3])
    throw new Error(`Bad map argument "${arg}" (use nuke:13-9)`)
  return { map: match[1], scoreA: Number(match[2]), scoreB: Number(match[3]) }
})
const config = readJson(repoPath('data/events', eventId, 'config.json'), EventConfig)
const winsA =
  maps.filter((m) => m.scoreA > m.scoreB).length + given.filter((m) => m.winner === teamA).length
const winsB = maps.length + given.length - winsA
if (!awardedTo && winsA === winsB) throw new Error(`${winsA}-${winsB} in maps decides no winner`)
// Without a single map played the match was given away, whatever was typed.
const forfeit = awardedTo !== undefined || maps.length === 0
const format =
  forfeit || given.length > 0
    ? configFormat(eventId, stageId, teamA, teamB)
    : maps.length === 1
      ? 'bo1'
      : maps.length <= 3
        ? 'bo3'
        : 'bo5'
const [sourceName, sourceUrl] = sourceArg.split('|')

const result = MatchResult.parse({
  id: matchId(matchIdPrefix(config), { stageId, round: Number(roundArg), teamA, teamB }),
  stageId,
  round: Number(roundArg),
  teamA,
  teamB,
  format,
  maps,
  ...(forfeit ? { forfeit: true } : {}),
  ...(given.length > 0 ? { forfeitedMaps: given } : {}),
  winner: awardedTo ?? (winsA > winsB ? teamA : teamB),
  source: {
    name: sourceName,
    ...(sourceUrl ? { url: sourceUrl } : {}),
    retrievedAt: new Date().toISOString().slice(0, 10),
  },
})

const outcome = logResults(eventId, stageId, [result], 'log-result (manual)')
for (const skipped of outcome.skipped) console.log(`already logged: ${skipped}`)
for (const note of outcome.held) console.log(`held back: ${note}`)
for (const logged of outcome.logged) console.log(`logged: ${logged.id} (winner ${logged.winner})`)
console.log(`snapshot: ${outcome.snapshot}`)
if (outcome.snapshotError) process.exitCode = 1

/** A Swiss match's format by the event's rules (a bracket slot's format is set when it is logged). */
function configFormat(event: string, stage: string, a: string, b: string): MatchFormat {
  if (config.stages.find((s) => s.id === stage)?.type !== 'swiss') return 'bo3'
  const { seeds, played, rules, format } = loadStageContext(event, stage).simInput
  const records = buildRecords(
    seeds,
    played.filter((m) => m.round < Number(roundArg)),
  )
  const [recordA, recordB] = [records.get(a), records.get(b)]
  if (!recordA || !recordB) throw new Error(`${a} or ${b} is not in ${stage}`)
  return swissMatchFormat(recordA, recordB, rules, format)
}
