/**
 * Poller (launchd, no Claude usage): reads the current stage page from the Liquipedia API, logs new
 * results through the shared pipeline, and saves the pre-round snapshot as soon as a round can start.
 * When a Swiss stage finishes, it seeds the advancing teams into the next stage and saves that
 * stage's round 1 snapshot.
 * Usage: node --env-file-if-exists=.env scripts/poll-liquipedia.ts <event-id> [stage-id] [--commit]
 * Without a stage id it picks the first unfinished, fully seeded Swiss stage whose dates (±1 day)
 * contain today, or that ended up to a week ago and is still unfinished (flagged in the status);
 * failing that, the seeded playoffs on the same terms until the final is decided; or exits quietly
 * (scripts/lib/pick-stage.ts).
 * With --commit it validates all data and commits + pushes data changes to main when something new
 * was logged, a snapshot was saved, or teams advanced; or status.md alone when its stage, results,
 * next matches or model version changed (a merged prediction change), never for simulation noise.
 */
import { existsSync, readFileSync } from 'node:fs'
import {
  EventConfig,
  type PlayoffStage,
  type SwissStage,
  TeamRegistry,
} from '../data/schemas/index.ts'
import { roundCount } from '../engine/playoffs/bracket.ts'
import { realBracket } from '../engine/playoffs/simulate-playoffs.ts'
import { currentPlayoffRound } from '../engine/predict-playoffs.ts'
import { stageSeeds } from '../engine/swiss/stage-seeds.ts'
import { isSwissStageFinished, isSwissStageSeeded } from './lib/advance.ts'
import { collectPrematchOdds } from './lib/collect-prematch.ts'
import { isPlayoffStageSeeded, loadEventData } from './lib/event-context.ts'
import { readJson, repoPath } from './lib/files.ts'
import { commitData, committedText } from './lib/git.ts'
import { historyViolations } from './lib/history-guard.ts'
import { getPage } from './lib/liquipedia.ts'
import { readBracketPage, roundKickoffs } from './lib/liquipedia-results.ts'
import {
  appendChangelog,
  ensureRoundSnapshot,
  type LogOutcome,
  logResults,
} from './lib/log-results.ts'
import { collectClosingOdds, isOddsWindow, oddsPapiKey } from './lib/oddspapi.ts'
import { isLate, pickStage as pickStageFor } from './lib/pick-stage.ts'
import {
  type AdvanceStep,
  advanceAndSnapshot,
  applySwissPage,
  convertOptions,
} from './lib/poll-stage.ts'
import { ensureStageTags, eventTagPrefix } from './lib/stage-tags.ts'
import { statusNeedsCommit } from './lib/status.ts'
import { writeSyncStatus } from './lib/sync-status.ts'
import { validateAllData } from './lib/validate-data.ts'

const args = process.argv.slice(2)
const shouldCommit = args.includes('--commit')
const [eventId, stageArg] = args.filter((arg) => !arg.startsWith('--'))
if (!eventId) {
  console.error('Usage: node scripts/poll-liquipedia.ts <event-id> [stage-id] [--commit]')
  process.exit(1)
}

const log = (message: string) => console.log(`${new Date().toISOString()} ${message}`)
const changes: string[] = []
/** Results held back this run (e.g. a match whose maps don't fit its format yet), for the status. */
const heldBack: string[] = []
/** Market-odds notes this run (unmatched teams, a failed call), for the status. */
const oddsNotes: string[] = []
/** Reads a round's kickoffs from the stage page this run polled. */
let kickoffsOf: ((round: number) => Map<string, string>) | undefined
/** Stage tags that could not be set this run, for the status. */
const tagNotes: string[] = []
/** A stage polled after its dates because results are still missing, for the status. */
const lateNotes: string[] = []

/** Reports a stage that just finished and moved its teams on (see advanceAndSnapshot). */
function reportAdvance(stageId: string, step: AdvanceStep): void {
  if (step.advance.status !== 'advanced') return
  const { teams, nextStageId } = step.advance
  log(`${stageId} finished: ${teams.join(', ')} advance to ${nextStageId}`)
  log(`${nextStageId} round 1 snapshot ${step.snapshot}`)
  changes.push(`${stageName(stageId)} finished, 8 teams moved to ${stageName(nextStageId)}`)
}

const config = readJson(repoPath('data/events', eventId, 'config.json'), EventConfig)
const stageName = (id: string) => config.stages.find((s) => s.id === id)?.name ?? id
const today = new Date().toISOString().slice(0, 10)

