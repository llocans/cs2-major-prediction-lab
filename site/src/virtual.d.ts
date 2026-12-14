/** Hash of the engine's source (vite.config.ts), part of the simulation cache key. */
declare module 'virtual:engine-version' {
  const version: string
  export default version
}

/**
 * The bookmaker's own decimal odds per event (vite.config.ts): the dev server on this Mac only; empty
 * in a built site. Raw file contents, parsed with `LocalMarketOdds`.
 */
declare module 'virtual:local-market-odds' {
  const odds: Record<string, unknown>
  export default odds
}

/** Per full event: the model's record and its latest snapshot's outlook (vite.config.ts). */
declare module 'virtual:event-highlights' {
  const highlights: import('./lib/event-highlights.ts').EventHighlights[]
  export default highlights
}

/** The official ratings after every result, and facts from the team notes (vite.config.ts). */
declare module 'virtual:team-data' {
  const data: {
    history: import('./lib/teams.ts').RatingSnapshot[]
    /** Ratings before this time were replayed from saved results, not saved as they happened. */
    replayedUntil?: string
    notes: Record<string, import('./lib/team-notes.ts').TeamNotes>
  }
  export default data
}

/** Preview states (site/src/lib/preview.ts); unset in a normal build. */
interface ImportMetaEnv {
  readonly VITE_PREVIEW_AS_OF?: string
  readonly VITE_PREVIEW_FIXTURES?: string
}
