/**
 * What the upcoming-event page shows for an announced event (canvas `UpBannerB`, `PhUpcoming`):
 * the steps before it starts to scale, the team slots, and its format. Pure: the caller passes the
 * announced file, today's date and our ratings. Unknowns stay TBA, never guessed.
 */
import type { AnnouncedEvent, AnnouncedStage, MatchFormat } from '../../../data/schemas/index.ts'
import { daysUntil } from './event-list.ts'

export interface TimelinePoint {
  /** First day (YYYY-MM-DD) and, for a span, the last. */
  start: string
  end?: string
  label: string
  sub?: string
  kind: 'today' | 'qualifier' | 'stage' | 'end'
  /** Where it sits from today (0) to the last day (1). */
  at: number
}

/** Bo label, e.g. "Bo3". */
export const bo = (format: MatchFormat) => `Bo${format.slice(2)}`

/** Points whose labels share one place on the timeline, above or below the line. */
export interface TimelineLabel {
  points: TimelinePoint[]
  lane: 'above' | 'below'
  /** Where the label's centre sits, 0 to 1: the middle of its points. */
  at: number
}

/**
 * Places the timeline's labels (each `labelPx` wide, centred on its point) above and below the line
 * of `widthPx`: alternating, so neighbours sit on opposite sides; a label that would touch the last
 * one on its side moves to the other side, and where neither side has room it joins the label before
 * it ("26-28 Mar, Playoffs starts · Last day"). The labels never overlap (review round 6: three dates
 * in nine days did).
 */
export function placeTimelineLabels(
  points: readonly TimelinePoint[],
  widthPx: number,
  labelPx = 160,
  gapPx = 8,
): TimelineLabel[] {
  const labels: TimelineLabel[] = []
  const lastRight = { above: Number.NEGATIVE_INFINITY, below: Number.NEGATIVE_INFINITY }
  const half = labelPx / 2
  for (const point of points) {
    const x = point.at * widthPx
    const prev = labels.at(-1)
    const preferred: TimelineLabel['lane'] = prev?.lane === 'above' ? 'below' : 'above'
    const other: TimelineLabel['lane'] = preferred === 'above' ? 'below' : 'above'
    const lane = [preferred, other].find((l) => x - half >= lastRight[l] + gapPx)
    if (lane) {
      labels.push({ points: [point], lane, at: point.at })
      lastRight[lane] = x + half
    } else if (prev) {
      prev.points.push(point)
      const first = prev.points[0]?.at ?? point.at
      prev.at = (first + point.at) / 2
      lastRight[prev.lane] = prev.at * widthPx + half
    } else {
      labels.push({ points: [point], lane: preferred, at: point.at })
      lastRight[preferred] = x + half
    }
  }
  return labels
}

/**
 * Today, the qualifiers with dates, each stage's first day and the event's last day, placed to
 * scale; steps before today are left out. `tba`: what is not announced yet.
 */
export function beforeItStarts(
  event: AnnouncedEvent,
  today: string,
): { points: TimelinePoint[]; tba: string[] } {
  const span = Math.max(1, daysUntil(event.end, today))
  const at = (date: string) => Math.min(1, Math.max(0, daysUntil(date, today) / span))
  const known = event.teams.length
  const points: TimelinePoint[] = [
    {
      start: today,
      label: 'Today',
      sub: known === 0 ? 'No teams announced yet' : `${known} of ${event.teamCount} teams known`,
      kind: 'today',
      at: 0,
    },
  ]
  // Qualifiers on the same days share one point.
  const dated = event.qualifiers.filter((q) => q.start !== undefined && q.start >= today)
  const spans = new Map<string, string[]>()
  for (const q of dated) {
    const key = `${q.start}|${q.end ?? q.start}`
    spans.set(key, [...(spans.get(key) ?? []), q.name])
  }
  for (const [key, names] of [...spans].sort((a, b) => a[0].localeCompare(b[0]))) {
    const [start = '', end = ''] = key.split('|')
    points.push({
      start,
      ...(end !== start && { end }),
      label: names.length > 1 ? 'Qualifiers' : 'Qualifier',
      sub: names.join(', '),
      kind: 'qualifier',
      at: at(start),
    })
  }
  const first = event.stages[0]
  points.push({
    start: event.start,
    label: first ? `${first.name} starts` : 'Starts',
    sub: event.location.city,
    kind: 'stage',
    at: at(event.start),
  })
  for (const stage of event.stages.slice(1)) {
    if (stage.start && stage.start > event.start && stage.start < event.end) {
      points.push({
        start: stage.start,
        label: `${stage.name} starts`,
        kind: 'stage',
        at: at(stage.start),
      })
    }
  }
  const finalFormat = event.stages.at(-1)?.format
  const final = finalFormat?.final ?? finalFormat?.default
  points.push({
    start: event.end,
    label: 'Last day',
    ...(final && { sub: `Final, ${bo(final)}` }),
    kind: 'end',
    at: 1,
  })
  const tba = [
    ...event.qualifiers.filter((q) => q.start === undefined).map((q) => q.name),
    ...event.stages
      .slice(1)
      .filter((s) => s.start === undefined)
      .map((s) => `${s.name} dates`),
    ...(event.stages.some((s) => s.type === 'groups' || s.type === 'swiss') ? ['Draw'] : []),
    'Match times',
    ...(event.mapPool ? [] : ['Map pool']),
    ...(event.prizePoolUsd === undefined ? ['Prize pool'] : []),
  ]
  return { points: points.sort((a, b) => a.at - b.at), tba }
}

