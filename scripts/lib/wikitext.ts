/**
 * Minimal parser for the Liquipedia wikitext we use: Swiss standings (seed order) and Match blocks.
 * Pure functions over strings; no network. Liquipedia content is CC-BY-SA 3.0.
 */

export interface Template {
  name: string
  positional: string[]
  named: Record<string, string>
  /** Raw text between the braces. */
  raw: string
}

/** All top-level-or-nested templates with this exact name, in document order. */
export function findTemplates(text: string, name: string): Template[] {
  const found: Template[] = []
  let index = text.indexOf('{{')
  while (index !== -1) {
    const end = matchingBraces(text, index)
    if (end === -1) break
    const body = text.slice(index + 2, end)
    const templateName = body.split(/[|}]/, 1)[0]?.trim() ?? ''
    if (templateName === name) found.push(parseTemplate(body))
    index = text.indexOf('{{', index + 2)
  }
  return found
}

/** Index of the "}}" that closes the "{{" at `start`, or -1. */
function matchingBraces(text: string, start: number): number {
  let depth = 0
  for (let i = start; i < text.length - 1; i++) {
    if (text[i] === '{' && text[i + 1] === '{') {
      depth++
      i++
    } else if (text[i] === '}' && text[i + 1] === '}') {
      depth--
      if (depth === 0) return i
      i++
    }
  }
  return -1
}

function parseTemplate(body: string): Template {
  const parts = splitTopLevel(body)
  const name = parts.shift()?.trim() ?? ''
  const positional: string[] = []
  const named: Record<string, string> = {}
  for (const part of parts) {
    const eq = part.indexOf('=')
    const nestedStart = part.indexOf('{{')
    if (eq !== -1 && (nestedStart === -1 || eq < nestedStart)) {
      named[part.slice(0, eq).trim()] = part.slice(eq + 1).trim()
    } else {
      positional.push(part.trim())
    }
  }
  return { name, positional, named, raw: body }
}

/** Splits on "|" that are not inside nested {{ }} or [[ ]]. */
function splitTopLevel(body: string): string[] {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (let i = 0; i < body.length; i++) {
    const pair = body.slice(i, i + 2)
    if (pair === '{{' || pair === '[[') {
      depth++
      current += pair
      i++
    } else if ((pair === '}}' || pair === ']]') && depth > 0) {
      depth--
      current += pair
      i++
    } else if (body[i] === '|' && depth === 0) {
      parts.push(current)
      current = ''
    } else {
      current += body[i]
    }
  }
  parts.push(current)
  return parts
}

/** The team name inside {{TeamOpponent|name}}, lowercased. Empty string if not filled in yet. */
export function opponentName(value: string | undefined): string {
  if (!value) return ''
  const template = findTemplates(value, 'TeamOpponent')[0]
  const name = (template?.positional[0] ?? template?.named.template ?? '').trim().toLowerCase()
  // Liquipedia sometimes writes a literal TBD before a slot is decided.
  return name === 'tbd' ? '' : name
}

/**
 * Seed order of a Swiss stage (index 0 = seed 1). Liquipedia lists initial seeds as a tiebreaker
 * value where the highest value is seed 1, in either the SwissStandings or SwissTableLeague template.
 */
export function parseSwissSeeds(text: string): string[] {
  const entries: Array<{ team: string; tie: number }> = []

  for (const standings of findTemplates(text, 'SwissStandings')) {
    for (const opponent of findTemplates(standings.raw, 'TeamOpponent')) {
      const team = (opponent.positional[0] ?? '').trim().toLowerCase()
      const tie = Number(opponent.named.tiebreaker)
      if (team && Number.isFinite(tie)) entries.push({ team, tie })
    }
  }
  for (const league of findTemplates(text, 'SwissTableLeague')) {
    for (const [key, value] of Object.entries(league.named)) {
      const slot = /^team(\d+)$/.exec(key)?.[1]
      if (!slot) continue
      const tie = Number(league.named[`temp_tie${slot}`])
      if (value && Number.isFinite(tie)) entries.push({ team: value.trim().toLowerCase(), tie })
    }
  }
  if (entries.length === 0) throw new Error('No Swiss seed list found in wikitext')
  return entries.sort((a, b) => b.tie - a.tie).map((entry) => entry.team)
}

