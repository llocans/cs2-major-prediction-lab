import { z } from 'zod'
import { IsoDateTime, MapId, MatchFormat, Source, TeamId } from './common.ts'

export const MapResult = z.object({
  map: MapId,
  scoreA: z.number().int().nonnegative(),
  scoreB: z.number().int().nonnegative(),
  pickedBy: z.enum(['A', 'B', 'decider']).optional(),
  /**
   * Regulation rounds won per side (Liquipedia half scores; overtime only in the totals) and the side
   * team A started on. Saved from 2026-11-26; not used by the model yet.
   */
  sides: z
    .object({
      aCt: z.number().int().nonnegative(),
      aT: z.number().int().nonnegative(),
      bCt: z.number().int().nonnegative(),
      bT: z.number().int().nonnegative(),
      aFirstSide: z.enum(['ct', 't']).optional(),
    })
    .optional(),
})
export type MapResult = z.infer<typeof MapResult>

/** A real, finished match. results.json holds nothing else. */
export const MatchResult = z
  .object({
    id: z.string(),
    stageId: z.string(),
    round: z.number().int().min(1),
    teamA: TeamId,
    teamB: TeamId,
    format: MatchFormat,
    maps: z.array(MapResult).min(1),
    /**
     * Bo3/Bo5: the decider (the map left after the veto), also when a 2-0 left it unplayed. With
     * the played maps it gives the series' picks and decider; who picked or banned what is not on
     * Liquipedia. Saved from 2026-11-30 (Liquipedia's last map slot).
     */
    decider: MapId.optional(),
    winner: TeamId,
    playedAt: IsoDateTime.optional(),
    source: Source,
  })
  .refine((m) => m.winner === m.teamA || m.winner === m.teamB, 'winner must be teamA or teamB')
  .refine((m) => {
    if (m.decider === undefined) return true
    if (m.format === 'bo1') return false
    // Played: it is the last map. Unplayed (series decided early): none of the played maps.
    return m.maps.length === (m.format === 'bo3' ? 3 : 5)
      ? m.maps.at(-1)?.map === m.decider
      : !m.maps.some((map) => map.map === m.decider)
  }, 'decider: the last map when played, none of the played maps when not (Bo3/Bo5 only)')
export type MatchResult = z.infer<typeof MatchResult>

export const EventResults = z.object({
  schemaVersion: z.literal(1),
  eventId: z.string(),
  matches: z.array(MatchResult),
})
export type EventResults = z.infer<typeof EventResults>
