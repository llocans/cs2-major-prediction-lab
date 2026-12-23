/**
 * Where an event's team forms live (recent results and VRS points from one VRS list). Each event has
 * its own, so preparing the next one never changes what a finished event's pages show.
 */
import { eventDir } from './event-dir.ts'
import { repoPath } from './files.ts'

/** The first event; its forms were saved before forms were kept per event. */
const FIRST_EVENT = 'pgl-major-singapore-2026'

export function teamFormPath(eventId: string, teamId: string): string {
  return eventId === FIRST_EVENT
    ? repoPath('data/teams/form', `${teamId}.json`)
    : `${eventDir(eventId)}/form/${teamId}.json`
}
