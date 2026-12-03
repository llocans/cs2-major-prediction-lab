import { z } from 'zod'
import { IsoDateTime, TeamId } from './common.ts'

const Chance = z.number().min(0).max(1)

/**
 * Where each saved match prediction comes from (`engine/gap-parts.ts`): the chance for teamA rebuilt
 * layer by layer, the last layer equal to the snapshot's chance. Derived from the snapshot's own
 * inputs by `scripts/gap-parts.ts`; an entry is never changed once written, like the snapshot.
 */
export const EventGapParts = z.object({
  schemaVersion: z.literal(1),
  eventId: z.string(),
  entries: z.array(
    z.object({
      stageId: z.string(),
      round: z.number().int().min(1),
      modelVersion: z.string(),
      teamA: TeamId,
      teamB: TeamId,
      chances: z.object({ rating: Chance, results: Chance, maps: Chance, news: Chance }),
      computedAt: IsoDateTime,
    }),
  ),
})
export type EventGapParts = z.infer<typeof EventGapParts>