// Late-run guardrail: a run can start late (a Mac waking up, a dropped schedule), so only act on a
// stage within its dates (±1 day), or up to LATE_DAYS after them while it is unfinished
// (scripts/lib/pick-stage.ts).
let stage: SwissStage | PlayoffStage | undefined
let revid: number | undefined
try {
  // Inside the try: advancing a stage or reading the playoff bracket can fail too, and every failure
  // must reach the status file.
  stage = pickStage()
  if (stage && isLate(stage, today)) {
    const note = `${stage.name} polled after its dates (ended ${stage.end}): results still missing`
    log(note)
    lateNotes.push(note)
  }
  if (stage?.liquipediaPage) {
    revid = await poll(stage, stage.liquipediaPage)
  } else {
    log(`${eventId}: no unfinished stage to poll on ${today}, nothing to do`)
  }
  // A merged prediction change or a reordered draw rewrites status.md without a new result: commit
  // it on its own when what it says changed, not for simulation noise.
  if (changes.length === 0) refreshStatus()
  // Results first, in their own commit: the market-odds steps can never delay or block them.
  commitIfChanged(changes)
  if (shouldCommit) tagStageStarts()
  if (stage) commitIfChanged(await collectOddsBefore(stage))
  commitIfChanged(await collectMarketOdds())
} catch (error) {
  // Record the failure for the site's freshness bar, then fail loudly for launchd's log.
  writeSyncStatus({
    eventId,
    outcome: 'error',
    ...(stage ? { stageId: stage.id } : {}),
    message: String(error).slice(0, 300),
  })
  throw error
}
writeSyncStatus(
  {
    eventId,
    outcome: stage ? 'checked' : 'idle',
    ...(stage ? { stageId: stage.id } : {}),
    ...(revid !== undefined ? { liquipediaRevid: revid } : {}),
    ...statusMessage(),
  },
  changes.length > 0 ? changes.join('; ') : undefined,
)

/** The stage to poll today (`scripts/lib/pick-stage.ts`), with this event's real state. */
function pickStage(): SwissStage | PlayoffStage | undefined {
  const id = eventId as string
  return pickStageFor(config.stages, today, stageArg, {
    isSwissFinished: (stageId) => isSwissStageFinished(id, stageId),
    advance: (stageId) => reportAdvance(stageId, advanceAndSnapshot(id, stageId)),
    isSwissSeeded: (stageId) => isSwissStageSeeded(id, stageId),
    isPlayoffOpen: (stage) => isPlayoffStageOpen(id, stage),
  })
}

/** Reads one stage page and logs what is new. Returns the Liquipedia revision that was read. */
async function poll(current: SwissStage | PlayoffStage, pageTitle: string): Promise<number> {
  const stageId = current.id
  const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
  const page = await getPage(pageTitle)
  const convert = convertOptions(config, registry, stageId, {
    name: `Liquipedia: ${page.title} (rev ${page.revid})`,
    url: `https://liquipedia.net/counterstrike/${page.title.replaceAll(' ', '_')}`,
    retrievedAt: today,
    license: 'CC-BY-SA 3.0',
  })

  kickoffsOf = (round) => roundKickoffs(page.text, current.type, round, convert.resolveTeam)

  if (current.type === 'single-elimination') {
    const { results, skipped } = readBracketPage(page.text, convert)
    for (const note of skipped) log(`${stageId}: skipped ${note}`)
    heldBack.push(...skipped)
    const outcome = logResults(eventId as string, stageId, results, 'poll-liquipedia')
    const snapshot =
      outcome.logged.length > 0 ? outcome.snapshot : ensureRoundSnapshot(eventId as string, stageId)
    report(current, page.revid, outcome, snapshot)
    return page.revid
  }

  const outcome = applySwissPage(eventId as string, stageId, page.text, convert, 'poll-liquipedia')
  report(current, page.revid, outcome, outcome.snapshot)
  // Fails the run at its end, so GitHub mails the owner: only a person can fix the seeds.
  if (outcome.wrongSeeds) process.exitCode = 1
  if (outcome.drawSaved !== undefined) {
    log(`${stageId}: round ${outcome.drawSaved} draw stored`)
    changes.push(`${current.name} round ${outcome.drawSaved} draw`)
  }
  reportAdvance(stageId, outcome.next)
  return page.revid
}

function report(
  current: SwissStage | PlayoffStage,
  revid: number,
  outcome: LogOutcome,
  snapshot: LogOutcome['snapshot'],
): void {
  log(
    `${current.id} rev ${revid}: ${outcome.logged.length} new, ${outcome.skipped.length} known, snapshot ${snapshot}`,
  )
  if (outcome.snapshotError) {
    // The results are committed all the same; the run fails at its end, so GitHub mails the owner.
    process.exitCode = 1
    heldBack.push(`${current.name}: no prediction (${outcome.snapshotError.slice(0, 120)})`)
  }
  for (const note of outcome.held) log(`${current.id}: held back ${note}`)
  heldBack.push(...outcome.held)
  const n = outcome.logged.length
  if (n > 0) changes.push(`${n} new result${n === 1 ? '' : 's'} in ${current.name}`)
  const d = outcome.deciders.length
  if (d > 0)
    changes.push(`decider map added to ${d} result${d === 1 ? '' : 's'} in ${current.name}`)
  if (snapshot === 'saved') changes.push(`next-round prediction saved for ${current.name}`)
  if (outcome.lastChanceSnapshot) {
    const guessed = outcome.lastChanceSnapshot.draw === 'real' ? '' : ' (draw partly guessed)'
    changes.push(`${current.name} prediction saved just before its round's first results${guessed}`)
  }
}

