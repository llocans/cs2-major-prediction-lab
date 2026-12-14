import { ModelRecord } from '../components/ModelRecord.tsx'
import { NextMatchList } from '../components/NextMatchList.tsx'
import { Page, SectionHeader } from '../components/Page.tsx'
import { StageBoxes } from '../components/StageBoxes.tsx'
import { ChampionBlock, FinalStandings } from '../components/Standings.tsx'
import { TitleRace } from '../components/TitleRace.tsx'
import { type EventData, type EventSummary, eventToday } from '../lib/data.ts'
import {
  nextMatches,
  oddsBeforeStages,
  predictionRows,
  stageBoxes,
  standings,
  titleRace,
} from '../lib/overview.ts'

/**
 * An event's overview, in one of three states (docs/visual-upgrade-plan.md, "Pages"): live or
 * about to start (`EvOverview`), finished (`EvOverviewDone`), and a backtest not run yet
 * (`EvBacktest`). The banner above holds the event's name (the page's h1).
 */
export function OverviewPage({ event, summary }: { event: EventData; summary: EventSummary }) {
  const { config, results, snapshots, bookmakerOdds } = event
  const boxes = stageBoxes(config, results.matches, eventToday(config))
  const next = nextMatches(config, results.matches, snapshots, bookmakerOdds)
  const rows = predictionRows(config, results.matches, snapshots)
  if (config.backtest && snapshots.length === 0) {
    return (
      <Page className="gap-11 pb-10">
        <BacktestNotRun />
        <ChampionBlock event={event} summary={summary} said={[]} />
        <ModelRecord eventId={config.id} rows={rows} backtest />
        <StageBoxes event={event} boxes={boxes} next={[]} />
      </Page>
    )
  }
  if (summary.status === 'finished') {
    const playoffs = config.stages.find((s) => s.type === 'single-elimination')
    const champion = summary.final?.winner
    return (
      <Page className="gap-11 pb-10">
        <ChampionBlock
          event={event}
          summary={summary}
          said={champion ? oddsBeforeStages(config, snapshots, champion) : []}
        />
        {playoffs?.type === 'single-elimination' && (
          <FinalStandings event={event} standings={standings(playoffs, results.matches)} />
        )}
        <StageBoxes event={event} boxes={boxes} next={[]} />
        <ModelRecord eventId={config.id} rows={rows} />
      </Page>
    )
  }
  const race = titleRace(config, results.matches, snapshots, bookmakerOdds)
  return (
    <Page className="gap-11 pb-10">
      <StageBoxes event={event} boxes={boxes} next={next} />
      <NextMatchList event={event} matches={next} />
      {race && race.teams.length > 0 ? (
        <TitleRace event={event} race={race} />
      ) : (
        <section>
          <SectionHeader title="Who wins?" />
          <p className="text-sm text-ink-3">
            No title chances yet: the latest saved prediction does not cover every team still in the
            event.
          </p>
        </section>
      )}
      <ModelRecord eventId={config.id} rows={rows} />
    </Page>
  )
}

function BacktestNotRun() {
  return (
    <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-md border border-rule-2 bg-paper-2 p-4">
      <h2 className="font-display text-[22px] font-bold uppercase">Backtest not run yet</h2>
      <p className="min-w-0 max-w-prose flex-[1_1_480px] text-sm leading-relaxed text-ink-2">
        We will replay this event with the model as it stood before each match, scored on the real
        results. Until then every number here reads TBA. Pick'Em and Market odds are left out: a
        backtest has no picks and no saved bookmaker odds.
      </p>
    </section>
  )
}
