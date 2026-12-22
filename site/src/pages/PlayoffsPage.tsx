import { useMemo } from 'react'
import type { PlayoffStage, SwissStage } from '../../../data/schemas/event-config.ts'
import type { PlayoffTeamOutlook } from '../../../data/schemas/snapshot.ts'
import { buildEventChain } from '../../../engine/event-chain.ts'
import { scoreFor } from '../../../engine/market-picks.ts'
import { type BracketMatch, resolveBracket, roundCount } from '../../../engine/playoffs/bracket.ts'
import type { EventChain } from '../../../engine/simulate-event.ts'
import { currentRound } from '../../../engine/simulate-swiss.ts'
import { stageSeeds } from '../../../engine/swiss/stage-seeds.ts'
import { BracketHeading, ChanceKey } from '../components/BracketHeading.tsx'
import { FreshnessBar } from '../components/FreshnessBar.tsx'
import { Page, PageHeader, SectionHeader } from '../components/Page.tsx'
import { type MatchKind, PlayoffBracket, pairKey } from '../components/PlayoffBracket.tsx'
import { PlayoffOddsTable } from '../components/PlayoffOddsTable.tsx'
import { WhatIfBar } from '../components/WhatIfBar.tsx'
import { type EventData, stageRatings, syncStatus, teamName, teamShortName } from '../lib/data.ts'
import { kickoffLabel, playoffRoundName, shortDate, zoneLabel } from '../lib/format.ts'
import { readWhatIf, toggleOverride, writeWhatIf } from '../lib/overrides.ts'
import { wentTo } from '../lib/overview.ts'
import { playoffStart } from '../lib/playoff-start.ts'
import { setQuery } from '../lib/router.ts'
import { PHONE, useMediaQuery } from '../lib/useMediaQuery.ts'
import { stagePicks } from '../lib/verdict.ts'
import { currentDraw, modelRequest } from '../sim/requests.ts'
import { usePlayoffSimulation, useStageSimulation } from '../sim/useSimulation.ts'

interface Props {
  event: EventData
  stage: PlayoffStage
  query: URLSearchParams
}

const unverifiedNote = (formats: readonly string[]) =>
  formats.length > 0
    ? `The final is ${formats.join('/').toUpperCase()} (confirmed). Its map ban/pick order is not published yet, so title odds use an assumed order.`
    : undefined

export function PlayoffsPage({ event, stage, query }: Props) {
  const seeds = stageSeeds(event.teams.participants, stage.id)
  const seeded = seeds.length === stage.bracket.length * 2
  return seeded ? (
    <SeededPlayoffs event={event} stage={stage} seeds={seeds} query={query} />
  ) : (
    <ProjectedPlayoffs event={event} stage={stage} />
  )
}

/** `status` (e.g. "2 of 7 played") follows the dates once the seeds are known. */
function Header(props: {
  stage: PlayoffStage
  status?: string
  finished?: boolean
  /** Where the playoffs are ("Semifinals next"), said in the live line. */
  lead?: string
}) {
  const { stage, status, finished = false, lead } = props
  return (
    <PageHeader
      title={stage.name}
      subtitle={
        <>
          {shortDate(stage.start)}–{shortDate(stage.end)}
          {status && ` · ${status}`}
        </>
      }
      aside={
        <FreshnessBar
          sync={syncStatus}
          stage={stage}
          ratingsAsOf={stageRatings(stage).asOf}
          finished={finished}
          lead={lead}
        />
      }
    />
  )
}