export interface WikiMap {
  map: string
  score1: number
  score2: number
  /** Regulation rounds per side, when the page lists all four half scores. */
  sides?: { ct1: number; t1: number; ct2: number; t2: number; firstSide1?: 'ct' | 't' }
}

export interface WikiMatch {
  round: number
  opponent1: string
  opponent2: string
  finished: boolean
  /** Number of map slots (1 = Bo1, 3 = Bo3, 5 = Bo5). */
  mapSlots: number
  /** Played maps only. */
  maps: WikiMap[]
  /** Maps given away (score "W" against "FF" or "DQ"), with the side that got them. */
  forfeitedMaps?: Array<{ map: string; winner: 1 | 2 }>
  /**
   * The side the match was awarded to: a "W" against "FF", "DQ" or "L" as the match score, whatever
   * the maps say (a forfeit before or during the match, or an overturned result).
   */
  awarded?: 1 | 2
  /**
   * The decider: the map in the last slot of a Bo3/Bo5 once the veto is listed, played or not
   * (`finished=skip` after a 2-0). Undefined for a Bo1 and while the slot has no map.
   */
  decider?: string
  /** Kickoff in UTC (ISO), when the page lists a date, a time and a known time zone. */
  startsAt?: string
  hltvId?: string
}

/** Every Match inside Matchlists whose matchsection is "Round N". */
export function parseSwissMatches(text: string): WikiMatch[] {
  const matches: WikiMatch[] = []
  for (const list of findTemplates(text, 'Matchlist')) {
    const round = Number(/^Round (\d+)/.exec(list.named.matchsection ?? '')?.[1])
    if (!Number.isInteger(round)) continue
    for (const match of findTemplates(list.raw, 'Match')) {
      matches.push(parseMatch(match, round))
    }
  }
  return matches
}

/** A match from a Bracket template: R<round>M<index> slots, plus the third-place match (RxMTP). */
export interface WikiBracketMatch extends WikiMatch {
  /** 0-based position within the round as drawn on the page, top to bottom (0 for third place). */
  index: number
  thirdPlace: boolean
}

/**
 * Every Match inside Bracket templates. The third-place match gets the round of the final.
 * Slots without two opponents yet (TBD) are skipped.
 */
export function parseBracketMatches(text: string): WikiBracketMatch[] {
  const matches: WikiBracketMatch[] = []
  for (const bracket of findTemplates(text, 'Bracket')) {
    const slots = Object.keys(bracket.named)
    const rounds = Math.max(0, ...slots.map((key) => Number(/^R(\d+)M\d+$/.exec(key)?.[1] ?? 0)))
    for (const key of slots) {
      const regular = /^R(\d+)M(\d+)$/.exec(key)
      const thirdPlace = key === 'RxMTP'
      if (!regular && !thirdPlace) continue
      const template = findTemplates(bracket.named[key] ?? '', 'Match')[0]
      if (!template) continue
      const match = parseMatch(template, regular ? Number(regular[1]) : rounds)
      if (!match.opponent1 || !match.opponent2) continue
      matches.push({ ...match, index: regular ? Number(regular[2]) - 1 : 0, thirdPlace })
    }
  }
  return matches.sort(
    (a, b) => a.round - b.round || Number(a.thirdPlace) - Number(b.thirdPlace) || a.index - b.index,
  )
}

/** UTC offsets in hours of the time zones Liquipedia writes as {{Abbr/XXX}} after a match time. */
const ZONE_OFFSETS: Record<string, number> = {
  UTC: 0,
  GMT: 0,
  WET: 0,
  BST: 1,
  CET: 1,
  CEST: 2,
  EET: 2,
  EEST: 3,
  MSK: 3,
  SGT: 8,
  KST: 9,
  JST: 9,
  AEST: 10,
  AEDT: 11,
  EST: -5,
  EDT: -4,
  PST: -8,
  PDT: -7,
}

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]

