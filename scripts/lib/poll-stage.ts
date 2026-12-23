/**
 * What the poller does with one Liquipedia stage page, without the network or git, so the
 * end-to-end checks run exactly the poller's code on made-up pages.
 */
import type { EventConfig, MatchResult, TeamRegistry } from '../../data/schemas/index.ts'
import { matchIdPrefix } from '../../engine/match-id.ts'
import { currentRound, fullDraw } from '../../engine/simulate-swiss.ts'
import type { Pairing } from '../../engine/swiss/types.ts'
import { type AdvanceOutcome, advanceStage } from './advance.ts'
import { saveDraw } from './draw-store.ts'
import { loadStageContext } from './event-context.ts'
import { type ConvertOptions, readStagePage, UnknownMapError } from './liquipedia-results.ts'
import { liquipediaTeamIds } from './liquipedia-teams.ts'
import {
  ensureRoundSnapshot,
  type LogOutcome,
  logResults,
  seedsDiffer,
  tryRoundSnapshot,
} from './log-results.ts'

/** Liquipedia names → our IDs, through registry.json and the event's map pool. */
export function convertOptions(
  config: EventConfig,
  registry: TeamRegistry,
  stageId: string,
  source: MatchResult['source'],
): ConvertOptions {
  const teamByLiquipedia = liquipediaTeamIds(registry)
  const mapByName = new Map(config.mapPool.map((map) => [map.name.toLowerCase(), map.id]))
  return {
    stageId,
    idPrefix: matchIdPrefix(config),
    resolveTeam: (name) => {
      const id = teamByLiquipedia.get(name.toLowerCase())
      if (!id)
        throw new Error(
          `Liquipedia team "${name}" is not a "liquipedia" name or "liquipediaAliases" entry in registry.json`,
        )
      return id
    },
    resolveMap: (name) => {
      const id = mapByName.get(name.toLowerCase())
      if (!id) throw new UnknownMapError(name)
      return id
    },
    source,
  }
}

export interface AdvanceStep {
  advance: AdvanceOutcome
  /** The next stage's first-round snapshot, when teams just advanced. */
  snapshot?: LogOutcome['snapshot']
}

/** Seeds the next stage once a Swiss stage is finished, and snapshots its first round. */
export function advanceAndSnapshot(eventId: string, stageId: string): AdvanceStep {
  const advance = advanceStage(eventId, stageId)
  if (advance.status !== 'advanced') return { advance }
  return { advance, snapshot: ensureRoundSnapshot(eventId, advance.nextStageId) }
}

export interface SwissPageOutcome extends LogOutcome {
  next: AdvanceStep
  /** The page's round 1 pairs other teams than our seeds do. */
  wrongSeeds: boolean
  /** The current round's full draw, newly stored in draw.json. */
  drawSaved?: number
}

/**
 * One Swiss stage page: log new results, save the pre-round snapshot when one is due (with the
 * page's announced pairings), and advance the teams once the stage is finished.
 */
export function applySwissPage(
  eventId: string,
  stageId: string,
  text: string,
  convert: ConvertOptions,
  actor: string,
  /** The clock, for the checks: the event's first prediction is held until the evening before. */
  now = new Date(),
): SwissPageOutcome {
  const data = readStagePage(text, convert)
  const outcome = logResults(eventId, stageId, data.results, actor, data.announced)
  const wrongSeeds = seedsWrong(eventId, stageId, data.announced, data.results)
  const drawSaved = storeDraw(eventId, stageId, data.announced, convert.source, wrongSeeds)
  const prediction =
    outcome.logged.length > 0 ? {} : tryRoundSnapshot(eventId, stageId, data.announced, now)
  return {
    ...outcome,
    held: [
      ...outcome.held,
      ...data.undecided,
      ...(wrongSeeds
        ? [`${stageId} round 1: the page pairs other teams than our seeds; fix the seeds`]
        : []),
    ],
    wrongSeeds,
    ...prediction,
    ...(drawSaved !== undefined ? { drawSaved } : {}),
    next: advanceAndSnapshot(eventId, stageId),
  }
}

/**
 * True when the page's round 1 has a pair our seeds do not give (another order, or a team we do not
 * have). Every later round is paired from the seeds, so a person must fix teams.json before the first
 * match. One such pair is enough: a page can list the round bit by bit.
 */
function seedsWrong(
  eventId: string,
  stageId: string,
  announced: ReadonlyMap<number, Pairing[]>,
  results: readonly MatchResult[],
): boolean {
  const context = loadStageContext(eventId, stageId)
  const { seeds, played, rules } = context.simInput
  if (currentRound(seeds, played, rules) !== 1) return false
  return seedsDiffer(context, [
    ...(announced.get(1) ?? []),
    ...results.filter((r) => r.round === 1),
  ])
}

/**
 * Stores the current round's draw in draw.json once the page lists all of it (with the round's
 * results), for the site and simulate.ts. Round 1 follows from the seeds, so it is stored only when
 * they are wrong (the real pairs then keep the odds running). Returns the round when the stored draw
 * changed.
 */
function storeDraw(
  eventId: string,
  stageId: string,
  announced: ReadonlyMap<number, Pairing[]>,
  source: ConvertOptions['source'],
  wrongSeeds: boolean,
): number | undefined {
  const { seeds, played, rules } = loadStageContext(eventId, stageId).simInput
  const round = currentRound(seeds, played, rules)
  if ((round < 2 && !wrongSeeds) || round > 5) return undefined
  const draw = fullDraw(seeds, played, rules, round, announced.get(round))
  if (!draw) return undefined
  return saveDraw(eventId, stageId, round, draw, source) === 'saved' ? round : undefined
}
