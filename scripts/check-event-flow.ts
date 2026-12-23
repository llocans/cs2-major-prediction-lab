/**
 * End-to-end check of the event check itself (docs/event-blueprint.md) on made-up pages, in a
 * throwaway copy of the repo: PGL Bucharest through its last two weeks with a replaced player, an
 * open place, a stand-in on the last evening, sources that fail and seeds that arrive with Valve's
 * list. Writes nothing here and uses no network.
 * Usage: node scripts/check-event-flow.ts   (exit code 1 if any check fails)
 */
import { existsSync, rmSync } from 'node:fs'
import {
  type EventCheck,
  EventConfig,
  EventTeams,
  Modifiers,
  TeamRegistry,
} from '../data/schemas/index.ts'
import { pairRound } from '../engine/swiss/pairing.ts'
import { stageSeeds } from '../engine/swiss/stage-seeds.ts'
import { afterOtherEvents, checkEvent, type Sources } from './lib/check-event.ts'
import { eventSpan } from './lib/event-calendar.ts'
import { eventDir } from './lib/event-dir.ts'
import { hasPlaceholderSeeds, PLACEHOLDER } from './lib/event-seeding.ts'
import { readJson, repoPath, writeJson } from './lib/files.ts'
import { startBlockers } from './lib/start-check.ts'
import { enterTempCopy } from './lib/temp-copy.ts'
import { validateAllData } from './lib/validate-data.ts'

const EVENT = 'pgl-bucharest-2027'
enterTempCopy(import.meta.filename, [], 'cs2-event-flow-')

