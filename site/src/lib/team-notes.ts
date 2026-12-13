/**
 * The facts the team page takes from a team's research note (data/teams/<id>.md): the coach and the
 * players' HLTV ratings, each with the date it was read. Pure; `vite.config.ts`
 * (`virtual:team-data`) runs it at build time. A line a note does not have stays out (the page says
 * TBA), so nothing is guessed.
 */

export interface PlayerRating {
  player: string
  rating: number
  maps: number
}

export interface TeamNotes {
  coach?: string
  /** When the coach line's source was read (YYYY-MM-DD). */
  coachDate?: string
  ratings?: {
    from: string
    to: string
    /** As the note writes it, e.g. "vs HLTV top 50". */
    filter: string
    players: PlayerRating[]
    retrievedAt?: string
  }
}

/** The "(retrieved YYYY-MM-DD)" date of a source in the note's "Sources" list. */
function retrieved(note: string, tag: string): string | undefined {
  const line = note.split('\n').find((l) => l.startsWith(`- [${tag}]`))
  return line?.match(/retrieved (\d{4}-\d{2}-\d{2})/)?.[1]
}

/** The coach on HLTV's event page, else the first one in Liquipedia's squad. */
function coach(note: string): Pick<TeamNotes, 'coach' | 'coachDate'> {
  const event =
    note.match(/^- Event lineup:.*?; coach ([^\n[;]+?) \[HLTV-E\]/m)?.[1] ??
    note.match(/^- Event lineup and coach \(([^)]+)\) confirmed/m)?.[1]
  if (event) return { coach: event.trim(), coachDate: retrieved(note, 'HLTV-E') }
  const squad = note.match(/^- Liquipedia squad:.*?; coach ([^\n(,[]+?) \(since/m)?.[1]
  return squad ? { coach: squad.trim(), coachDate: retrieved(note, 'LP') } : {}
}

export function teamNotes(note: string): TeamNotes {
  const line = note.match(
    /^- HLTV Rating 3\.0, (\d{4}-\d{2}-\d{2}) to (\d{4}-\d{2}-\d{2}), (.+?) \(rating\/maps\): (.+)$/m,
  )
  const [, from, to, filter, list] = line ?? []
  const players = [...(list ?? '').matchAll(/([^,()[\]:]+?) (\d\.\d{2})\/(\d+)/g)].map((m) => ({
    player: (m[1] ?? '').trim(),
    rating: Number(m[2]),
    maps: Number(m[3]),
  }))
  return {
    ...coach(note),
    ...(from &&
      to &&
      filter &&
      players.length > 0 && {
        ratings: { from, to, filter, players, retrievedAt: retrieved(note, 'HLTV-P') },
      }),
  }
}
