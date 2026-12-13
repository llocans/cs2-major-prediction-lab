/**
 * A team's latest event we follow and how far it got there, for the upcoming-event page (and later
 * the Teams page). Pure: the caller passes the full events' light files and each event's status.
 */
import type { EventConfig, EventResults, EventTeams } from '../../../data/schemas/index.ts'
import type { EventStatus } from '../../../engine/event-status.ts'
import { playoffRoundName } from './format.ts'

export interface LatestEvent {
  eventId: string
  /** The event's short mark, e.g. "PGL Singapore". */
  mark: string
  /** "Champion", "Out in the quarterfinals", "Out in Stage 1 · 2-3", "Stage 3 · 1-1". */
  result: string
  /** Still playing at a live event. */
  playingNow: boolean
}

interface FullEvent {
  config: EventConfig
  teams: EventTeams
  results: EventResults
  status: EventStatus
}

/** The newest event (by first day) the team is in, with how far it got. */
export function latestEvent(teamId: string, events: readonly FullEvent[]): LatestEvent | undefined {
  const newest = [...events]
    .filter((e) => e.teams.participants.some((p) => p.teamId === teamId))
    .sort((a, b) =>
      (b.config.stages[0]?.start ?? '').localeCompare(a.config.stages[0]?.start ?? ''),
    )[0]
  if (!newest) return undefined
  const { config, results, status } = newest
  const base = { eventId: config.id, mark: config.look.mark }
  const own = results.matches.filter((m) => m.teamA === teamId || m.teamB === teamId)
  for (const stage of [...config.stages].reverse()) {
    const matches = own.filter((m) => m.stageId === stage.id)
    if (matches.length === 0) continue
    const losses = matches.filter((m) => m.winner !== teamId)
    if (stage.type === 'single-elimination') {
      const rounds = Math.log2(stage.bracket.length * 2)
      const last = [...matches].sort((a, b) => a.round - b.round).at(-1)
      if (!last) continue
      const won = last.winner === teamId
      if (last.round === rounds) {
        // The last round holds the final and, with a decider, the third-place match.
        const thirdPlace = stage.thirdPlaceDecider && losses.some((m) => m.round === rounds - 1)
        const result = thirdPlace
          ? won
            ? '3rd place'
            : '4th place'
          : won
            ? 'Champion'
            : 'Runner-up'
        return { ...base, result, playingNow: false }
      }
      if (!won) {
        const name = playoffRoundName(last.round, rounds).toLowerCase()
        return { ...base, result: `Out in the ${name}`, playingNow: false }
      }
      const reached = playoffRoundName(
        last.round + 1,
        rounds,
        stage.thirdPlaceDecider && last.round + 1 === rounds,
      )
      return { ...base, result: reached, playingNow: status === 'live' }
    }
    const record = `${matches.length - losses.length}-${losses.length}`
    if (losses.length >= stage.lossesToEliminate) {
      return { ...base, result: `Out in ${stage.name} · ${record}`, playingNow: false }
    }
    if (matches.length - losses.length >= stage.winsToAdvance) {
      const next = config.stages[config.stages.indexOf(stage) + 1]
      return {
        ...base,
        result: next ? `Through to ${next.name} · ${record}` : `${stage.name} · ${record}`,
        playingNow: status === 'live',
      }
    }
    return { ...base, result: `${stage.name} · ${record}`, playingNow: status === 'live' }
  }
  const entry = config.stages.find(
    (s) => s.id === newest.teams.participants.find((p) => p.teamId === teamId)?.entryStage,
  )
  return {
    ...base,
    result: status === 'upcoming' ? `Starts in ${entry?.name ?? 'TBA'}` : (entry?.name ?? 'TBA'),
    playingNow: status === 'live',
  }
}
