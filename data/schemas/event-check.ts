import { z } from 'zod'
import { IsoDate, IsoDateTime, Source, TeamId } from './common.ts'

/**
 * data/events/<id>/check.json (data/drafts/<id>/ before the start): what the last automatic check
 * found (scripts/event-check.ts; docs/event-blueprint.md). Rewritten by every check.
 */
export const EventCheck = z.object({
  schemaVersion: z.literal(1),
  eventId: z.string().min(1),
  checkedAt: IsoDateTime,
  /** Each source read, and why it failed if it did (the last known state then stays). */
  sources: z.array(z.object({ name: z.string().min(1), error: z.string().min(1).optional() })),
  /** The lineup of every team against the five who earned its rating. */
  lineups: z.array(
    z.object({
      teamId: TeamId,
      players: z.array(z.string().min(1)),
      /** The fives that earned the rating the team starts with, newest first. */
      rated: z.array(z.array(z.string().min(1))),
      out: z.array(z.string().min(1)),
      joined: z.array(z.string().min(1)),
      standIns: z.array(z.string().min(1)),
      open: z.number().int().min(0).max(5),
      /** Rating points by the fixed table (engine/lineup-rules.ts). */
      delta: z.number(),
      /** When this lineup was last read from its source. */
      readOn: IsoDate,
      source: Source,
    }),
  ),
  /** What a person or a session must fix: other dates, teams or round 1 pairs than ours. */
  problems: z.array(z.string().min(1)),
  /** Good to know, nothing to fix. */
  notes: z.array(z.string().min(1)),
})
export type EventCheck = z.infer<typeof EventCheck>
