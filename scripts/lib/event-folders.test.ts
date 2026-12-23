import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { AnnouncedEvent } from '../../data/schemas/index.ts'
import { repoPath } from './files.ts'
import { checkEventFolders } from './validate-data.ts'

const SINGAPORE = 'data/events/pgl-major-singapore-2026/config.json'

const announced = (id: string) =>
  AnnouncedEvent.parse({
    schemaVersion: 1,
    id,
    name: 'Example Cup 2027',
    organizer: 'Example',
    start: '2027-03-01',
    end: '2027-03-10',
    teamCount: 16,
    stages: [{ name: 'Playoffs', type: 'single-elimination', teams: 16 }],
    teams: [
      { name: 'FURIA', teamId: 'furia', qualifiedVia: 'Invite' },
      { name: 'Nobody Rated', qualifiedVia: 'Open qualifier' },
    ],
    qualifiers: [{ name: 'Europe', slots: 2 }],
    location: { city: 'Valletta', country: 'Malta' },
    tier: { liquipedia: 'A-Tier' },
    look: { colour: '#9b7bff', mark: 'Example' },
    detailsSource: [{ name: 'test', retrievedAt: '2026-12-13' }],
    source: [{ name: 'test', retrievedAt: '2026-12-13' }],
  })

let root: string
function makeRoot(): string {
  root = mkdtempSync(join(tmpdir(), 'cs2-event-folders-'))
  mkdirSync(join(root, 'data/teams'), { recursive: true })
  cpSync(repoPath('data/teams/registry.json'), join(root, 'data/teams/registry.json'))
  mkdirSync(join(root, 'data/events/pgl-major-singapore-2026'), { recursive: true })
  cpSync(repoPath(SINGAPORE), join(root, SINGAPORE))
  mkdirSync(join(root, 'site/public/art'), { recursive: true })
  writeFileSync(join(root, 'site/public/art/pgl-major-singapore-2026.webp'), '')
  return root
}
const write = (path: string, value: unknown) => {
  mkdirSync(join(root, path, '..'), { recursive: true })
  writeFileSync(join(root, path), JSON.stringify(value))
}

afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('checkEventFolders', () => {
  it('accepts a full event and an announced event in their own folders', () => {
    makeRoot()
    write('data/events/example-cup-2027/announced.json', announced('example-cup-2027'))
    expect(checkEventFolders(root)).toEqual([])
  })

  it('flags an event folder with neither file', () => {
    makeRoot()
    mkdirSync(join(root, 'data/events/empty-2027'), { recursive: true })
    writeFileSync(join(root, 'data/events/empty-2027/results.json'), '{}')
    expect(checkEventFolders(root)).toEqual([
      'data/events/empty-2027: neither config.json nor announced.json',
    ])
  })

  it('refuses an unknown time zone', () => {
    const event = { ...announced('example-cup-2027'), timezone: 'Europe/Atlantis' }
    expect(AnnouncedEvent.safeParse(event).success).toBe(false)
    expect(AnnouncedEvent.safeParse({ ...event, timezone: 'Europe/Malta' }).success).toBe(true)
  })

  it('flags a missing banner', () => {
    makeRoot()
    rmSync(join(root, 'site/public/art/pgl-major-singapore-2026.webp'))
    expect(checkEventFolders(root)).toEqual([
      `${SINGAPORE}: banner site/public/art/pgl-major-singapore-2026.webp is missing`,
    ])
  })

  it('flags an id that does not match its folder, both files in one folder and unknown teams', () => {
    makeRoot()
    const event = announced('other-name')
    write('data/events/pgl-major-singapore-2026/announced.json', {
      ...event,
      teams: [{ name: 'Ghost', teamId: 'no-such-team', qualifiedVia: 'Invite' }],
    })
    const file = 'data/events/pgl-major-singapore-2026/announced.json'
    expect(checkEventFolders(root)).toEqual([
      `${file}: id "other-name" does not match its folder`,
      `${file}: the folder also has config.json; delete announced.json once the full config exists`,
      `${file}: unknown teamId "no-such-team" (leave it out for a team not rated yet)`,
    ])
  })
})
