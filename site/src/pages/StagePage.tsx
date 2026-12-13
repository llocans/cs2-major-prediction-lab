import { useMemo } from 'react'
import type { SwissStage } from '../../../data/schemas/event-config.ts'
import { buildEventChain } from '../../../engine/event-chain.ts'
import { type KnownMatch, swissBracket } from '../../../engine/swiss/bracket.ts'
import { swissMatchFormat } from '../../../engine/swiss/format.ts'
import { stageSeeds } from '../../../engine/swiss/stage-seeds.ts'
import { BracketHeading, ChanceKey } from '../components/BracketHeading.tsx'
import { FreshnessBar } from '../components/FreshnessBar.tsx'
import { OddsTable } from '../components/OddsTable.tsx'
import { Page, PageHeader, SectionHeader } from '../components/Page.tsx'
import { SwissBracket } from '../components/SwissBracket.tsx'
import { TeamPanel } from '../components/TeamPanel.tsx'
import { TeamSheet } from '../components/TeamSheet.tsx'
import { WhatIfBar } from '../components/WhatIfBar.tsx'
import {
  type EventData,
  registry,
  stageParams,
  stageRatings,
  syncStatus,
  teamName,
  teamShortName,
} from '../lib/data.ts'
import { shortDate } from '../lib/format.ts'
import { finalOutlook, lockedEventSnapshot, withLockedEventOdds } from '../lib/locked.ts'
import { marketQuote, teamStageMatches } from '../lib/market.ts'
import { readWhatIf, toggleOverride, writeWhatIf } from '../lib/overrides.ts'
import { eventHref, setQuery } from '../lib/router.ts'
import { PHONE, useMediaQuery } from '../lib/useMediaQuery.ts'
import { stagePicks } from '../lib/verdict.ts'
import { currentDraw, modelRequest } from '../sim/requests.ts'
import { useStageSimulation } from '../sim/useSimulation.ts'

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

interface Props {
  event: EventData
  stage: SwissStage
  query: URLSearchParams
}