/**
 * A Match `date` ("December 1, 2026 - 16:20 {{Abbr/SGT}}") as an ISO time in UTC. Undefined when
 * the time or the zone is missing or unknown: a kickoff is never guessed.
 */
export function parseKickoff(raw: string | undefined): string | undefined {
  const parts =
    /^\s*([A-Za-z]+) (\d{1,2}), (\d{4}) - (\d{1,2}):(\d{2})\s*\{\{Abbr\/([A-Za-z]+)\}\}/.exec(
      raw ?? '',
    )
  if (!parts) return undefined
  const [, monthName = '', day, year, hour, minute, zone = ''] = parts
  const month = MONTHS.indexOf(monthName.toLowerCase())
  const offset = ZONE_OFFSETS[zone.toUpperCase()]
  if (month === -1 || offset === undefined) return undefined
  const utc = Date.UTC(Number(year), month, Number(day), Number(hour) - offset, Number(minute))
  return new Date(utc).toISOString().replace(/\.\d+Z$/, 'Z')
}

/** The side a pair of scores awards the match or map to, when they are letters and not rounds. */
function awardedSide(score1: string | undefined, score2: string | undefined): 1 | 2 | undefined {
  const [a, b] = [score1, score2].map((score) => (score ?? '').trim().toUpperCase())
  const lost = (score: string | undefined) => score === 'FF' || score === 'DQ' || score === 'L'
  if (a === 'W' && lost(b)) return 1
  if (b === 'W' && lost(a)) return 2
  return undefined
}

const opponentScore = (value: string | undefined) =>
  findTemplates(value ?? '', 'TeamOpponent')[0]?.named.score

function parseMatch(match: Template, round: number): WikiMatch {
  const slots = Object.keys(match.named).filter((key) => /^map\d+$/.test(key))
  slots.sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)))
  const maps: WikiMap[] = []
  const forfeitedMaps: NonNullable<WikiMatch['forfeitedMaps']> = []
  for (const slot of slots) {
    const map = findTemplates(match.named[slot] ?? '', 'Map')[0]
    if (!map) continue
    // Before the rounds: a map given away at 3-2 still lists its half scores.
    const given = awardedSide(map.named.score1, map.named.score2)
    if (given) {
      forfeitedMaps.push({ map: map.named.map?.trim() ?? '', winner: given })
      continue
    }
    const parsed = parseMap(map)
    if (parsed) maps.push(parsed)
  }
  const last =
    slots.length > 1 ? findTemplates(match.named[slots.at(-1) ?? ''] ?? '', 'Map')[0] : undefined
  const decider = last?.named.map?.trim()
  const result: WikiMatch = {
    round,
    opponent1: opponentName(match.named.opponent1),
    opponent2: opponentName(match.named.opponent2),
    finished: false,
    mapSlots: slots.length,
    maps,
    ...(forfeitedMaps.length > 0 ? { forfeitedMaps } : {}),
  }
  const awarded = awardedSide(
    opponentScore(match.named.opponent1),
    opponentScore(match.named.opponent2),
  )
  if (awarded) result.awarded = awarded
  // Some pages leave the match-level "finished" empty although the maps decide it.
  result.finished = match.named.finished === 'true' || matchWinner(result) !== undefined
  const startsAt = parseKickoff(match.named.date)
  if (startsAt) result.startsAt = startsAt
  if (match.named.hltv) result.hltvId = match.named.hltv
  if (decider) result.decider = decider
  return result
}

