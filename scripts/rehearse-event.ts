/**
 * Dress rehearsal of an event that is still a draft (data/drafts/<event-id>/), in a throwaway copy of
 * the repo: sets the event up as start-event.ts will, prints the ratings and
 * odds of the stage's model version (next to its alongside versions, if any), then runs both end-to-end
 * poller checks on the event's own format. Writes nothing here; made-up results only.
 * With `--play <folder>` it plays the whole event with made-up results instead of the checks
 * (lib/play-event.ts) and leaves the copy in that new folder, outside the repo, to look at its pages:
 * there, `VITE_PREVIEW_AS_OF=<event>/<stage>-r<round> npm run ui-audit` shows the event at that point.
 * Usage: node scripts/rehearse-event.ts <event-id> [--play <folder>]   (exit code 1 if any part fails)
 */
import { spawn } from 'node:child_process'
import { cpSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { EventConfig, Ratings } from '../data/schemas/index.ts'
import { ratingSetOf } from '../engine/model-version.ts'
import { predictStage } from '../engine/predict.ts'
import { loadStageContext } from './lib/event-context.ts'
import { readJson, repoPath, repoRoot } from './lib/files.ts'
import { loadStageVersions } from './lib/model-versions.ts'
import { playEvent } from './lib/play-event.ts'
import { ratingSetPaths } from './lib/ratings-store.ts'
import { startEvent } from './lib/start-event.ts'
import { enterTempCopy } from './lib/temp-copy.ts'
import { validateAllData } from './lib/validate-data.ts'

const [eventId, flag, folder] = process.argv.slice(2).filter((arg) => arg !== '--in-copy')
if (!eventId || eventId.startsWith('--') || (flag && (flag !== '--play' || !folder))) {
  console.error('Usage: node scripts/rehearse-event.ts <event-id> [--play <folder>]')
  process.exit(1)
}
const playTo = folder && resolve(folder)
if (playTo && (existsSync(playTo) || playTo.startsWith(`${repoRoot}/`))) {
  throw new Error(`--play needs a new folder outside the repo, not ${playTo}`)
}
enterTempCopy(
  import.meta.filename,
  [eventId, ...(playTo ? ['--play', playTo] : [])],
  'cs2-rehearsal-',
)

const dir = repoPath('data/events', eventId)
startEvent(eventId, { rehearsal: true })
console.log('OK   ratings built, all data valid\n')

const config = readJson(`${dir}/config.json`, EventConfig)
const stage = config.stages[0]
if (!stage) throw new Error('no stage')
const { main, alongside } = loadStageVersions(config, stage.id)
const today = stage.start
const runs = [main, ...alongside].map((params) => {
  const context = loadStageContext(eventId, stage.id, { version: params.version, today })
  return {
    version: params.version,
    ratings: readJson(ratingSetPaths(ratingSetOf(params)).current, Ratings).teams,
    prediction: predictStage(context.simInput, context.labels, context.chain),
    context,
  }
})
const pct = (p: number | undefined) => (p === undefined ? '-' : `${(100 * p).toFixed(0)}%`)
const row = (cells: string[]) => `| ${cells.join(' | ')} |`
const first = runs[0]
if (!first) throw new Error('no model version')
const head = (label: string, of: string[]) => {
  const cells = [label, ...of.flatMap((what) => runs.map((r) => `${what} ${r.version}`))]
  console.log(row(cells))
  console.log(row(cells.map(() => '---')))
}
head('Team', ['rating', 'advance', 'title'])
for (const team of first.context.simInput.seeds) {
  const odds = runs.map((r) => r.prediction.teams.find((t) => t.teamId === team))
  console.log(
    row([
      first.context.labels.team(team),
      ...runs.map((r) => r.ratings[team]?.rating.toFixed(0) ?? '-'),
      ...odds.map((o) => pct(o?.pAdvance)),
      ...odds.map((o) => pct(o?.pTitle)),
    ]),
  )
}
console.log('')
head('Round 1 (placeholder seeds)', ['first team wins'])
for (const [i, match] of first.prediction.matches.entries()) {
  const { team } = first.context.labels
  console.log(
    row([
      `${team(match.teamA)} v ${team(match.teamB)}`,
      ...runs.map((r) => pct(r.prediction.matches[i]?.pA)),
    ]),
  )
}

if (playTo) {
  playEvent(eventId)
  const { problems } = validateAllData()
  if (problems.length > 0) throw new Error(`not valid after the event: ${problems.join('; ')}`)
  cpSync(repoRoot, playTo, { recursive: true, verbatimSymlinks: true })
  console.log(`\nOK   the event played with made-up results: ${playTo}`)
  process.exit(0)
}

console.log('')
const flows = await Promise.all(
  ['check-swiss-flow.ts', 'check-playoff-flow.ts'].map(
    (script) =>
      new Promise<boolean>((resolve) => {
        let output = ''
        const child = spawn(process.execPath, [repoPath('scripts', script), eventId])
        child.stdout.on('data', (chunk) => {
          output += chunk
        })
        child.stderr.on('data', (chunk) => {
          output += chunk
        })
        child.on('close', (code) => {
          const failed = output.split('\n').filter((line) => /^FAIL|Error/.test(line))
          console.log(`${code === 0 ? 'OK  ' : 'FAIL'} ${script} on ${eventId}`)
          for (const line of failed) console.log(`     ${line}`)
          resolve(code === 0)
        })
      }),
  ),
)
process.exit(flows.every(Boolean) ? 0 : 1)
