/**
 * Pulls dated rosters for an event's teams from Liquipedia team pages (MediaWiki API) into
 * data/teams/registry.json. Keeps the current squad plus anyone who left or was benched since
 * `since`, so recent predictions can point to the lineup that played. Exits 1 when a page failed (its
 * team keeps the last known roster).
 * Usage: node --env-file-if-exists=.env scripts/research/liquipedia-rosters.ts <event-id | --teams id,id> [since YYYY-MM-DD]
 */
import { TeamRegistry } from '../../data/schemas/index.ts'
import { readJson, repoPath, writeJson } from '../lib/files.ts'
import { getPage, type WikiPage } from '../lib/liquipedia.ts'
import { ROSTER_SINCE, rosterFrom } from '../lib/rosters.ts'
import { wantedTeams } from '../lib/wanted-teams.ts'

const wanted = wantedTeams(process.argv.slice(2))
if (!wanted) {
  console.error(
    'Usage: node scripts/research/liquipedia-rosters.ts <event-id | --teams id,id> [since]',
  )
  process.exit(1)
}
const since = wanted.rest[0] ?? ROSTER_SINCE

const registry = readJson(repoPath('data/teams/registry.json'), TeamRegistry)

for (const id of wanted.ids) {
  if (!registry.teams.some((team) => team.id === id)) console.error(`${id}: not in registry.json`)
}

const failed: string[] = []
for (const team of registry.teams) {
  if (!wanted.ids.has(team.id)) continue
  const title = team.liquipediaPage ?? team.name
  let page: WikiPage
  try {
    page = await getPage(title)
  } catch (error) {
    console.error(`${team.id}: ${String(error)} (set "liquipediaPage" in registry.json)`)
    failed.push(team.id)
    continue
  }
  const roster = rosterFrom(page, since)
  if (roster.length === 0) {
    console.error(`${team.id}: no squad found on "${page.title}", left unchanged`)
    failed.push(team.id)
    continue
  }
  team.liquipediaPage = page.title
  team.roster = roster
  const current = roster
    .filter((r) => !r.to)
    .map(
      (r) =>
        `${r.player}${r.role === 'player' ? '' : ` (${r.role})`} ${r.from}${r.approximate ? '~' : ''}`,
    )
  console.log(`${team.id.padEnd(18)} ${current.join(', ')}`)
}

writeJson(repoPath('data/teams/registry.json'), TeamRegistry, registry)
if (failed.length > 0) {
  console.error(`Not read, last known roster kept: ${failed.join(', ')}`)
  process.exitCode = 1
}
