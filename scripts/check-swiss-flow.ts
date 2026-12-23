/**
 * End-to-end check of the Swiss pipeline on made-up data, in a throwaway copy of the repo: the event
 * reset to before its first match, then every Swiss stage fed round by round as Liquipedia Matchlist
 * pages through the poller's own code (applySwissPage): round start, a part-played round with a Bo3
 * in progress, the same page again, the finished round → snapshots → advance into the next stage →
 * its round 1 snapshot, until the playoffs are seeded. Each stage's round 2 is drawn differently
 * from our pairing; a round's draw is listed when the previous round ends (stage 1), when the round
 * starts (stage 2), or never before its first results (stage 3, rounds 2 and 4; round 4's page
 * then shows only finished matches). Every snapshot must still use the real draw, and draw.json must
 * hold it.
 * Never touches this checkout (see lib/temp-copy.ts).
 * Usage: node scripts/check-swiss-flow.ts [event-id]   (exit code 1 if any check fails)
 */
import { spawnSync } from 'node:child_process'
import { existsSync, globSync, readFileSync, rmSync } from 'node:fs'
import {
  EventConfig,
  EventResults,
  EventTeams,
  ModelParams,
  Snapshot,
  type SwissStage,
  TeamRegistry,
} from '../data/schemas/index.ts'
import { DEFAULT_RATING_SET, ratingSetOf } from '../engine/model-version.ts'
import { playSwissRounds } from '../engine/simulate-swiss.ts'
import { swissMatchFormat } from '../engine/swiss/format.ts'
import { pairRound } from '../engine/swiss/pairing.ts'
import { buildRecords } from '../engine/swiss/records.ts'
import { stageSeeds } from '../engine/swiss/stage-seeds.ts'
import type { Pairing, SwissMatch } from '../engine/swiss/types.ts'
import { advanceStage, isSwissStageFinished, isSwissStageSeeded } from './lib/advance.ts'
import { storedDraw } from './lib/draw-store.ts'
import { eventSpan, firstSnapshotFrom } from './lib/event-calendar.ts'
import { readJson, repoPath, writeJson } from './lib/files.ts'
import { loadEventRatingSets, loadStageVersions } from './lib/model-versions.ts'
import { applySwissPage, convertOptions } from './lib/poll-stage.ts'
import { loadPrior, loadRatings, ratingsHistoryPath } from './lib/ratings-store.ts'
import { enterTempCopy, resetEventProgress } from './lib/temp-copy.ts'

const eventId =
  process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? 'pgl-major-singapore-2026'
enterTempCopy(import.meta.filename, [eventId], 'cs2-swiss-flow-')

