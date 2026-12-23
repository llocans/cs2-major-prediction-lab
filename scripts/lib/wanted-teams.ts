/** Which teams a research script works on: an event's participants, or `--teams <id,id,...>`. */
import { EventTeams } from '../../data/schemas/index.ts'
import { eventDir } from './event-dir.ts'
import { readJson } from './files.ts'

export interface WantedTeams {
  ids: Set<string>
  /** The event's participants (none with `--teams`). */
  participants: EventTeams['participants']
  /** The arguments after the event id or team list. */
  rest: string[]
}

/** Undefined when neither an event nor a team list is given. */
export function wantedTeams(args: readonly string[]): WantedTeams | undefined {
  const [first, ...rest] = args
  if (!first) return undefined
  if (first === '--teams') {
    const ids = (rest[0] ?? '').split(',').filter(Boolean)
    return ids.length > 0 ? { ids: new Set(ids), participants: [], rest: rest.slice(1) } : undefined
  }
  const { participants } = readJson(`${eventDir(first)}/teams.json`, EventTeams)
  return { ids: new Set(participants.map((p) => p.teamId)), participants, rest }
}
