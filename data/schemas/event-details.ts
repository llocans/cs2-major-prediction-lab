import { z } from 'zod'
import { IsoDate, MapId, MatchFormat, Source, TeamId, TimeZone } from './common.ts'

/**
 * Facts about an event that the multi-event site shows (cards, banners, the event switcher), shared
 * by a full event config (`config.json`) and an announced event (`announced.json`).
 * Each is read from a source (Liquipedia's infobox, the organiser's page) and kept in
 * `detailsSource`.
 */

/** Where the event is played. `venue` may cover only part of it (`venueNote`, e.g. "Playoffs"). */
export const EventLocation = z.object({
  city: z.string().min(1),
  country: z.string().min(1),
  venue: z.string().min(1).optional(),
  venueNote: z.string().min(1).optional(),
})
export type EventLocation = z.infer<typeof EventLocation>

/** Liquipedia's tier (its `liquipediatier`) and the publisher's (its `publishertier`, e.g. "Major"). */
export const EventTier = z.object({
  liquipedia: z.enum(['S-Tier', 'A-Tier', 'B-Tier', 'C-Tier', 'Qualifier']),
  publisher: z.string().min(1).optional(),
})
export type EventTier = z.infer<typeof EventTier>

/**
 * How the site draws the event (docs/core/design.md, "Event colour" and "Images"). Never data.
 * `banner`: a file in `site/public/art/` (prompt, seed and model in docs/art.md); without one the
 * banner is plain, in the event colour. `bannerPosition`: CSS `object-position` for the image.
 */
export const EventLook = z.object({
  colour: z.string().regex(/^#[0-9a-f]{6}$/, 'lowercase #rrggbb'),
  /** Short mark for tight spots, e.g. "PGL Singapore". */
  mark: z.string().min(1).max(24),
  banner: z
    .string()
    .regex(/^[a-z0-9-]+\.webp$/, 'a .webp file name in site/public/art/')
    .optional(),
  bannerPosition: z.string().min(1).optional(),
})
export type EventLook = z.infer<typeof EventLook>

/** The fields every event carries for the site, full or announced. */
export const EventDetails = z.object({
  location: EventLocation,
  tier: EventTier,
  /** Total prize pool in US dollars; absent while not announced (shown as TBA). */
  prizePoolUsd: z.number().int().nonnegative().optional(),
  look: EventLook,
  /** Where location, tier and prize pool were read. */
  detailsSource: z.array(Source).min(1),
})
export type EventDetails = z.infer<typeof EventDetails>

/** One part of an announced event's format, e.g. a Swiss stage or the playoff bracket. */
export const AnnouncedStage = z.object({
  name: z.string().min(1),
  type: z.enum(['swiss', 'groups', 'single-elimination', 'double-elimination', 'other']),
  teams: z.number().int().min(2),
  /** How many teams go on to the next part; absent for the last one. */
  advance: z.number().int().min(1).optional(),
  start: IsoDate.optional(),
  end: IsoDate.optional(),
  /** Number of groups (type "groups"), e.g. 4 groups of 4. */
  groups: z.number().int().min(1).optional(),
  /** Match formats: most matches, and the final's when it differs (absent: TBA). */
  format: z.object({ default: MatchFormat, final: MatchFormat.optional() }).optional(),
  /**
   * Where each place goes (groups and Swiss), best first, e.g. 1st to the quarterfinals, 2nd and
   * 3rd to the round of 12; `to` absent: out of the event.
   */
  placements: z
    .array(
      z.object({
        places: z.array(z.number().int().min(1)).min(1),
        to: z.string().min(1).optional(),
      }),
    )
    .optional(),
  note: z.string().min(1).optional(),
})
export type AnnouncedStage = z.infer<typeof AnnouncedStage>

/** A team already in the field. `teamId` only when it is in data/teams/registry.json. */
export const AnnouncedTeam = z.object({
  name: z.string().min(1),
  teamId: TeamId.optional(),
  /** How it got in, e.g. "VRS invite", "Won the European qualifier". */
  qualifiedVia: z.string().min(1),
})
export type AnnouncedTeam = z.infer<typeof AnnouncedTeam>

/** A qualifier still to fill slots; dates absent until announced (TBA). */
export const AnnouncedQualifier = z.object({
  name: z.string().min(1),
  slots: z.number().int().min(1),
  start: IsoDate.optional(),
  end: IsoDate.optional(),
})
export type AnnouncedQualifier = z.infer<typeof AnnouncedQualifier>

/**
 * `data/events/<id>/announced.json`: an event whose teams or stages are not all known yet. The
 * `new-event` skill writes it first and grows it into a full `config.json` (then deletes it), so a
 * folder holds one or the other. Scripts only read `config.json`; the site shows both.
 */
export const AnnouncedEvent = EventDetails.extend({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  /** The organiser's own name for it, e.g. "BLAST Premier Bounty S1 2027". */
  name: z.string().min(1),
  organizer: z.string().min(1),
  start: IsoDate,
  end: IsoDate,
  /** Where it is played; absent: the visitor's own date decides its status (a day off at most). */
  timezone: TimeZone.optional(),
  teamCount: z.number().int().min(2),
  stages: z.array(AnnouncedStage),
  /** Absent until announced (TBA). */
  mapPool: z
    .array(z.object({ id: MapId, name: z.string() }))
    .length(7)
    .optional(),
  teams: z.array(AnnouncedTeam),
  qualifiers: z.array(AnnouncedQualifier),
  source: z.array(Source).min(1),
}).refine((event) => event.start <= event.end, 'start must not be after end')
export type AnnouncedEvent = z.infer<typeof AnnouncedEvent>