let failures = 0
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${what}`)
  if (!ok) failures++
}
/** Runs a step that must not throw; a throw is a failed check, and the rest is skipped. */
const step = <T>(what: string, run: () => T): T => {
  try {
    return run()
  } catch (error) {
    check(false, `${what}: ${String(error)}`)
    console.log(`${failures} check(s) failed.`)
    process.exit(1)
  }
}

resetEventProgress(eventId)
// Few simulation runs: this checks the pipeline, not the odds (about 50 pages are simulated).
const paramsPath = repoPath('data/model/params.json')
const params = readJson(paramsPath, ModelParams)
writeJson(paramsPath, ModelParams, { ...params, sim: { ...params.sim, runs: 300 } })
for (const file of globSync('data/model/archive/*.json', { cwd: repoPath() })) {
  const archived = readJson(repoPath(file), ModelParams)
  writeJson(repoPath(file), ModelParams, { ...archived, sim: { ...archived.sim, runs: 300 } })
}
const dir = repoPath('data/events', eventId)
// One stage (the second Swiss stage, or the only one) also scores a made-up older version alongside its own, as a real stage after an upgrade.
// It rates teams differently (another update step), so it has its own rating set, built here the
// way a real one is and updated by the poller next to the default set.
const ALONGSIDE = 'flow-alongside'
const { ratingStart: _start, ...freshParams } = params
writeJson(repoPath('data/model/archive', `${ALONGSIDE}.json`), ModelParams, {
  ...freshParams,
  ratingSet: ALONGSIDE,
  update: { ...params.update, k: params.update.k + 6 },
  version: ALONGSIDE,
  sim: { ...params.sim, runs: 300 },
  veto: { temperature: params.veto.temperature * 2 },
})
const configOnDisk = readJson(`${dir}/config.json`, EventConfig)
const swissIds = configOnDisk.stages.filter((s) => s.type === 'swiss').map((s) => s.id)
const UPGRADED = swissIds[1] ?? swissIds[0] ?? ''
writeJson(`${dir}/config.json`, EventConfig, {
  ...configOnDisk,
  stages: configOnDisk.stages.map((s) =>
    s.id === UPGRADED
      ? {
          ...s,
          model: {
            version: s.model?.version ?? params.version,
            alongside: [...(s.model?.alongside ?? []), ALONGSIDE],
          },
        }
      : s,
  ),
})
step('build the alongside rating set', () => {
  const build = spawnSync(
    process.execPath,
    [repoPath('scripts/build-ratings.ts'), eventId, '--model', ALONGSIDE],
    { encoding: 'utf8' },
  )
  if (build.status !== 0) throw new Error(build.stderr || build.stdout)
})
const config = readJson(`${dir}/config.json`, EventConfig)
const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const teamsNow = () => readJson(`${dir}/teams.json`, EventTeams).participants
const stageResults = (stageId: string) =>
  readJson(`${dir}/results.json`, EventResults).matches.filter((m) => m.stageId === stageId)
const swissStages = config.stages.filter((s): s is SwissStage => s.type === 'swiss')
/** The rating set the upgraded stage itself runs on. */
const mainSet = ratingSetOf(loadStageVersions(config, UPGRADED).main)
const ratingsBefore = JSON.stringify(loadRatings(mainSet).teams)

const pairKey = (p: Pairing) => [p.teamA, p.teamB].sort().join(' v ')
const samePairs = (a: readonly Pairing[], b: readonly Pairing[]) =>
  a.map(pairKey).sort().join() === b.map(pairKey).sort().join()
/** Made-up winner: the first-listed team, except in about one match in three. */
const upset = (a: string, b: string) => {
  let hash = 7
  for (const char of `${a}|${b}`) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return hash % 3 === 0
}
/** Swaps the opponents of the first two pairs whose teams share a record (no rematch in round 2). */
function swapOpponents(pairs: Pairing[], records: ReturnType<typeof buildRecords>): Pairing[] {
  const group = (id: string) => `${records.get(id)?.wins}-${records.get(id)?.losses}`
  const i = pairs.findIndex((p, k) =>
    pairs.some((q, l) => l > k && group(q.teamA) === group(p.teamA)),
  )
  const first = pairs[i]
  const j = pairs.findIndex((q, l) => l > i && first && group(q.teamA) === group(first.teamA))
  const second = pairs[j]
  if (!first || !second) throw new Error('no two pairs in one record group')
  const swapped = [...pairs]
  swapped[i] = { teamA: first.teamA, teamB: second.teamB }
  swapped[j] = { teamA: second.teamA, teamB: first.teamB }
  return swapped
}

// Liquipedia's view of a match: names, and map slots by format.
const liquipedia = (id: string) => registry.teams.find((t) => t.id === id)?.liquipedia ?? id
interface Row extends Pairing {
  round: number
  format: 'bo1' | 'bo3' | 'bo5'
  /** Absent: announced only. */
  winner?: string
  /** Bo3 with one map played. */
  live?: boolean
  /** Won by forfeit: no maps, letters as scores and "finished" left empty, as Liquipedia does. */
  forfeit?: boolean
}
const mapText = (k: number, aWonMap: boolean | undefined) => {
  if (aWonMap === undefined) return `|map${k + 1}={{Map|map=|finished=}}`
  const [t1, t2] = aWonMap ? [13, 7] : [7, 13]
  return `|map${k + 1}={{Map|map=${config.mapPool[k]?.name}|finished=true|t1t=${t1}|t1ct=0|t2t=${t2}|t2ct=0}}`
}
const matchText = (row: Row, index: number) => {
  const slots = row.format === 'bo1' ? 1 : 3
  const aWins = row.winner === row.teamA
  if (row.forfeit && row.winner) {
    const [a, b] = aWins ? ['W', 'FF'] : ['FF', 'W']
    const empty = Array.from({ length: slots }, (_, k) => `|map${k + 1}={{Map}}`).join('')
    return `|M${index + 1}={{Match|opponent1={{TeamOpponent|${liquipedia(row.teamA)}|score=${a}}}|opponent2={{TeamOpponent|${liquipedia(row.teamB)}|score=${b}}}|finished=\n${empty}\n}}`
  }
  // Bo3s go 2-1; a live Bo3 stands at 1-0 for the first team.
  const maps =
    row.live === true
      ? [true]
      : row.winner === undefined
        ? []
        : slots === 1
          ? [aWins]
          : [aWins, !aWins, aWins]
  const finished = row.winner === undefined ? '' : 'true'
  return `|M${index + 1}={{Match|opponent1={{TeamOpponent|${liquipedia(row.teamA)}}}|opponent2={{TeamOpponent|${liquipedia(row.teamB)}}}|finished=${finished}\n${Array.from(
    { length: slots },
    (_, k) => mapText(k, maps[k]),
  ).join('\n')}\n}}`
}
const page = (rows: readonly Row[]) =>
  [1, 2, 3, 4, 5]
    .map((round) => rows.filter((r) => r.round === round))
    .filter((list) => list.length > 0)
    .map(
      (list) =>
        `{{Matchlist|id=r${list[0]?.round}|matchsection=Round ${list[0]?.round}\n${list.map(matchText).join('\n')}\n}}`,
    )
    .join('\n')

for (const [index, stage] of swissStages.entries()) {
  const label = stage.name
  check(isSwissStageSeeded(eventId, stage.id), `${label}: ${stage.teamCount} teams seeded`)
  const seeds = stageSeeds(teamsNow(), stage.id)
  const rules = {
    winsToAdvance: stage.winsToAdvance,
    lossesToEliminate: stage.lossesToEliminate,
    initialPairing: stage.initialPairing,
  }
  // Round 2 is drawn differently from our pairing in every stage. When the page lists a draw:
  // the first stage's as soon as the previous round ends, the second stage's when the round starts,
  // the third stage's round 2 never before its first results (its other rounds when they start).
  const announceEarly = index === 0
  // Its round 4 is never listed either, and its part-played page shows only the finished matches:
  // the engine's pairing fills in the rest (round 4 is not redrawn, so the pairs are still right).
  const neverListed = (round: number) => index === 2 && (round === 2 || round === 4)
  const lateDraw = (round: number) =>
    neverListed(round) ? (round === 4 ? 'partly-engine' : 'real') : undefined
  const matches: SwissMatch[] = playSwissRounds({
    seeds,
    rules,
    format: stage.format,
    played: [],
    fromRound: 1,
    pairings: (round, so) => {
      const pairs = pairRound(round, seeds, so, rules)
      return round === 2 ? swapOpponents(pairs, buildRecords(seeds, so)) : pairs
    },
    play: (a, b) => (upset(a, b) ? b : a),
  })
  const rows: Row[] = matches.map((m) => {
    const records = buildRecords(
      seeds,
      matches.filter((x) => x.round < m.round),
    )
    const a = records.get(m.teamA)
    const b = records.get(m.teamB)
    if (!a || !b) throw new Error('unknown team')
    return { ...m, format: swissMatchFormat(a, b, rules, stage.format) }
  })
  // One forfeit per stage, among round 2's first results.
  const forfeited = rows.find((r) => r.round === 2)
  if (forfeited) forfeited.forfeit = true
  const convert = convertOptions(config, registry, stage.id, {
    name: 'made-up stage page',
    retrievedAt: stage.start,
  })
  // The event's first prediction is held until 20:00 UTC the day before: the checks run after it.
  const evening = firstSnapshotFrom(eventSpan(config.stages).start)
  const apply = (what: string, list: Row[], now = evening) =>
    step(`${label} ${what}`, () =>
      applySwissPage(eventId, stage.id, page(list), convert, 'check', now),
    )
  const announcedOnly = (list: Row[]) =>
    list.map(({ winner: _, live: __, forfeit: ___, ...r }) => r)
  const snapshotPairs = (round: number) => {
    const path = `${dir}/snapshots/${stage.id}-r${round}.json`
    return existsSync(path) ? readJson(path, Snapshot).matches : []
  }

  for (let round = 1; round <= 5; round++) {
    const done = rows.filter((r) => r.round < round)
    const now = rows.filter((r) => r.round === round)
    const next = rows.filter((r) => r.round === round + 1)
    const tag = `round ${round}`

    // The event's first round: no snapshot before the page lists it, nor while it pairs other teams.
    if (round === 1 && index === 0) {
      const [a, b, ...others] = announcedOnly(now)
      if (!a || !b) throw new Error('no round 1')
      const swapped = [{ ...a, teamB: b.teamB }, { ...b, teamB: a.teamB }, ...others]
      const outsider = seeds.includes('betclic-apogee') ? 'navi' : 'betclic-apogee'
      const unlisted = apply('round 1 not listed yet', [])
      const wrong = apply('round 1 with other pairs', swapped)
      check(
        unlisted.snapshot === 'waiting' && !unlisted.wrongSeeds,
        `${label} round 1 not listed yet: snapshot ${unlisted.snapshot} (expected waiting)`,
      )
      check(
        wrong.snapshot === 'waiting' && wrong.wrongSeeds && wrong.held.length === 1,
        `${label} round 1 pairs other teams than our seeds: reported, snapshot ${wrong.snapshot}`,
      )
      check(
        apply('round 1 with one wrong pair', swapped.slice(0, 1)).wrongSeeds,
        `${label} round 1 partly listed with a wrong pair: reported`,
      )
      check(
        apply('round 1 with another team', [{ ...a, teamB: outsider }, b, ...others]).wrongSeeds,
        `${label} round 1 lists a team we do not have: reported`,
      )
      const tooEarly = new Date(evening.getTime() - 60_000)
      const early = apply('round 1 listed before the last check', announcedOnly(now), tooEarly)
      check(
        early.snapshot === 'waiting' && !early.wrongSeeds,
        `${label} round 1 listed before 20:00 UTC the day before: snapshot ${early.snapshot} (expected waiting)`,
      )
      rmSync(`${dir}/draw.json`, { force: true })
    }

    // Round start: the page lists the round's pairings (unless never listed), no results yet.
    const start = apply(`${tag} start`, [
      ...done,
      ...(neverListed(round) ? [] : announcedOnly(now)),
    ])
    const expectStart =
      round === 1
        ? index === 0
          ? 'saved'
          : 'exists'
        : neverListed(round)
          ? 'waiting'
          : announceEarly
            ? 'exists'
            : 'saved'
    check(
      start.logged.length === 0 && start.snapshot === expectStart,
      `${label} ${tag} start: nothing new, snapshot ${start.snapshot} (expected ${expectStart})`,
    )

    // Part-played: half the matches finished, one Bo3 live at 1-0 (if any), the rest announced.
    const half = Math.floor(now.length / 2)
    const rest = now.slice(half)
    const liveIndex = rest.findIndex((r) => r.format === 'bo3')
    const hideRest = lateDraw(round) === 'partly-engine'
    const partRows = [
      ...done,
      ...now.slice(0, half),
      ...(hideRest
        ? []
        : rest.map((r, k) => {
            const { winner: _, ...pairing } = r
            return k === liveIndex ? { ...pairing, live: true } : pairing
          })),
    ]
    const part = apply(`${tag} part-played`, partRows)
    check(
      part.logged.length === half && part.snapshot === 'not-due',
      `${label} ${tag} part-played: ${part.logged.length}/${half} logged${liveIndex === -1 || hideRest ? '' : ', live Bo3 not logged'}, snapshot ${part.snapshot}`,
    )
    check(
      part.lastChanceSnapshot?.draw === lateDraw(round),
      `${label} ${tag} part-played: ${neverListed(round) ? `snapshot saved just before the first results (draw ${part.lastChanceSnapshot?.draw}, expected ${lateDraw(round)})` : 'no last-chance snapshot needed'}`,
    )
    const predicted = snapshotPairs(round)
    check(
      predicted.length === now.length && samePairs(predicted, now),
      `${label} ${tag}: snapshot pairs match the real draw`,
    )
    const late = existsSync(`${dir}/snapshots/${stage.id}-r${round}.json`)
      ? readJson(`${dir}/snapshots/${stage.id}-r${round}.json`, Snapshot).lateSave?.draw
      : undefined
    check(late === lateDraw(round), `${label} ${tag}: snapshot lateSave ${late ?? 'not set'}`)
    if (round > 1 && !hideRest) {
      check(
        samePairs(storedDraw(eventId, stage.id, round) ?? [], now),
        `${label} ${tag}: draw.json holds the real draw`,
      )
    }
    const again = apply(`${tag} same page again`, partRows)
    check(
      again.logged.length === 0 && again.skipped.length === done.length + half,
      `${label} ${tag} same page again: nothing new`,
    )

    // Round finished (the first stage's page also shows the next round's draw already).
    const early = announceEarly ? announcedOnly(next) : []
    const end = apply(`${tag} finished`, [...done, ...now, ...early])
    const expectEnd = round === 5 ? 'done' : announceEarly ? 'saved' : 'waiting'
    check(
      end.logged.length === now.length - half && end.snapshot === expectEnd,
      `${label} ${tag} finished: ${end.logged.length} logged, snapshot ${end.snapshot} (expected ${expectEnd})`,
    )
  }

  const stored = stageResults(stage.id)
  check(stored.length === rows.length, `${label}: ${stored.length} results stored`)
  check(
    rows.every((r) =>
      stored.some((m) => pairKey(m) === pairKey(r) && m.round === r.round && m.format === r.format),
    ),
    `${label}: rounds and formats as drawn (Bo3 for advancement and elimination matches)`,
  )
  check(
    stored.every(
      (m) => m.forfeit || (m.format === 'bo1' ? !m.decider : m.decider === m.maps.at(-1)?.map),
    ),
    `${label}: every Bo3 stores its decider (the last map slot)`,
  )
  const given = stored.filter((m) => m.forfeit)
  check(
    given.length === 1 && given[0]?.maps.length === 0 && given[0]?.winner === forfeited?.winner,
    `${label}: the forfeited match is a result without maps, won by ${given[0]?.winner}`,
  )
  check(isSwissStageFinished(eventId, stage.id), `${label}: finished`)
  if (stage.id === UPGRADED) {
    const alongsideMissing = [1, 2, 3, 4, 5].filter(
      (r) => !existsSync(`${dir}/snapshots/alongside/${ALONGSIDE}/${stage.id}-r${r}.json`),
    )
    check(
      alongsideMissing.length === 0,
      `${label}: alongside snapshots for rounds 1-5${alongsideMissing.length ? ` (missing ${alongsideMissing.join(', ')})` : ''}`,
    )
  }
  const missing = [1, 2, 3, 4, 5].filter(
    (r) => !existsSync(`${dir}/snapshots/${stage.id}-r${r}.json`),
  )
  check(
    missing.length === 0,
    `${label}: snapshots for rounds 1-5${missing.length ? ` (missing ${missing.join()})` : ''}`,
  )

  // Advance: done by the last page above, like the poller.
  const nextStage = config.stages.find((s) => s.id === stage.advanceTo)
  if (!nextStage) continue
  const winners = buildRecords(seeds, matches)
  const advanced = [...winners.values()]
    .filter((r) => r.wins >= stage.winsToAdvance)
    .map((r) => r.teamId)
  const nextSeeds = stageSeeds(teamsNow(), nextStage.id)
  const invited = teamsNow()
    .filter((p) => p.entryStage === nextStage.id)
    .map((p) => p.teamId)
  const size = nextStage.type === 'swiss' ? nextStage.teamCount : nextStage.bracket.length * 2
  check(
    nextSeeds.length === size &&
      nextSeeds.slice(invited.length).sort().join() === advanced.sort().join() &&
      nextSeeds.slice(0, invited.length).sort().join() === invited.sort().join(),
    invited.length > 0
      ? `${nextStage.name}: invited teams seeds 1-${invited.length}, the ${advanced.length} that advanced after them`
      : `${nextStage.name}: seeded with the ${advanced.length} that advanced`,
  )
  check(
    existsSync(`${dir}/snapshots/${nextStage.id}-r1.json`),
    `${nextStage.name}: first-round snapshot saved on advance`,
  )
  if (nextStage.id === UPGRADED) {
    const alongside = `${dir}/snapshots/alongside/${ALONGSIDE}/${nextStage.id}-r1.json`
    check(
      existsSync(alongside) && readJson(alongside, Snapshot).modelVersion === ALONGSIDE,
      `${nextStage.name}: the alongside version's first-round snapshot saved too`,
    )
  }
  check(
    advanceStage(eventId, stage.id).status === 'already',
    `${label}: advancing again does nothing`,
  )
  if (nextStage.type === 'swiss') {
    const status = readFileSync(`${dir}/status.md`, 'utf8')
    check(
      status.includes(`${nextStage.name}, round 1 next`),
      `status.md moved on to ${nextStage.name}`,
    )
  }
}