/** A played map with its final score, or undefined if not played (yet). */
function parseMap(map: Template): WikiMap | undefined {
  const name = map.named.map?.trim() ?? ''
  // Only finished maps count; a map in progress has partial half scores.
  if (!name || map.named.finished !== 'true') return undefined
  let score1 = 0
  let score2 = 0
  let halves = 0
  for (const [key, value] of Object.entries(map.named)) {
    const half = /^(?:o\d+)?t([12])(?:t|ct)$/.exec(key)
    if (!half || value === '') continue
    const rounds = Number(value)
    if (!Number.isFinite(rounds)) continue
    halves++
    if (half[1] === '1') score1 += rounds
    else score2 += rounds
  }
  if (halves === 0) {
    if (map.named.score1 && map.named.score2) {
      score1 = Number(map.named.score1)
      score2 = Number(map.named.score2)
    } else {
      return undefined
    }
  }
  if (score1 === score2) return undefined
  const result: WikiMap = { map: name, score1, score2 }
  const half = (key: string) => {
    const value = map.named[key]?.trim()
    return value === undefined || value === '' ? undefined : Number(value)
  }
  const [ct1, t1, ct2, t2] = ['t1ct', 't1t', 't2ct', 't2t'].map(half)
  if ([ct1, t1, ct2, t2].every((v) => v !== undefined && Number.isInteger(v) && v >= 0)) {
    const first = map.named.t1firstside?.trim().toLowerCase()
    result.sides = {
      ct1: ct1 as number,
      t1: t1 as number,
      ct2: ct2 as number,
      t2: t2 as number,
      ...(first === 'ct' || first === 't' ? { firstSide1: first } : {}),
    }
  }
  return result
}

/** The side the match was awarded to, else the winner by maps won: 1, 2, or undefined if not decided. */
export function matchWinner(match: WikiMatch): 1 | 2 | undefined {
  if (match.awarded) return match.awarded
  const given = match.forfeitedMaps ?? []
  const needed = Math.floor(match.mapSlots / 2) + 1
  const won1 =
    match.maps.filter((map) => map.score1 > map.score2).length +
    given.filter((m) => m.winner === 1).length
  const won2 =
    match.maps.filter((map) => map.score2 > map.score1).length +
    given.filter((m) => m.winner === 2).length
  if (won1 >= needed) return 1
  if (won2 >= needed) return 2
  return undefined
}

/**
 * Reads the output of `id={{TeamShort|key}}` lines expanded by Liquipedia: each line ends in
 * `[[Team page|SHORT]]`. Returns id → { page, short } for the lines that resolved.
 */
/**
 * Logo file names from `<key>={{TeamShort|...}}` lines expanded by Liquipedia (a key is anything
 * without spaces or "="). A team with separate
 * versions wraps them in `team-template-lightmode` / `team-template-darkmode` spans; a team with one
 * logo for both themes ("allmode") has a single file. `dark` is set only when it differs from `light`.
 */
export function parseTeamLogoLines(
  wikitext: string,
): Map<string, { light: string; dark?: string }> {
  const result = new Map<string, { light: string; dark?: string }>()
  const file = (mode: string, line: string) =>
    new RegExp(`team-template-${mode}[^\\[]*\\[\\[(?:File|Image):([^|\\]]+)`, 'i')
      .exec(line)?.[1]
      ?.trim()
  for (const line of wikitext.split('\n')) {
    const id = /^([^=\s]+)=/.exec(line)?.[1]
    if (!id) continue
    const files = [...line.matchAll(/\[\[(?:File|Image):([^|\]]+)/gi)].map((m) => m[1]?.trim())
    const only = files.length === 1 ? files[0] : undefined
    const light = file('lightmode', line) ?? only
    const dark = file('darkmode', line) ?? only
    if (!light) continue
    result.set(id, dark && dark !== light ? { light, dark } : { light })
  }
  return result
}

export function parseTeamShortLines(
  wikitext: string,
): Map<string, { page: string; short: string }> {
  const result = new Map<string, { page: string; short: string }>()
  for (const line of wikitext.split('\n')) {
    const id = /^([a-z0-9-]+)=/.exec(line)?.[1]
    const links = [...line.matchAll(/\[\[([^\]|]+)\|([^\]]+)\]\]/g)].filter(
      (m) => !/^(file|image):/i.test(m[1] ?? ''),
    )
    const last = links.at(-1)
    if (!id || !last?.[1] || !last[2]) continue
    result.set(id, { page: last[1].trim(), short: last[2].trim() })
  }
  return result
}