export type TeamSlot =
  | { kind: 'known'; name: string; teamId?: string; via: string; rank?: number; rating?: number }
  | { kind: 'qualifier'; name: string; start?: string; end?: string }
  | { kind: 'open' }

/**
 * One slot per team place: the known teams (rated ones by our rank, then the rest), a slot per
 * qualifier place, and open slots for places not yet assigned.
 */
export function teamSlots(
  event: AnnouncedEvent,
  ratings: Readonly<Record<string, { rating: number }>>,
): TeamSlot[] {
  const all = Object.values(ratings).map((r) => r.rating)
  const known = event.teams.map((t): TeamSlot => {
    const rated = t.teamId ? ratings[t.teamId] : undefined
    return {
      kind: 'known',
      name: t.name,
      via: t.qualifiedVia,
      ...(t.teamId && { teamId: t.teamId }),
      ...(rated && {
        rating: rated.rating,
        rank: 1 + all.filter((r) => r > rated.rating).length,
      }),
    }
  })
  const rank = (s: TeamSlot) => (s.kind === 'known' && s.rank !== undefined ? s.rank : Infinity)
  const sorted = known
    .map((slot, i) => ({ slot, i }))
    .sort((a, b) => rank(a.slot) - rank(b.slot) || a.i - b.i)
    .map(({ slot }) => slot)
  const qualifiers = event.qualifiers.flatMap((q) =>
    Array.from(
      { length: q.slots },
      (): TeamSlot => ({
        kind: 'qualifier',
        name: q.name,
        ...(q.start && { start: q.start }),
        ...(q.end && { end: q.end }),
      }),
    ),
  )
  const open = Math.max(0, event.teamCount - sorted.length - qualifiers.length)
  return [
    ...sorted,
    ...qualifiers,
    ...Array.from({ length: open }, (): TeamSlot => ({ kind: 'open' })),
  ]
}

const TYPE: Record<AnnouncedStage['type'], string> = {
  swiss: 'Swiss',
  groups: 'groups',
  'single-elimination': 'single elimination',
  'double-elimination': 'double elimination',
  other: 'format TBA',
}

/** "4 groups of 4 · double elimination (GSL) · all Bo3" */
export function stageSummary(stage: AnnouncedStage): string {
  const shape =
    stage.type === 'groups'
      ? stage.groups
        ? `${stage.groups} groups of ${Math.round(stage.teams / stage.groups)}`
        : `${stage.teams} teams in groups`
      : `${stage.teams} teams · ${TYPE[stage.type]}`
  const format = stage.format
    ? stage.format.final && stage.format.final !== stage.format.default
      ? `${bo(stage.format.default)}, final ${bo(stage.format.final)}`
      : `all ${bo(stage.format.default)}`
    : 'Bo TBA'
  return [shape, stage.note, format].filter(Boolean).join(' · ')
}

export interface BracketRound {
  name: string
  matches: number
  format?: MatchFormat
}

/**
 * A single-elimination bracket's rounds from its team count: a first round that cuts the field to a
 * power of two (e.g. 12 teams: a round of 12 with 4 matches, 4 teams waiting), then halves.
 */
export function bracketRounds(stage: AnnouncedStage): BracketRound[] {
  const rounds = Math.ceil(Math.log2(stage.teams))
  const full = 2 ** (rounds - 1)
  const name = (fromEnd: number, teams: number) =>
    fromEnd === 0
      ? 'Final'
      : fromEnd === 1
        ? 'Semifinals'
        : fromEnd === 2
          ? 'Quarterfinals'
          : `Round of ${teams}`
  return Array.from({ length: rounds }, (_, i) => {
    const fromEnd = rounds - 1 - i
    const matches = i === 0 && stage.teams !== full * 2 ? stage.teams - full : 2 ** fromEnd
    const format =
      fromEnd === 0 ? (stage.format?.final ?? stage.format?.default) : stage.format?.default
    return {
      name: name(fromEnd, i === 0 ? stage.teams : 2 ** (fromEnd + 1)),
      matches,
      ...(format && { format }),
    }
  })
}

export type PlaceOutcome = 'best' | 'on' | 'out'

/** Each group place with where it goes: the best placement, the ones that go on, the ones out. */
export function groupPlaces(
  stage: AnnouncedStage,
): Array<{ place: number; to?: string; outcome: PlaceOutcome }> {
  const size = stage.groups ? Math.round(stage.teams / stage.groups) : 0
  const placements = stage.placements ?? []
  return Array.from({ length: size }, (_, i) => {
    const place = i + 1
    const index = placements.findIndex((p) => p.places.includes(place))
    const placement = placements[index]
    if (!placement) return { place, outcome: 'on' as const }
    return placement.to
      ? { place, to: placement.to, outcome: index === 0 ? ('best' as const) : ('on' as const) }
      : { place, outcome: 'out' as const }
  })
}
