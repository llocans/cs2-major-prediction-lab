/**
 * Safe to merge a poller PR now? Reads the page of every stage running within a day of now (one
 * Liquipedia API request each, cached) and lists matches that are live or start within
 * SOON_MINUTES (`scripts/lib/merge-window.ts`). Exit 0 when no match is live or about to start,
 * 2 when one is. Times in UTC and Riga time.
 *
 * A PR that does not touch the poller (`scripts/poll-liquipedia.ts`, `scripts/lib/`, `engine/`,
 * `.github/`) does not need this. During a live match a poller PR may still merge when it cannot
 * change what a running check logs (no change to result parsing, ratings or snapshots; tested end
 * to end; user 2026-12-01): the poller picks up main at its next check.
 *
 * Usage: node --env-file-if-exists=.env scripts/merge-window.ts <event> [--now <ISO time>]
 */
import { EventConfig, TeamRegistry } from '../data/schemas/index.ts'
import { readJson, repoPath } from './lib/files.ts'
import { getPage } from './lib/liquipedia.ts'
import { type ListedMatch, mergeWindow, SOON_MINUTES, stagesNear } from './lib/merge-window.ts'
import { parseBracketMatches, parseSwissMatches } from './lib/wikitext.ts'

const args = process.argv.slice(2)
const eventId = args[0]
const nowIndex = args.indexOf('--now')
const now = nowIndex >= 0 ? new Date(args[nowIndex + 1] ?? '') : new Date()
if (!eventId || eventId.startsWith('--') || Number.isNaN(now.getTime())) {
  console.error(
    'Usage: node --env-file-if-exists=.env scripts/merge-window.ts <event> [--now <ISO time>]',
  )
  process.exit(1)
}

const config = readJson(repoPath('data/events', eventId, 'config.json'), EventConfig)
const stages = stagesNear(config.stages, now)
// The page's short names (`100t`) as team ids where the registry knows them.
const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const byLiquipedia = new Map(
  registry.teams.flatMap((t) => (t.liquipedia ? [[t.liquipedia.toLowerCase(), t.id]] : [])),
)
const team = (name: string) => byLiquipedia.get(name.toLowerCase()) ?? name
const matches: ListedMatch[] = []
for (const stage of stages) {
  if (!stage.liquipediaPage) continue
  const page = await getPage(stage.liquipediaPage)
  const listed =
    stage.type === 'swiss' ? parseSwissMatches(page.text) : parseBracketMatches(page.text)
  for (const m of listed) {
    matches.push({
      stageId: stage.id,
      opponent1: team(m.opponent1),
      opponent2: team(m.opponent2),
      startsAt: m.startsAt,
      finished: m.finished,
    })
  }
}

const riga = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Europe/Riga',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
const line = (m: ListedMatch) =>
  `  ${m.stageId}: ${m.opponent1} vs ${m.opponent2}, kickoff ${m.startsAt} (${riga(m.startsAt ?? '')} Riga)`

const window = mergeWindow(matches, now)
if (stages.length === 0) {
  console.log(`Safe to merge: no stage of ${eventId} runs within a day of ${now.toISOString()}.`)
} else if (window.safe) {
  console.log(`Safe to merge: no match is live or starts within ${SOON_MINUTES} minutes.`)
} else {
  console.log('Not safe to merge a poller PR now (unless it cannot change what a check logs):')
  for (const m of window.live) console.log(`${line(m)}: live`)
  for (const m of window.soon) console.log(`${line(m)}: starts soon`)
}
if (window.next && !window.soon.includes(window.next))
  console.log(`Next kickoff:\n${line(window.next)}`)
process.exitCode = window.safe ? 0 : 2