let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${what}`)
  if (!ok) failures++
}

const dir = eventDir(EVENT)
const config = readJson(`${dir}/config.json`, EventConfig)
const span = eventSpan(config.stages)
const stage = config.stages[0]
if (stage?.type !== 'swiss' || !stage.liquipediaPage) throw new Error('no Swiss stage')
const eventPage = stage.liquipediaPage
const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const teamsFile = () => readJson(`${dir}/teams.json`, EventTeams)
const modifiersFile = repoPath('data/model/modifiers.json')
writeJson(modifiersFile, Modifiers, { schemaVersion: 1, modifiers: [] })
rmSync(`${dir}/check.json`, { force: true })

// Every team starts with the five a, b, c, d, e that earned its rating.
const field = teamsFile().participants.map((p) => {
  const team = registry.teams.find((t) => t.id === p.teamId)
  if (!team) throw new Error(`${p.teamId} not in the registry`)
  return { id: p.teamId, team, title: team.liquipediaPage ?? team.name }
})
const five = (id: string) => ['a', 'b', 'c', 'd', 'e'].map((letter) => `${letter}-${id}`)
/** Today's lineup on the event page; '' is an open place. */
const lineup = new Map(field.map(({ id }) => [id, five(id)]))
/** Stand-ins on the team pages. */
const standIn = new Map<string, string>()
const broken = new Set<string>()
let listPublished = false
let dates = { ...span }
let roundOne: string[] = []
/** The team whose file in Valve's newest list has no match that counts. */
let emptyFile = ''

const person = (id: string) => `{{Person|${id}}}`
const eventText = () => `{{Infobox league|name=x|sdate=${dates.start}|edate=${dates.end}}}
{{TeamParticipants|${field
  .map(
    ({ id, title }) =>
      `\n|{{Opponent|${title}|players={{Persons|${(lineup.get(id) ?? []).map(person).join('|')}|{{Person|role=coach|coach-${id}}}|{{Person|reserve-${id}|status=sub}}}}}}`,
  )
  .join('')}}}
{{Matchlist|id=r1|matchsection=Round 1\n${roundOne.join('\n')}\n}}`
const squadText = (id: string) =>
  `{{Squad|status=active|${five(id)
    .map((player) => `{{Person|id=${player}|joindate=2026-01-01}}`)
    .join('|')}}}${
    standIn.has(id)
      ? `{{Stand-ins table|{{Stand-in|id=${standIn.get(id)}|tournament=[[${eventPage}|x]]}}}}`
      : ''
  }`
const detailsText = (id: string) =>
  Array.from(
    { length: 10 },
    () => `| 1 | 1 | 2026-11-30 | Other | W | | | | | | | ${five(id).join(', ')} |`,
  ).join('\n')

const fail = (what: string) => {
  if (broken.has(what)) throw new Error(`${what} does not answer`)
}
const sources: Sources = {
  page: async (title) => {
    fail(title)
    const known = field.find((t) => t.title === title)
    if (!known && title !== eventPage) throw new Error(`unknown page ${title}`)
    const text = known ? squadText(known.id) : eventText()
    return { title, revid: 1, timestamp: '', text }
  },
  standingsDates: () => {
    fail('valve')
    return ['2026_12_07', ...(listPublished ? ['2027_01_04'] : [])]
  },
  standings: () =>
    field.map(({ id, team }, i) => ({
      rank: i + 1,
      points: 1900 - i,
      name: team.vrsName ?? team.name,
      details: id,
    })),
  details: (_, row) => (row.details === emptyFile ? '' : detailsText(row.details)),
  seed: () => {
    const teams = teamsFile()
    writeJson(`${dir}/teams.json`, EventTeams, {
      ...teams,
      source: [{ name: "Valve's list", retrievedAt: '2027-01-04' }],
    })
  },
}

const at = (daysBefore: number, hour: number) =>
  new Date(Date.parse(span.start) - daysBefore * 86_400_000 + hour * 3_600_000)
const run = async (when: Date) => (await checkEvent(EVENT, when, sources)).report
const points = (when: Date) => {
  const today = when.toISOString().slice(0, 10)
  return readJson(modifiersFile, Modifiers)
    .modifiers.filter((m) => m.createdAt <= today && today <= m.expires)
    .map((m) => `${m.teamId} ${m.delta}`)
    .sort()
    .join(', ')
}
const failed = (report: EventCheck) => report.sources.filter((s) => s.error).length
const [one, two, three, four] = field.map(({ id }) => id)
if (!one || !two || !three || !four) throw new Error('fewer than four teams')

// 14 days before: stand-in seeds, nothing changed.
const teams = teamsFile()
writeJson(`${dir}/teams.json`, EventTeams, {
  ...teams,
  source: [{ name: `${PLACEHOLDER}: older list`, retrievedAt: '2026-12-22' }],
})
let report = await run(at(14, 6))
check(
  failed(report) === 0 && report.problems.length === 0 && points(at(14, 6)) === '',
  `all well, no adjustment ${report.problems.join('; ')}`,
)
check(
  report.notes.some((n) => n.includes('stand-ins')) && hasPlaceholderSeeds(teamsFile()),
  'stand-in seeds are named and stay until the list is out',
)

// The list is out: seeded. One player replaced: noted, no points. Two places open: -10.
listPublished = true
lineup.set(one, [...five(one).slice(0, 4), 'new-player'])
lineup.set(two, [...five(two).slice(0, 3), '', ''])
report = await run(at(13, 6))
check(!hasPlaceholderSeeds(teamsFile()), "seeded once Valve's list is out")
check(points(at(13, 6)) === `${two} -10`, `one replaced 0, two open -10: ${points(at(13, 6))}`)
check(
  report.lineups.find((l) => l.teamId === one)?.joined.join() === 'new-player' &&
    report.lineups.find((l) => l.teamId === two)?.open === 2,
  'the replaced player and the open places are in the report',
)

// The start check: not 13 days before, nor on an old check; 7 days before on a fresh one it may.
const blocked = (when: Date) =>
  startBlockers(span.start, teamsFile(), report, when).map((b) => b.split(':')[0])
check(blocked(at(13, 7)).join() === 'too early', `no start 13 days before: ${blocked(at(13, 7))}`)
check(blocked(at(7, 7)).join().includes('hours old'), 'no start on a check from days ago')
report = await run(at(7, 6))
check(blocked(at(7, 7)).length === 0, `may start 7 days before ${blocked(at(7, 7))}`)

// Every Liquipedia page fails: everything stays as last known, and it is reported.
const known = JSON.stringify(readJson(modifiersFile, Modifiers))
for (const { title } of field) broken.add(title)
broken.add(eventPage)
report = await run(at(5, 6))
check(
  failed(report) === field.length + 1 &&
    JSON.stringify(readJson(modifiersFile, Modifiers)) === known &&
    report.lineups.every((l) => l.readOn < at(5, 6).toISOString().slice(0, 10)),
  'Liquipedia down: reported, last known lineups and adjustments stay, with their own date',
)
check(blocked(at(5, 7)).length === field.length + 1, 'no start while a source fails')
broken.clear()

// Valve down on the last evening, and a stand-in named: still seen, against the fives read before.
broken.add('valve')
lineup.set(three, [...five(three).slice(0, 4), 'late-one'])
standIn.set(three, 'late-one')
lineup.set(two, [...five(two)])
report = await run(at(1, 18))
check(
  failed(report) === 1 && points(at(1, 18)) === `${three} -25`,
  `stand-in on the last evening -25, a team back to its five 0, with Valve down: ${points(at(1, 18))}`,
)
broken.clear()

// The event page empties that lineup and Valve's file has no matches that count: the team page's
// stand-in and the fives read before still give the same.
lineup.set(three, [])
emptyFile = three
report = await run(at(1, 19))
check(
  points(at(1, 19)) === `${three} -25` && report.problems.length === 0,
  `the same from the team page and the fives read before: ${points(at(1, 19))}`,
)
emptyFile = ''

// Another event the team plays first: this event's adjustment waits until it is over.
const otherDir = repoPath('data/drafts/made-up-before')
const shift = (day: string, days: number) =>
  new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10)
writeJson(`${otherDir}/config.json`, EventConfig, {
  ...config,
  id: 'made-up-before',
  stages: config.stages.map((s) => ({ ...s, start: shift(s.start, -9), end: shift(s.start, -5) })),
})
writeJson(`${otherDir}/teams.json`, EventTeams, { ...teamsFile(), eventId: 'made-up-before' })
const other = (day: string) => afterOtherEvents(EVENT, three, span, day)
check(
  other(shift(span.start, -8)) === shift(span.start, -4) &&
    other(shift(span.start, -2)) === shift(span.start, -2),
  'a team still at another event: its adjustment here starts the day after',
)
rmSync(otherDir, { recursive: true })

// Mid-event the regular returns: results so far keep the adjustment they were judged with.
lineup.set(three, five(three))
standIn.clear()
await run(at(-2, 6))
check(
  points(at(-2, 6)) === '' && points(at(-1, 12)) === `${three} -25`,
  'the regular is back during the event: the adjustment ends, earlier days keep it',
)

// Wrong dates, a team we do not have, round 1 that our seeds do not give.
dates = { start: '2027-01-18', end: span.end }
const seeds = stageSeeds(teamsFile().participants, stage.id)
const pairs = pairRound(1, seeds, [], stage)
const [p, r] = pairs
if (!p || !r) throw new Error('no round 1')
const match = (a: string, b: string, i: number) => {
  const name = (id: string) => registry.teams.find((t) => t.id === id)?.liquipedia ?? id
  return `|M${i}={{Match|opponent1={{TeamOpponent|${name(a)}}}|opponent2={{TeamOpponent|${name(b)}}}|finished=\n|map1={{Map|map=|finished=}}\n}}`
}
roundOne = [match(p.teamA, r.teamB, 1), match(r.teamA, p.teamB, 2)]
const swapped = field[3]
if (swapped) swapped.title = 'Some Other Team'
broken.add('Some Other Team')
report = await run(at(2, 6))
check(
  report.problems.some((x) => x.includes('2027-01-18')),
  'another start date is reported',
)
check(
  report.problems.some((x) => x.includes('Some Other Team')) &&
    report.problems.some((x) => x.startsWith(`${four} is not on the event page`)),
  'a replaced team is reported',
)
check(
  report.problems.filter((x) => x.startsWith('round 1 on the page')).length === 2,
  `round 1 with other pairs is reported (${report.problems.length} problems)`,
)
const { problems } = validateAllData()
check(problems.length === 0 && existsSync(`${dir}/check.json`), `all data valid ${problems.join()}`)
check(
  blocked(at(2, 7)).length === report.problems.length + failed(report),
  'no start with something to fix',
)
console.log(failures === 0 ? 'All checks passed.' : `${failures} check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