/** The bracket with real results, what-ifs and odds, once the seeds are known. */
function SeededPlayoffs(props: Props & { seeds: string[] }) {
  const { event, stage, seeds, query } = props
  const whatIf = readWhatIf(query)
  const phone = useMediaQuery(PHONE)
  const name = (id: string) => teamName(event, id)
  const rounds = roundCount(stage)
  const real = event.results.matches.filter((m) => m.stageId === stage.id)
  const realByPair = new Map(real.map((m) => [pairKey(m.teamA, m.teamB), m]))
  const overrideByPair = new Map(
    whatIf.overrides
      .filter((o) => !realByPair.has(pairKey(o.winner, o.loser)))
      .map((o) => [pairKey(o.winner, o.loser), o]),
  )

  // Real results first, then what-ifs; an override whose pair never meets is simply unused.
  const kinds = new Map<string, MatchKind>()
  let matches: BracketMatch[] = []
  let bracketError: string | undefined
  try {
    matches = resolveBracket(seeds, stage, ({ teamA, teamB }) => {
      const key = pairKey(teamA, teamB)
      const result = realByPair.get(key)
      if (result) {
        kinds.set(key, 'real')
        return result.winner
      }
      const override = overrideByPair.get(key)
      if (override) kinds.set(key, 'override')
      return override?.winner
    })
  } catch (error) {
    bracketError = error instanceof Error ? error.message : String(error)
  }
  const played = matches.flatMap((m) =>
    m.teamA && m.teamB && m.winner ? [{ teamA: m.teamA, teamB: m.teamB, winner: m.winner }] : [],
  )
  const scores = new Map(
    real.map((m) => {
      // Scores are shown teamA (higher seed) first, whatever order Liquipedia used.
      const higher = seeds.indexOf(m.teamA) < seeds.indexOf(m.teamB) ? m.teamA : m.teamB
      return [pairKey(m.teamA, m.teamB), scoreFor(m, higher)]
    }),
  )

  const sim = usePlayoffSimulation(
    bracketError
      ? undefined
      : { ...modelRequest(event, stage), kind: 'playoffs', seeds, rules: stage, played },
  )
  const prediction = sim.prediction
  // With a what-if on, a second run without it gives the real odds the table compares against.
  const whatIfOn = [...kinds.values()].includes('override')
  const realSim = usePlayoffSimulation(
    bracketError || !whatIfOn
      ? undefined
      : {
          ...modelRequest(event, stage),
          kind: 'playoffs',
          seeds,
          rules: stage,
          played: real.map(({ teamA, teamB, winner }) => ({ teamA, teamB, winner })),
        },
  )
  const pending = new Map(
    (prediction?.sim.upcoming ?? []).map((m) => [pairKey(m.teamA, m.teamB), m.pA]),
  )
  const note = unverifiedNote(prediction?.unverifiedVeto ?? [])
  // The model's pick before each finished match, from the snapshot saved before its round.
  const picks = stagePicks(event.snapshots, event.results.matches, stage.id)
  const onPick = (match: BracketMatch, winner: string) => {
    const loser = winner === match.teamA ? match.teamB : match.teamA
    if (!loser) return
    setQuery(writeWhatIf(query, toggleOverride(whatIf, match.round, winner, loser)))
  }
  // Status and the what-if bar use what is actually decided, not what-ifs or stale URL entries.
  const decided = matches.filter((m) => kinds.get(pairKey(m.teamA ?? '', m.teamB ?? '')) === 'real')
  const finished = matches.length > 0 && decided.length === matches.length
  const forced = matches.flatMap((m) => {
    if (!m.teamA || !m.teamB || !m.winner) return []
    if (kinds.get(pairKey(m.teamA, m.teamB)) !== 'override') return []
    const short = (id: string) => teamShortName(event, id)
    return [{ winner: short(m.winner), loser: short(m.winner === m.teamA ? m.teamB : m.teamA) }]
  })
  const next = matches.find((m) => !m.thirdPlace && !decided.includes(m))
  const finalUnverified =
    !finished && (prediction?.unverifiedVeto.includes(stage.format.final) ?? false)
  // Each team's odds frozen before the first playoff match, to show how far they have moved since.
  const start = playoffStart(event.snapshots, stage.id)
  const whatIfReal = whatIfOn
    ? new Map(realSim.prediction?.teams.map((t) => [t.teamId, t]) ?? [])
    : undefined
  const compare = whatIfReal ?? start
  // The table's columns in order: semis, final, title, then third place when there is one.
  const chances = (o: PlayoffTeamOutlook | undefined) => [
    o?.pSemifinal,
    o?.pFinal,
    o?.pTitle,
    ...(stage.thirdPlaceDecider ? [o?.pThird] : []),
  ]
  const columns = [
    { label: 'Semis', title: 'Reaches the semifinals' },
    { label: 'Final', title: 'Reaches the final' },
    { label: 'Title', title: 'Wins the Major', strong: true },
  ]
  // Once played, the odds are all 100% and 0%: show what was said before it instead, with how far
  // each team went (user's pick after the visitor review, 2026-12-22).
  const before = finished && start ? [...start.values()] : undefined
  const went = wentTo(stage, event.results.matches)
  // Kickoffs from the logged Liquipedia times, else when the result says it was played.
  const now = new Date()
  const times = new Map<string, string>()
  for (const m of real) {
    if (m.playedAt) times.set(pairKey(m.teamA, m.teamB), kickoffLabel(m.playedAt, now))
  }
  for (const o of event.bookmakerOdds) {
    if (o.stageId === stage.id && o.startsAt)
      times.set(pairKey(o.teamA, o.teamB), kickoffLabel(o.startsAt, now))
  }
  const shownTimes = matches.some((m) => m.teamA && m.teamB && times.has(pairKey(m.teamA, m.teamB)))
  const oddsNote = whatIfOn
    ? 'What-if odds · small numbers: change from the real odds'
    : start
      ? 'Small numbers: change since the playoffs started'
      : undefined

  return (
    <Page rough={sim.running}>
      <Header
        stage={stage}
        finished={finished}
        {...(next && !finished ? { lead: `${playoffRoundName(next.round, rounds)} next` } : {})}
        {...(finished ? {} : { status: `${decided.length} of ${matches.length} played` })}
      />
      {(bracketError ?? sim.error) && (
        <p className="text-sm font-semibold text-ink" role="alert">
          {bracketError ?? sim.error}
        </p>
      )}
      <WhatIfBar
        picks={forced}
        available={!finished}
        onReset={() => setQuery(writeWhatIf(query, { ...whatIf, overrides: [] }))}
      />
      <section aria-label="Playoff bracket" className="min-w-0">
        <BracketHeading running={sim.running}>
          {!finished && <ChanceKey label="the model's chance to win" />}
          {picks.size > 0 && (
            <span>
              <span className="text-win">✓</span> <span className="text-loss">✗</span> the model's
              favourite won or lost
            </span>
          )}
          {shownTimes && <span>times in your time zone ({zoneLabel(now)})</span>}
        </BracketHeading>
        <PlayoffBracket
          matches={matches}
          rounds={rounds}
          kinds={kinds}
          scores={scores}
          pending={pending}
          picks={picks}
          times={times}
          name={name}
          seedOf={(team) => seeds.indexOf(team) + 1 || undefined}
          onPick={onPick}
          {...(finalUnverified
            ? { finalNote: `${stage.format.final.toUpperCase()}: ban/pick order assumed` }
            : {})}
        />
      </section>
      <section className="max-w-4xl">
        <SectionHeader
          title={before ? "AI's chances before the playoffs" : 'Probabilities'}
          aside={before ? 'Saved before the first match, next to how far each team went' : oddsNote}
        />
        {before ? (
          <PlayoffOddsTable
            tagOnPhones
            tagLabel="Finished"
            columns={columns}
            rows={before
              .sort((a, b) => b.pTitle - a.pTitle)
              .map((t) => ({
                teamId: t.teamId,
                tag: went.get(t.teamId) ?? '',
                values: [t.pSemifinal, t.pFinal, t.pTitle],
              }))}
            name={phone ? (id) => teamShortName(event, id) : name}
          />
        ) : prediction ? (
          <PlayoffOddsTable
            tagLabel="Seed"
            columns={[
              ...columns,
              ...(stage.thirdPlaceDecider
                ? [{ label: '3rd', title: 'Wins the third-place match' }]
                : []),
            ]}
            settled={finished}
            rows={[...prediction.teams]
              // Then by how far each went: once played, the order is the final standings.
              .sort(
                (a, b) =>
                  b.pTitle - a.pTitle ||
                  b.pFinal - a.pFinal ||
                  (b.pThird ?? 0) - (a.pThird ?? 0) ||
                  b.pSemifinal - a.pSemifinal ||
                  seeds.indexOf(a.teamId) - seeds.indexOf(b.teamId),
              )
              .map((t) => ({
                teamId: t.teamId,
                tag: String(seeds.indexOf(t.teamId) + 1),
                values: chances(t),
                ...(compare?.has(t.teamId) ? { starts: chances(compare.get(t.teamId)) } : {}),
                reason: t.reason,
              }))}
            name={phone ? (id) => teamShortName(event, id) : name}
            {...(compare ? { startLabel: whatIfOn ? 'Real odds' : 'Before the playoffs' } : {})}
            {...(note && !finished ? { note } : {})}
          />
        ) : (
          <p className="text-sm text-ink-3">Simulating…</p>
        )}
      </section>
    </Page>
  )
}

