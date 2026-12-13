/**
 * What every page may know about any event without loading its heavy files: for cards, banners and
 * the event switcher. Pure: the caller passes the parsed files and today's date.
 */

import type {
  AnnouncedEvent,
  EventConfig,
  EventDetails,
  EventResults,
  EventTeams,
} from '../../../data/schemas/index.ts'
import { bracketMatchCount, type EventStatus, eventStatus } from '../../../engine/event-status.ts'

export interface EventSummary extends EventDetails {
  id: string
  name: string
  organizer: string
  /** First and last day (YYYY-MM-DD, event time zone). */
  start: string
  end: string
  teamCount: number
  status: EventStatus
  /** "full": config.json, simulated; "announced": announced.json, teams or stages still unknown. */
  kind: 'full' | 'announced'
  /** A past event we only replay (`config.backtest`); full events only. */
  backtest?: boolean
  /** The winner of the final, once it is played (full events only). */
  champion?: string
  /** The final, once played: who beat whom, maps won, and when. */
  final?: { winner: string; loser: string; mapsWon: number; mapsLost: number; playedAt?: string }
}

const details = (event: EventDetails): EventDetails => ({
  location: event.location,
  tier: event.tier,
  prizePoolUsd: event.prizePoolUsd,
  look: event.look,
  detailsSource: event.detailsSource,
})

/** `today`: YYYY-MM-DD in the event's time zone (`config.timezone`). */
export function fullSummary(
  event: { config: EventConfig; teams: EventTeams; results: EventResults },
  today: string,
): EventSummary {
  const { config, teams, results } = event
  const first = config.stages[0]
  const last = config.stages.at(-1)
  if (!first || !last) throw new Error(`${config.id}: no stages`)
  const played = results.matches.filter((m) => m.stageId === last.id)
  const lastMatchPlayed =
    last.type === 'single-elimination' &&
    played.length >= bracketMatchCount(last.bracket.length, last.thirdPlaceDecider)
  // The final: the last round's match between two teams that won the round before (the
  // third-place decider is between two that lost it).
  const lastRound = Math.max(0, ...played.map((m) => m.round))
  const roundBefore = new Set(played.filter((m) => m.round === lastRound - 1).map((m) => m.winner))
  const final = lastMatchPlayed
    ? played.find(
        (m) => m.round === lastRound && roundBefore.has(m.teamA) && roundBefore.has(m.teamB),
      )
    : undefined
  return {
    id: config.id,
    name: config.name,
    organizer: config.organizer,
    start: first.start,
    end: last.end,
    teamCount: teams.participants.length,
    status: eventStatus({ start: first.start, end: last.end, lastMatchPlayed }, today),
    kind: 'full',
    ...(config.backtest && { backtest: true }),
    champion: final?.winner,
    final: final && {
      winner: final.winner,
      loser: final.winner === final.teamA ? final.teamB : final.teamA,
      mapsWon: final.maps.filter((m) => m.scoreA > m.scoreB === (final.winner === final.teamA))
        .length,
      mapsLost: final.maps.filter((m) => m.scoreA > m.scoreB !== (final.winner === final.teamA))
        .length,
      playedAt: final.playedAt,
    },
    ...details(config),
  }
}

export function announcedSummary(event: AnnouncedEvent, today: string): EventSummary {
  return {
    id: event.id,
    name: event.name,
    organizer: event.organizer,
    start: event.start,
    end: event.end,
    teamCount: event.teamCount,
    status: eventStatus(event, today),
    kind: 'announced',
    ...details(event),
  }
}