function statusMessage(): { message?: string } {
  const parts = [
    ...(heldBack.length > 0 ? [`Held back: ${heldBack.join('; ')}`] : []),
    ...lateNotes,
    ...tagNotes,
    // Last: the longest ones, and only a benchmark.
    ...oddsNotes,
  ]
  return parts.length > 0 ? { message: parts.join('; ').slice(0, 300) } : {}
}

/**
 * Odds for the current round before its matches, with its bet slips (a benchmark only;
 * `scripts/lib/collect-prematch.ts` decides when). A failure or a missing price goes to the status
 * message and never fails the check.
 */
async function collectOddsBefore(current: SwissStage | PlayoffStage): Promise<string[]> {
  if (!kickoffsOf || !current.marketRule) return []
  if (!oddsPapiKey()) {
    oddsNotes.push('odds: ODDSPAPI_KEY not set')
    return []
  }
  try {
    const { changes: read, notes } = await collectPrematchOdds(
      eventId as string,
      current,
      kickoffsOf,
    )
    for (const note of notes) log(note)
    oddsNotes.push(...notes)
    if (read.length > 0) {
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
      appendChangelog(`- ${stamp} UTC · poll-liquipedia · ${read.join('; ')}`)
    }
    return read
  } catch (error) {
    log(`pre-match odds failed: ${String(error)}`)
    oddsNotes.push(`pre-match odds failed: ${String(error).slice(0, 120)}`)
    return []
  }
}

/**
 * Closing-line market odds for newly logged results (a benchmark only), every second hour. A failure
 * here never fails the check: it is logged and shown in the status message, and the next window
 * tries again.
 */
async function collectMarketOdds(): Promise<string[]> {
  if (!isOddsWindow(new Date())) return []
  try {
    const odds = await collectClosingOdds(eventId as string, today)
    for (const note of odds.notes) log(note)
    oddsNotes.push(...odds.notes)
    if (odds.added > 0) {
      const what = `market odds for ${odds.added} match${odds.added === 1 ? '' : 'es'}`
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
      appendChangelog(`- ${stamp} UTC · poll-liquipedia · ${what} (OddsPapi closing line)`)
      return [what]
    }
  } catch (error) {
    log(`market odds failed: ${String(error)}`)
    oddsNotes.push(`market odds failed: ${String(error).slice(0, 120)}`)
  }
  return []
}

/** Adds a status-only change when status.md now says something its committed copy does not. */
function refreshStatus(): void {
  const path = `data/events/${eventId}/status.md`
  if (!existsSync(repoPath(path))) return
  if (!statusNeedsCommit(committedText(path), readFileSync(repoPath(path), 'utf8'))) return
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
  appendChangelog(`- ${stamp} UTC · poll-liquipedia · status.md refreshed (predictions changed)`)
  changes.push('status refreshed')
}

/** Seeded and the final not decided yet. */
function isPlayoffStageOpen(id: string, playoffs: PlayoffStage): boolean {
  const event = loadEventData(id)
  if (!isPlayoffStageSeeded(event, playoffs)) return false
  const seeds = stageSeeds(event.teams.participants, playoffs.id)
  const played = event.results.matches.filter((m) => m.stageId === playoffs.id)
  const bracket = realBracket(seeds, playoffs, played)
  return currentPlayoffRound(bracket, roundCount(playoffs)) <= roundCount(playoffs)
}

function commitIfChanged(changes: readonly string[]): void {
  if (!shouldCommit || changes.length === 0) return
  const { problems } = validateAllData()
  if (problems.length > 0) {
    log(`NOT committing: validation failed\n${problems.join('\n')}`)
    process.exit(1)
  }
  const broken = historyViolations('HEAD')
  if (broken.length > 0) {
    log(`NOT committing: a saved snapshot or a result would be lost\n${broken.join('\n')}`)
    process.exit(1)
  }
  const commit = commitData(`data: ${changes.join('; ')} (poller)`)
  if (commit.status === 'committed') {
    log(
      `committed ${commit.sha}${commit.pushed ? ' and pushed' : `; push failed: ${commit.pushError}`}`,
    )
    // In the cloud the runner is thrown away, so an unpushed commit is lost: fail the run loudly.
    if (!commit.pushed) process.exitCode = 1
  } else {
    log(`commit ${commit.status}${commit.status === 'skipped' ? `: ${commit.reason}` : ''}`)
  }
}

/**
 * Golden rule 7: sets any missing `<stage>-start` tag (with the event's prefix) on the commit that
 * seeded the stage (`scripts/lib/stage-tags.ts`). Runs every check, so a failed tag is retried by the next one; a
 * failure goes to the status and fails the run, and never touches the data already pushed.
 */
function tagStageStarts(): void {
  const prefix = eventTagPrefix(config)
  for (const outcome of ensureStageTags(eventId as string, config.stages, undefined, prefix)) {
    if (outcome.status === 'tagged') log(`tag ${outcome.tag} set on ${outcome.sha.slice(0, 7)}`)
    if (outcome.status === 'failed') {
      log(`tag ${outcome.tag} failed: ${outcome.error}`)
      tagNotes.push(`tag ${outcome.tag} not set yet`)
      process.exitCode = 1
    }
  }
}
