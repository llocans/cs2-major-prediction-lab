/**
 * The fixed lineup rules of every event (docs/event-blueprint.md, "Lineup changes"): how many of the
 * five players who earned a team's rating are missing, and what that costs. The same numbers for
 * every team, never set by hand. Pure.
 */

/**
 * Rating points on every map, measured on the first 10 series after a change (`scripts/research/lineup-effect.ts`,
 * 2026-12-23), rounded to 5: one new player about -3 (2,025 series) and two about -10 (892), both could
 * be 0; three or more about -25 (207, unclear); a stand-in about -26 (378, the only one clearly below 0).
 */
export const LINEUP_DELTA = { one: 0, two: -10, threeOrMore: -25, standIn: -25 } as const

/** Who plays for a team at the event, as far as its sources say. */
export interface LineupNow {
  players: readonly string[]
  /** The players among them who play this event only as stand-ins. */
  standIns: readonly string[]
}

export interface LineupChange {
  /** Players of the rated five who are not in today's lineup. */
  out: string[]
  /** Players of today's lineup who are not in the rated five. */
  joined: string[]
  /** The joined players who only stand in. */
  standIns: string[]
  /** Places with nobody named. */
  open: number
  /** Rating points on every map; 0: no adjustment. */
  delta: number
}

const key = (name: string) => name.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '')

/**
 * One player under two spellings: "huNter-" and "hunter", or one name that starts with the other
 * ("Brain" on Liquipedia is "Brain47" in Valve's list) when the shorter has at least 5 characters.
 */
export function samePlayer(a: string, b: string): boolean {
  const [x, y] = [key(a), key(b)].sort((p, q) => p.length - q.length) as [string, string]
  return x === y || (x.length >= 5 && y.startsWith(x))
}

const missing = (from: readonly string[], among: readonly string[]) =>
  from.filter((player) => !among.some((other) => samePlayer(player, other)))

/**
 * Today's lineup against the fives that earned the rating (a team may have used more than one: the
 * nearest counts, so a regular who is back is no change). Undefined when either side is unknown:
 * missing information changes nothing.
 */
export function lineupChange(
  rated: readonly (readonly string[])[],
  now: LineupNow,
): LineupChange | undefined {
  if (now.players.length === 0) return undefined
  const nearest = rated
    .map((five) => ({ five, out: missing(five, now.players) }))
    .sort((a, b) => a.out.length - b.out.length)[0]
  if (!nearest) return undefined
  const joined = missing(now.players, nearest.five)
  const standIns = joined.filter((player) => now.standIns.some((s) => samePlayer(player, s)))
  const { out } = nearest
  const size =
    out.length >= 3
      ? LINEUP_DELTA.threeOrMore
      : out.length === 2
        ? LINEUP_DELTA.two
        : out.length === 1
          ? LINEUP_DELTA.one
          : 0
  return {
    out,
    joined,
    standIns,
    open: Math.max(0, 5 - now.players.length),
    delta: Math.min(size, standIns.length > 0 ? LINEUP_DELTA.standIn : 0),
  }
}

const list = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

/** A short plain sentence for the match reasons, e.g. "karrigan and kyousuke are out, 2 places open". */
export function describeChange(change: LineupChange): string {
  const parts: string[] = []
  if (change.out.length > 0) {
    parts.push(`${list(change.out)} ${change.out.length === 1 ? 'is' : 'are'} out`)
  }
  const signed = change.joined.filter((player) => !change.standIns.includes(player))
  if (signed.length > 0) parts.push(`${list(signed)} in`)
  if (change.standIns.length > 0) {
    parts.push(`${list(change.standIns)} ${change.standIns.length === 1 ? 'stands' : 'stand'} in`)
  }
  if (change.open > 0) parts.push(`${change.open} place${change.open === 1 ? '' : 's'} open`)
  return parts.join(', ')
}