export function StagePage({ event, stage, query }: Props) {
  const phone = useMediaQuery(PHONE)
  const whatIf = readWhatIf(query)
  const name = (id: string) => teamName(event, id)
  const short = (id: string) => teamShortName(event, id)

  const real = event.results.matches.filter((m) => m.stageId === stage.id)

  const seeds = useMemo(
    () => stageSeeds(event.teams.participants, stage.id),
    [event.teams.participants, stage.id],
  )

  const chain = useMemo(
    () => buildEventChain(event.config, event.teams.participants, stage.id),
    [event, stage.id],
  )

  const rules = {
    winsToAdvance: stage.winsToAdvance,
    lossesToEliminate: stage.lossesToEliminate,
    initialPairing: stage.initialPairing,
  }

  const realKeys = new Set(real.map((m) => `${m.round}|${pairKey(m.teamA, m.teamB)}`))
  const known: KnownMatch[] = [
    ...real.map((m) => ({
      round: m.round,
      teamA: m.teamA,
      teamB: m.teamB,
      winner: m.winner,
      kind: 'real' as const,
    })),
    ...whatIf.overrides
      .filter((o) => !realKeys.has(`${o.round}|${pairKey(o.winner, o.loser)}`))
      .map((o) => ({
        round: o.round,
        teamA: o.winner,
        teamB: o.loser,
        winner: o.winner,
        kind: 'override' as const,
      })),
  ]

  // Valve's real draw for the current round (stored by the poller), for the bracket and the odds.
  const realPlayed = real.map(({ round, teamA, teamB, winner }) => ({
    round,
    teamA,
    teamB,
    winner,
  }))
  const realDraw = currentDraw(event, stage.id, seeds, realPlayed, rules)
  const played = known.map(({ round, teamA, teamB, winner }) => ({ round, teamA, teamB, winner }))
  // With what-ifs the current round can move on; the draw only counts for its own round.
  const simDraw = currentDraw(event, stage.id, seeds, played, rules)

  let bracketError: string | undefined
  let bracket: ReturnType<typeof swissBracket> = []
  try {
    bracket = swissBracket(seeds, known, rules, stage.format, realDraw)
  } catch (error) {
    bracketError = error instanceof Error ? error.message : String(error)
  }

  // useSimulation compares requests by value, so a new object per render is fine.
  const request = {
    ...modelRequest(event, stage),
    kind: 'swiss' as const,
    seeds,
    rules,
    format: stage.format,
    played,
    ...(simDraw ? { announced: simDraw.pairings } : {}),
    chain,
  }
  // A finished stage with locked odds needs no simulation: its table comes from the real results
  // and the snapshot saved when it ended.
  const locked = lockedEventSnapshot(stage, stageParams(stage).version, [
    ...event.snapshots,
    ...event.alongsideSnapshots,
  ])
  const final = locked ? finalOutlook(seeds, realPlayed, rules) : undefined
  const sim = useStageSimulation(bracketError || final ? undefined : request)
  const prediction = sim.prediction

  const pending = new Map((prediction?.matches ?? []).map((m) => [pairKey(m.teamA, m.teamB), m.pA]))
  const scores = new Map(
    real.map((m) => {
      const winsA = m.maps.filter((map) => map.scoreA > map.scoreB).length
      const score =
        m.maps.length === 1
          ? `${m.maps[0]?.scoreA}-${m.maps[0]?.scoreB}`
          : `${winsA}-${m.maps.length - winsA}`
      return [`${m.round}|${pairKey(m.teamA, m.teamB)}`, score]
    }),
  )

  // The model's pick before each finished match, from that round's snapshot (never edited).
  const picks = stagePicks(event.snapshots, event.results.matches, stage.id)

  // Each team's odds before round 1, to show how far they have moved since.
  const firstSnapshot = event.snapshots.find((s) => s.stageId === stage.id && s.beforeRound === 1)
  const start = new Map((firstSnapshot?.teams ?? []).map((t) => [t.teamId, t]))

  // No team is selected until the viewer picks one; picking the selected team again clears it.
  const selected = query.get('team') ?? ''
  const clearSelection = () => {
    const next = new URLSearchParams(query)
    next.delete('team')
    setQuery(next)
  }
  const select = (teamId: string) => {
    if (teamId === selected) {
      clearSelection()
      return
    }
    const next = new URLSearchParams(query)
    next.set('team', teamId)
    setQuery(next)
    // On a tablet the panel is not beside the bracket or table, so bring it into view (on a phone
    // it is a sheet). After the hash change has rendered, or the navigation cancels the scroll.
    if (!phone && window.matchMedia('(max-width: 1023px)').matches)
      window.setTimeout(() => {
        document
          .getElementById('team-panel')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 50)
  }
  // A finished stage shows Playoffs and Title as they stood when it ended (a frozen snapshot), so
  // it stays a record instead of repeating the current stage's live odds.
  const lockedNext = locked && event.config.stages.find((s) => s.id === locked.stageId)
  const live = final ?? prediction?.teams
  const teams = live && locked ? withLockedEventOdds(live, locked) : live
  const outlook = teams?.find((t) => t.teamId === selected)
  const next = prediction?.matches.find((m) => m.teamA === selected || m.teamB === selected)
  // Past the last round once the stage is finished.
  const currentRound = final ? Math.max(stage.rounds.length, 5) + 1 : prediction?.sim.currentRound
  const nextOpponent = next ? (next.teamA === selected ? next.teamB : next.teamA) : undefined
  const nextMarket =
    nextOpponent && currentRound !== undefined
      ? marketQuote(event, stage.id, currentRound, selected, nextOpponent)
      : undefined

  // The what-ifs that the bracket actually uses (a stale address may hold others).
  const forced = bracket
    .flatMap((r) => r.groups.flatMap((g) => g.matches))
    .filter((m) => m.kind === 'override' && m.winner !== undefined)
    .map((m) => ({
      winner: name(m.winner ?? ''),
      loser: name(m.winner === m.teamA ? m.teamB : m.teamA),
    }))
  const reset = () => setQuery(writeWhatIf(query, { overrides: [] }))
  const lockedOn = locked && shortDate(locked.createdAt.slice(0, 10))
  const oddsNote = locked
    ? `Locked ${lockedOn} · small numbers: change since round 1`
    : [
        currentRound !== undefined && currentRound <= 5 ? `Before round ${currentRound}` : '',
        forced.length > 0 ? 'what-if odds' : `ratings of ${shortDate(stageRatings(stage).asOf)}`,
        start.size > 0 ? 'small numbers: change since round 1' : '',
      ]
        .filter(Boolean)
        .join(' · ')

  const panel =
    selected === '' ? undefined : (
      <TeamPanel
        teamId={selected}
        ratings={stageRatings(stage)}
        seed={seeds.indexOf(selected) + 1 || undefined}
        outlook={outlook}
        next={next}
        nextRound={currentRound}
        nextMarket={nextMarket}
        matches={teamStageMatches(event, stage.id, selected)}
        name={name(selected)}
        short={short}
        shortFromVrs={(vrsName) => shortFromVrs(event, vrsName)}
        onClose={clearSelection}
        finished={final !== undefined}
        hint={!phone}
        {...(final && start.get(selected) ? { before: start.get(selected) } : {})}
      />
    )

  return (
    <Page rough={sim.running}>
      <PageHeader
        title={stage.name}
        subtitle={`${shortDate(stage.start)}–${shortDate(stage.end)}`}
        aside={
          <FreshnessBar
            sync={syncStatus}
            stage={stage}
            ratingsAsOf={stageRatings(stage).asOf}
            finished={final !== undefined}
            lead={currentRound === undefined ? undefined : roundStatus(currentRound, real)}
            {...(final && locked ? { lockedAt: locked.createdAt } : {})}
          />
        }
      >
        {(sim.error || bracketError) && (
          <p className="text-sm text-loss" role="alert">
            {bracketError ?? sim.error}
          </p>
        )}
      </PageHeader>

      <WhatIfBar picks={forced} onReset={reset} />

      <section aria-label="Swiss bracket" className="min-w-0">
        <BracketHeading running={sim.running}>
          {!final && <ChanceKey label="the model's chance to win" />}
          {picks.size > 0 && (
            <span>
              <span className="text-win">✓</span> <span className="text-loss">✗</span> the model's
              favourite won or lost
            </span>
          )}
          {/* A finished stage has no match left to play, so no what-ifs. */}
          {!final && <span>click a team's % in a match still to play for a what-if win</span>}
        </BracketHeading>
        <SwissBracket
          rounds={bracket}
          pending={pending}
          scores={scores}
          picks={picks}
          selected={selected}
          name={name}
          short={short}
          formatFor={(wins, losses) =>
            swissMatchFormat({ wins, losses }, { wins, losses }, rules, stage.format)
          }
          winsToAdvance={stage.winsToAdvance}
          lossesToEliminate={stage.lossesToEliminate}
          market={(round, team, opponent) => marketQuote(event, stage.id, round, team, opponent)}
          onSelect={select}
          onPick={(match, winner) => {
            const loser = winner === match.teamA ? match.teamB : match.teamA
            setQuery(writeWhatIf(query, toggleOverride(whatIf, match.round, winner, loser)))
          }}
        />
      </section>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0">
          <SectionHeader
            title={locked ? `Odds when ${stage.name} ended` : 'Odds now'}
            aside={
              <>
                {oddsNote}
                {locked && lockedNext && (
                  <>
                    {' · live odds are on '}
                    <a
                      className="underline decoration-rule underline-offset-2 hover:text-ink"
                      href={eventHref(
                        event.config.id,
                        lockedNext.type === 'swiss'
                          ? { tab: 'stage', stageId: lockedNext.id }
                          : { tab: 'playoffs' },
                      )}
                    >
                      {lockedNext.name}
                    </a>
                  </>
                )}
              </>
            }
          />
          {teams ? (
            <OddsTable
              teams={teams}
              selected={selected}
              name={name}
              short={short}
              start={start}
              onSelect={select}
              unverifiedVeto={locked ? locked.unverifiedVeto : prediction?.event?.unverifiedVeto}
              winsToAdvance={stage.winsToAdvance}
              lossesToEliminate={stage.lossesToEliminate}
              locked={locked !== undefined}
            />
          ) : (
            <p className="text-sm text-ink-3">Simulating…</p>
          )}
        </section>
        {phone ? (
          panel && (
            <TeamSheet label={`${name(selected)} details`} onClose={clearSelection}>
              {panel}
            </TeamSheet>
          )
        ) : (
          <div
            id="team-panel"
            className="order-first scroll-mt-4 lg:order-none lg:sticky lg:top-6 lg:self-start"
          >
            {panel ? (
              <div className="rounded-md bg-paper-2 p-5">{panel}</div>
            ) : (
              <p className="border-t border-rule pt-3 text-sm text-ink-3">
                Click a team in the bracket or the table to see its details.
              </p>
            )}
          </div>
        )}
      </div>
    </Page>
  )
}

/** "Round 2 next" before a round's first result, "Round 2 in progress" after it, then "Finished". */
function roundStatus(round: number, real: ReadonlyArray<{ round: number }>): string {
  if (round > 5) return 'Finished'
  return real.some((m) => m.round === round) ? `Round ${round} in progress` : `Round ${round} next`
}

/** Short name for a team as Valve's VRS tables write it, falling back to that name. */
function shortFromVrs(event: EventData, vrsName: string): string {
  const team = registry.teams.find(
    (t) => t.vrsName === vrsName || t.name === vrsName || t.aliases.some((a) => a.name === vrsName),
  )
  return team ? teamShortName(event, team.id) : vrsName
}