check(
  JSON.stringify(loadRatings(mainSet).teams) !== ratingsBefore,
  'ratings updated from the results',
)
const allLogged = readJson(`${dir}/results.json`, EventResults).matches
const setRatings = loadRatings(ALONGSIDE)
check(
  setRatings.applied?.join() === allLogged.map((m) => m.id).join(),
  `alongside rating set applied all ${allLogged.length} results in order`,
)
check(
  JSON.stringify(setRatings.teams) !== JSON.stringify(loadPrior(ALONGSIDE).teams) &&
    JSON.stringify(setRatings.teams) !== JSON.stringify(loadRatings(mainSet).teams),
  "alongside rating set moved from its prior and differs from the stage's own set",
)
const alongsideSnapshot = readJson(
  `${dir}/snapshots/alongside/${ALONGSIDE}/${UPGRADED}-r5.json`,
  Snapshot,
)
check(
  existsSync(ratingsHistoryPath(alongsideSnapshot.ratingsAsOf, ALONGSIDE)),
  "alongside snapshots read the alongside set's ratings",
)
// Every rating set the event's config uses (a released version's own set too) took every result,
// and every Swiss stage saved round 1 snapshots for each version it scores alongside.
for (const [set] of loadEventRatingSets(readJson(`${dir}/config.json`, EventConfig))) {
  if (set === DEFAULT_RATING_SET) continue
  check(
    loadRatings(set).applied?.join() === allLogged.map((m) => m.id).join(),
    `rating set ${set} applied all ${allLogged.length} results in order`,
  )
}
for (const stage of swissStages) {
  for (const version of stage.model?.alongside ?? []) {
    check(
      existsSync(`${dir}/snapshots/alongside/${version}/${stage.id}-r1.json`),
      `${stage.name}: round 1 snapshot of ${version} (scored alongside)`,
    )
  }
}
console.log(failures === 0 ? 'All Swiss flow checks passed.' : `${failures} check(s) failed.`)
process.exit(failures === 0 ? 0 : 1)
