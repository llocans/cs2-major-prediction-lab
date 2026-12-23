/**
 * The automatic check of every event that is near (docs/event-blueprint.md): lineups, dates, teams,
 * round 1 and, for a draft, its seeds, from Liquipedia's API and Valve's repository. Writes the
 * lineup adjustments (data/model/modifiers.json), changed rosters and the event's check.json. Never
 * touches code, params, results or saved predictions.
 * Usage: node --env-file-if-exists=.env scripts/event-check.ts [<event-id>] [--due] [--starter] [--commit]
 *   --due      only events whose next check in the calendar has not run yet (lib/event-calendar.ts)
 *   --starter  with --due: leaves a check to the poll chain for its first 2 hours, while one runs
 *   --commit   validates all data, then commits and pushes it to main
 * Exit code 1 when a source failed or something needs fixing, so GitHub emails the owner.
 */
import { existsSync, globSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { EventCheck, EventConfig } from '../data/schemas/index.ts'
import { checkEvent } from './lib/check-event.ts'
import { daysTo, eventSpan, lastDueCheck, TWICE_FROM_DAYS } from './lib/event-calendar.ts'
import { eventDir } from './lib/event-dir.ts'
import { readJson, repoPath } from './lib/files.ts'
import { commitData, committedText } from './lib/git.ts'
import { historyViolations } from './lib/history-guard.ts'
import { appendChangelog } from './lib/log-results.ts'
import { validateAllData } from './lib/validate-data.ts'

const HOUR = 3_600_000
/** A failed check is tried again after this long. */
const RETRY_MS = HOUR
/** How long a starter leaves a due check to the running poll chain. */
const CHAIN_GRACE_MS = 2 * HOUR

const args = process.argv.slice(2)
const [asked] = args.filter((arg) => !arg.startsWith('--'))
const has = (flag: string) => args.includes(flag)
const now = new Date()

const ids = asked
  ? [asked]
  : globSync('data/{events,drafts}/*/config.json', { cwd: repoPath() })
      .filter((file) => {
        const config = readJson(repoPath(file), EventConfig)
        return !config.backtest && lastDueCheck(eventSpan(config.stages), now) !== undefined
      })
      .map((file) => basename(dirname(file)))

for (const id of [...new Set(ids)].sort()) {
  if (has('--due') && !isDue(id)) {
    console.log(`${id}: no check due`)
    continue
  }
  markAttempt(id)
  await run(id)
}

function isDue(id: string): boolean {
  const dir = eventDir(id)
  const span = eventSpan(readJson(`${dir}/config.json`, EventConfig).stages)
  const due = lastDueCheck(span, now)
  if (!due) return false
  const live = dir === repoPath('data/events', id)
  if (has('--starter') && live && daysTo(span.start, now) <= TWICE_FROM_DAYS) {
    if (now.getTime() - due.getTime() < CHAIN_GRACE_MS) return false
  }
  const attempt = attemptFile(id)
  if (existsSync(attempt) && now.getTime() - statSync(attempt).mtimeMs < RETRY_MS) return false
  if (!existsSync(`${dir}/check.json`)) return true
  const last = readJson(`${dir}/check.json`, EventCheck)
  return Date.parse(last.checkedAt) < due.getTime() || last.sources.some((s) => s.error)
}

/** Survives the poll chain's reset to main (git-ignored), so a failing source is not hammered. */
function attemptFile(id: string): string {
  return repoPath('.cache/event-check', id)
}
function markAttempt(id: string): void {
  mkdirSync(repoPath('.cache/event-check'), { recursive: true })
  writeFileSync(attemptFile(id), now.toISOString())
}

async function run(id: string): Promise<void> {
  const { report, changes } = await checkEvent(id, now)
  const failed = report.sources.filter((s) => s.error)
  const { problems: invalid } = validateAllData()
  console.log(
    `${id}: ${report.sources.length - failed.length} of ${report.sources.length} sources read`,
  )
  for (const { name, error } of failed) console.log(`  FAILED ${name}: ${error}`)
  for (const problem of [...report.problems, ...invalid]) console.log(`  FIX    ${problem}`)
  for (const l of report.lineups) {
    if (l.out.length === 0) continue
    console.log(
      `  ${l.teamId}: out ${l.out.join(', ')}; in ${l.joined.join(', ') || '-'}; ${l.open} open; ${l.delta} points`,
    )
  }
  for (const note of report.notes) console.log(`  note   ${note}`)
  for (const change of changes) console.log(`  new    ${change}`)
  if (failed.length > 0 || report.problems.length > 0 || invalid.length > 0) process.exitCode = 1
  if (changes.length > 0) {
    const stamp = now.toISOString().slice(0, 16).replace('T', ' ')
    appendChangelog(`- ${stamp} UTC · event-check · ${id}: ${changes.join('; ')}`)
  }
  if (!has('--commit') || invalid.length > 0) return
  if (changes.length === 0 && failed.length > 0 && sameAsCommitted(id, report)) return
  const lost = historyViolations('HEAD')
  if (lost.length > 0) throw new Error(`NOT committing: ${lost.join('; ')}`)
  const what = changes.length > 0 ? changes.join('; ') : 'nothing new'
  const commit = commitData(`data: event check ${id}: ${what}`)
  console.log(`  commit ${commit.status}${commit.status === 'skipped' ? `: ${commit.reason}` : ''}`)
  if (commit.status === 'committed' && !commit.pushed) {
    throw new Error(`push failed: ${commit.pushError}`)
  }
}

/** A failed check that says what the committed one says is not worth another commit. */
function sameAsCommitted(id: string, report: EventCheck): boolean {
  const path = `${eventDir(id)}/check.json`.slice(repoPath().length + 1)
  const committed = committedText(path)
  if (!committed || !existsSync(repoPath(path))) return false
  const plain = (check: EventCheck) => JSON.stringify({ ...check, checkedAt: '' })
  return plain(EventCheck.parse(JSON.parse(committed))) === plain(EventCheck.parse(report))
}
