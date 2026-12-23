/**
 * Where an event's files are: `data/events/<id>/` once it is set up, `data/drafts/<id>/` while it is
 * prepared (not shown on the site, not followed by the poller).
 */
import { existsSync } from 'node:fs'
import { repoPath } from './files.ts'

export function eventDir(eventId: string): string {
  const live = repoPath('data/events', eventId)
  const draft = repoPath('data/drafts', eventId)
  return !existsSync(`${live}/teams.json`) && existsSync(`${draft}/teams.json`) ? draft : live
}
