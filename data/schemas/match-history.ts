import { z } from 'zod'
import { IsoDate, MapId, Source, TeamId } from './common.ts'

/**
 * One map a team played, from its HLTV team matches page (interactive research). Scores are from
 * this team's side. The opponent is named as HLTV writes it; `opponentTeamId` is set when the
 * opponent is in data/teams/registry.json, `opponentVrs` when Valve's VRS standings list it.
 */
export const HistoryMap = z.object({
  date: IsoDate,
  event: z.string().min(1),
  opponent: z.string().min(1),
  opponentTeamId: TeamId.optional(),
  /** The opponent's VRS rank and points in the standings named by `vrsStandings`. */
  opponentVrs: z.object({ rank: z.number().int().positive(), points: z.number() }).optional(),
  map: MapId,
  won: z.number().int().nonnegative(),
  lost: z.number().int().nonnegative(),
  /** Played on LAN (HLTV's LAN filter), else online. */
  lan: z.boolean(),
})
export type HistoryMap = z.infer<typeof HistoryMap>

/**
 * data/teams/matches/<team-id>.json: every map a team played in a window, newest first. Input for
 * the v0.3 rating build (recency, opponent strength, lineup, LAN) and for backtests. Map results
 * only: no vetoes or half scores. The window ends before the event, so nothing from it leaks in.
 */
export const TeamMatchHistory = z.object({
  schemaVersion: z.literal(1),
  teamId: TeamId,
  /** HLTV team path, e.g. "4494/mouz". */
  hltvTeam: z.string().regex(/^\d+\/[a-z0-9-]+$/),
  window: z.object({ from: IsoDate, to: IsoDate }),
  /** Valve VRS standings used for `opponentVrs`, e.g. "2026-11-02". */
  vrsStandings: IsoDate,
  maps: z.array(HistoryMap),
  source: Source,
})
export type TeamMatchHistory = z.infer<typeof TeamMatchHistory>