interface EventProps {
  event: EventData
  stage: PlayoffStage
}

/** Before the seeds are known: the empty bracket and title odds from the whole-event simulation. */
function ProjectedPlayoffs({ event, stage }: EventProps) {
  const name = (id: string) => teamName(event, id)
  const rounds = roundCount(stage)
  // The stage the event is in: the first Swiss stage that is seeded and not finished.
  const current = event.config.stages.find((s): s is SwissStage => {
    if (s.type !== 'swiss') return false
    const seeds = stageSeeds(event.teams.participants, s.id)
    if (seeds.length < s.teamCount) return false
    const played = event.results.matches.filter((m) => m.stageId === s.id)
    return currentRound(seeds, played, s) <= 5
  })
  const chain = useMemo(
    () =>
      current ? buildEventChain(event.config, event.teams.participants, current.id) : undefined,
    [event, current],
  )
  const swissRequest = (stage: SwissStage, stageChain: EventChain) => {
    const seeds = stageSeeds(event.teams.participants, stage.id)
    const rules = {
      winsToAdvance: stage.winsToAdvance,
      lossesToEliminate: stage.lossesToEliminate,
      initialPairing: stage.initialPairing,
    }
    const played = event.results.matches
      .filter((m) => m.stageId === stage.id)
      .map(({ round, teamA, teamB, winner }) => ({ round, teamA, teamB, winner }))
    const draw = currentDraw(event, stage.id, seeds, played, rules)
    return {
      ...modelRequest(event, stage),
      kind: 'swiss' as const,
      seeds,
      rules,
      format: stage.format,
      played,
      ...(draw ? { announced: draw.pairings } : {}),
      chain: stageChain,
    }
  }
  const swiss = current && chain ? swissRequest(current, chain) : undefined
  const sim = useStageSimulation(swiss)
  const eventOdds = sim.prediction?.event
  const stageOf = (teamId: string) => {
    const entry = event.teams.participants.find((p) => p.teamId === teamId)?.entryStage
    return event.config.stages.find((s) => s.id === entry)?.name ?? ''
  }
  const note = unverifiedNote(eventOdds?.unverifiedVeto ?? [])

  // The playoffs are seeded from the last Swiss stage (its name comes from the config).
  const lastSwiss = event.config.stages.filter((s) => s.type === 'swiss').at(-1)
  // Placeholder seeds "1".."8" for the empty bracket.
  const slots = stage.bracket.flat().map((_, i) => String(i + 1))
  let skeleton: BracketMatch[] = []
  let bracketError: string | undefined
  try {
    skeleton = resolveBracket(slots, stage, () => undefined)
  } catch (error) {
    bracketError = error instanceof Error ? error.message : String(error)
  }

  return (
    <Page rough={sim.running}>
      <Header stage={stage} />
      {(bracketError ?? sim.error) && (
        <p className="text-sm font-semibold text-ink" role="alert">
          {bracketError ?? sim.error}
        </p>
      )}
      <section aria-label="Playoff bracket" className="min-w-0">
        <BracketHeading running={sim.running}>
          <span>The seeds are set when {lastSwiss?.name ?? 'the last Swiss stage'} ends.</span>
        </BracketHeading>
        <PlayoffBracket
          matches={skeleton}
          rounds={rounds}
          kinds={new Map()}
          scores={new Map()}
          pending={new Map()}
          name={(slot) => `Seed ${slot}`}
          seedOf={() => undefined}
          slotsOnly
        />
      </section>
      <section className="max-w-4xl">
        <SectionHeader title="Projected title odds" />
        {!current ? (
          <p className="text-sm text-ink-3">No Swiss stage is running.</p>
        ) : eventOdds ? (
          <PlayoffOddsTable
            tagLabel="Starts in"
            columns={[
              { label: 'Playoffs', title: 'Reaches the playoffs (whole-event simulation)' },
              { label: 'Title', title: 'Wins the Major (whole-event simulation)', strong: true },
            ]}
            rows={[...eventOdds.teams]
              .sort((a, b) => (b.pTitle ?? 0) - (a.pTitle ?? 0) || b.pPlayoffs - a.pPlayoffs)
              .map((t) => ({
                teamId: t.teamId,
                tag: stageOf(t.teamId),
                values: [t.pPlayoffs, t.pTitle],
              }))}
            name={name}
            {...(note ? { note } : {})}
          />
        ) : (
          <p className="text-sm text-ink-3">Simulating…</p>
        )}
      </section>
    </Page>
  )
}
