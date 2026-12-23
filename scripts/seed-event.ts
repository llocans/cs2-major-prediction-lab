/**
 * Seeds an event that has not started from one of Valve's lists: seeds and points in its teams.json,
 * then every team's form file from the same list (research/vrs-form.ts). Works on a draft
 * (data/drafts/) and on an event already set up.
 * Usage: node scripts/seed-event.ts <event-id> <YYYY_MM_DD>
 */
import { spawnSync } from 'node:child_process'
import { existsSync, globSync } from 'node:fs'
import { EventTeams, TeamRegistry } from '../data/schemas/index.ts'
import { eventDir } from './lib/event-dir.ts'
import { PLACEHOLDER, seedFromStandings } from './lib/event-seeding.ts'
import { readJson, repoPath, writeJson } from './lib/files.ts'
import { globalStandings, VRS_REPO } from './lib/vrs.ts'

const [eventId, date] = process.argv.slice(2)
if (!eventId || !date || !/^\d{4}_\d{2}_\d{2}$/.test(date)) {
  console.error('Usage: node scripts/seed-event.ts <event-id> <YYYY_MM_DD>')
  process.exit(1)
}
const dir = eventDir(eventId)
if (existsSync(`${dir}/snapshots`) && globSync(`${dir}/snapshots/*.json`).length > 0) {
  throw new Error(`${eventId} has saved predictions: its seeds are fixed`)
}
const teams = readJson(`${dir}/teams.json`, EventTeams)
const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)
const participants = seedFromStandings(teams, registry, globalStandings(date))
// The forms first: if one fails, teams.json still says its seeds are stand-ins.
const form = spawnSync(
  process.execPath,
  [repoPath('scripts/research/vrs-form.ts'), eventId, date],
  {
    stdio: 'inherit',
  },
)
if (form.status !== 0) process.exit(form.status ?? 1)
const file = `standings_global_${date}.md`
const kept = teams.source.filter(
  (s) => !s.url?.includes('/standings_global_') && !s.name.includes(PLACEHOLDER),
)
writeJson(`${dir}/teams.json`, EventTeams, {
  ...teams,
  participants,
  source: [
    ...kept,
    {
      name: `Valve VRS global standings ${date.replaceAll('_', '-')}: seeds and points`,
      url: `https://github.com/${VRS_REPO}/blob/main/live/${date.slice(0, 4)}/${file}`,
      retrievedAt: new Date().toISOString().slice(0, 10),
    },
  ],
})
for (const p of participants) console.log(`${p.stageSeed}. ${p.displayName} (${p.vrsPoints})`)
if (dir === repoPath('data/events', eventId)) {
  console.log(`Ratings still use the old points: node scripts/build-ratings.ts ${eventId} --force`)
}
