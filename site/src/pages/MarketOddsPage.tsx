import { type ReactNode, useState } from 'react'
import type { MarketRule, Stage } from '../../../data/schemas/event-config.ts'
import { VOID_LEG } from '../../../engine/bet-slips.ts'
import { type GapLayer, type GapTerm, gapTerms, reasonTags } from '../../../engine/gap-parts.ts'
import {
  type MarketMatch,
  type MarketRound,
  type SkipReason,
  stageMarketPicks,
  type Tally,
} from '../../../engine/market-picks.ts'
import { roundCount } from '../../../engine/playoffs/bracket.ts'
import { allEventsPicks } from '../components/HomeValuePicks.tsx'
import { Page, PageHeader } from '../components/Page.tsx'
import { TeamLogo } from '../components/TeamLogo.tsx'
import { type EventData, teamName, teamShortName } from '../lib/data.ts'
import { pct, playoffRoundName, shortDate } from '../lib/format.ts'
import { displayOdds, sourceLabel } from '../lib/market.ts'
import { eventHref } from '../lib/router.ts'
import { type RoundSlips, roundSlips, type SlipView, stageSlipRecord } from '../lib/slips.ts'

/** "Round 2" in a Swiss stage; Quarterfinals, Semifinals, Final in a playoff stage. */
function roundTitle(stage: Stage | undefined, round: number): string {
  if (stage?.type !== 'single-elimination') return `Round ${round}`
  return playoffRoundName(round, roundCount(stage), stage.thirdPlaceDecider)
}

const SKIP_LABEL: Record<SkipReason, string> = {
  'no-odds': 'no odds',
  'small-edge': 'small edge',
  forfeit: 'forfeit',
  'little-data': 'little data',
}

/** A part of the model that works for the pick, and the same part working against it. */
const WHY_FOR: Record<GapLayer, string> = {
  rating: 'Stronger on paper',
  results: 'Form at this Major',
  maps: 'Better maps',
  news: 'Team news',
}
const WHY_AGAINST: Record<GapLayer, string> = {
  rating: 'Weaker on paper',
  results: 'Worse form at this Major',
  maps: 'Worse maps',
  news: 'Bad team news',
}

const CONFIDENCE_ORDER: Record<MarketMatch['confidence'], number> = { high: 0, medium: 1, low: 2 }
const CONFIDENCE_LABEL: Record<MarketMatch['confidence'], string> = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

/** For the narrow phone column. */
const CONFIDENCE_SHORT: Record<MarketMatch['confidence'], string> = {
  high: 'High',
  medium: 'Med',
  low: 'Low',
}

/** Most confident matches first, then the biggest gap between model and market. */
function byConfidence(a: MarketMatch, b: MarketMatch): number {
  return (
    CONFIDENCE_ORDER[a.confidence] - CONFIDENCE_ORDER[b.confidence] ||
    (b.edge?.value ?? -1) - (a.edge?.value ?? -1)
  )
}

/** "+8 pp": a probability difference in percentage points. */
const points = (value: number) => `+${Math.round(value * 100)} pp`

/** A skipped edge is under the rule's minimum, so it is rounded down: 4.6 reads "+4 pp", never 5. */
const shortOf = (value: number) => `+${Math.floor(value * 100 + 1e-6)} pp`

/** "+6.1" or "−1.0": profit in units, always signed. */
const unitsText = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}`

/** The model's picks against the market's margin-free prices, stage by stage, round by round. */
export function MarketOddsPage({ event, stageId }: { event: EventData; stageId?: string }) {
  const stages = event.config.stages
  // Pre-match odds where they were read before the round, the closing line for the rest.
  const odds = displayOdds(event.bookmakerOdds, event.benchmarks)
  // Each stage keeps its own rule (event config `marketRule`), so a later change never rewrites
  // an earlier stage's record. A stage without a rule has no picks (validate requires one once it
  // has odds).
  const records = stages.flatMap((s) =>
    s.marketRule
      ? [
          stageMarketPicks(
            s.id,
            s.marketRule,
            event.snapshots,
            odds,
            event.results.matches,
            event.gapParts,
          ),
        ]
      : [],
  )
  const latestWithOdds = [...records].reverse().find((r) => r.rounds.length > 0)
  const record = records.find((r) => r.stageId === stageId) ?? latestWithOdds ?? records[0]
  // Short names on narrow screens (design.md: short names in tight spots).
  const name = (id: string) => (
    <>
      <span className="sm:hidden">{teamShortName(event, id)}</span>
      <span className="hidden sm:inline">{teamName(event, id)}</span>
    </>
  )

  const stage = stages.find((s) => s.id === record?.stageId)

  return (
    <Page>
      <PageHeader
        title="Market odds"
        subtitle="The model against the betting market."
        size="section"
        aside={
          <nav aria-label="Stage" className="flex flex-wrap gap-0.5 text-sm">
            {stages.map((s) => (
              <a
                key={s.id}
                href={eventHref(event.config.id, { tab: 'market', stageId: s.id })}
                aria-current={s.id === record?.stageId ? 'page' : undefined}
                className={`rounded-md px-3 py-2 max-lg:inline-flex max-lg:min-h-11 max-lg:items-center ${s.id === record?.stageId ? 'bg-fill font-semibold text-ink' : 'text-ink-2 hover:text-ink'}`}
              >
                {s.name}
              </a>
            ))}
          </nav>
        }
      />

      <div className="flex flex-wrap items-start gap-10">
        <div className="flex min-w-0 flex-[999_1_720px] flex-col gap-6">
          {!record || record.rounds.length === 0 ? (
            <p className="text-sm text-ink-3">No odds logged for this stage yet.</p>
          ) : (
            <>
              {record.rule.note && (
                <p className="max-w-2xl text-sm font-semibold text-ink">{record.rule.note}</p>
              )}
              <StageSummary
                won={record.won}
                lost={record.lost}
                pending={record.pending}
                units={record.units}
                slips={stageSlipRecord(
                  event,
                  record.stageId,
                  record.rounds.map((r) => r.round),
                )}
              />
              <AllEventsLine />
              <div className="flex flex-col gap-5">
                {[...record.rounds].reverse().map((round, i) => (
                  <RoundSection
                    key={`${record.stageId}-${round.round}`}
                    round={round}
                    title={roundTitle(stage, round.round)}
                    rule={record.rule}
                    slips={roundSlips(event, record.stageId, round.round)}
                    open={i === 0}
                    name={name}
                    plainName={(id) => teamName(event, id)}
                  />
                ))}
              </div>
            </>
          )}
        </div>
        {record && stage && <PickExplainer rule={record.rule} stageName={stage.name} />}
      </div>
    </Page>
  )
}

/** "What a pick is" (canvas `EvMarket`), with the shown stage's own rule. */
function PickExplainer({ rule, stageName }: { rule: MarketRule; stageName: string }) {
  const edge = Math.round(rule.minEdge * 100)
  return (
    <aside
      aria-labelledby="pick-explainer"
      className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 rounded-md border border-rule bg-panel px-5 py-[18px]"
    >
      <h2
        id="pick-explainer"
        className="font-display text-[19px] font-bold uppercase tracking-[0.02em]"
      >
        What a pick is
      </h2>
      <p className="num max-w-prose text-sm leading-relaxed text-ink-2">
        A value pick is a team the model rates at least {edge} points higher than the market does.
        It is picked for the price, so it is often the underdog. It is not a tip on who wins.
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-[13px] text-ink-3">
        <dt className="font-semibold text-accent">Model</dt>
        <dd>our chance for each team</dd>
        <dt className="font-semibold text-ink-2">Market</dt>
        <dd>the market's chance, margin removed</dd>
        {rule.slips && (
          <>
            <dt className="font-semibold text-ink">Slips</dt>
            <dd>picks combined into one bet; Safer holds the likely ones, Risky the long shots</dd>
          </>
        )}
      </dl>
      <p className="num max-w-prose text-xs text-ink-4">
        {stageName} rule: +{edge} points over the market
        {rule.skipLittleData && '; matches with little data on a team are skipped'}.
      </p>
    </aside>
  )
}

/** The stage as a scoreboard: picks won and lost, units, slips won. */
function StageSummary(props: {
  won: number
  lost: number
  pending: number
  units: number
  slips: Map<SlipView['kind'], { slips: number; won: number; lost: number; units: number }>
}) {
  const { won, lost, pending, units } = props
  const slips = [...props.slips.values()].reduce(
    (t, s) => ({
      slips: t.slips + s.slips,
      won: t.won + s.won,
      lost: t.lost + s.lost,
      units: t.units + s.units,
    }),
    { slips: 0, won: 0, lost: 0, units: 0 },
  )
  const slipsDecided = slips.won + slips.lost
  const slipsPending = slips.slips - slipsDecided
  const decided = won + lost
  return (
    <div className="grid grid-cols-3 gap-0.5 overflow-hidden rounded-md border border-rule bg-rule">
      <Score
        label="Picks"
        value={
          decided > 0 ? (
            <>
              <span className="text-win">{won}</span>
              <span className="mx-1.5 text-ink-3">–</span>
              <span className="text-loss">{lost}</span>
            </>
          ) : (
            '–'
          )
        }
        notes={[pending > 0 ? `${pending} to play` : 'won – lost']}
      />
      <Score
        label="Units"
        value={decided > 0 ? unitsText(units) : '–'}
        notes={[
          decided > 0 && (
            <ReturnText
              units={units}
              stakes={decided}
              title="Profit over what was staked, 1 on every pick"
            />
          ),
        ]}
      />
      <Score
        label="Slips"
        value={slipsDecided > 0 ? `${slips.won}/${slipsDecided}` : '–'}
        title="Slips won of slips played"
        notes={
          slips.slips === 0
            ? ['none']
            : [
                slipsDecided > 0 && (
                  <ReturnText
                    units={slips.units}
                    stakes={slipsDecided}
                    title="Profit over what was staked, 1 on every slip"
                  />
                ),
                slipsPending > 0 && `${slipsPending} to play`,
              ]
        }
      />
    </div>
  )
}

/** Home's running record of every value pick, all events together, under the stage's own. */
function AllEventsLine() {
  const { won, lost, units } = allEventsPicks()
  if (won + lost === 0) return null
  return (
    <p className="num -mt-3 text-[13px] text-ink-3">
      All events: <span className="font-semibold text-win">{won} won</span> ·{' '}
      <span className="font-semibold text-loss">{lost} lost</span> ·{' '}
      <span className={`font-semibold ${units < 0 ? 'text-loss' : 'text-win'}`}>
        {unitsText(units)} units
      </span>
      , 1 unit on every pick
    </p>
  )
}

/**
 * "+9% return": profit from staking 1 on each played pick or slip at the odds used, over the
 * stakes. Green when up, red when down.
 */
function ReturnText(props: { units: number; stakes: number; title: string }) {
  const points = Math.round((props.units / props.stakes) * 100)
  return (
    <span
      className={`font-semibold ${points < 0 ? 'text-loss' : points > 0 ? 'text-win' : ''}`}
      title={props.title}
    >
      {points > 0 ? '+' : points < 0 ? '−' : ''}
      {Math.abs(points)}% return
    </span>
  )
}

/** One scoreboard cell: label above, number, then a short note on each line. */
function Score(props: { label: string; value: ReactNode; title?: string; notes: ReactNode[] }) {
  const notes = props.notes.filter((n) => n !== false && n !== undefined && n !== '')
  return (
    <div className="flex min-w-0 flex-col bg-panel px-3 py-4 sm:px-5">
      <span className="text-xs uppercase tracking-[0.06em] text-ink-4">{props.label}</span>
      <span
        className="num mt-2 font-display text-4xl font-bold leading-none sm:text-[44px]"
        title={props.title}
      >
        {props.value}
      </span>
      {notes.map((note, i) => (
        // The notes are fixed lines in a fixed order.
        // biome-ignore lint/suspicious/noArrayIndexKey: fixed order, never reordered
        <span key={i} className={`num text-[13px] text-ink-3 ${i === 0 ? 'mt-2' : ''}`}>
          {note}
        </span>
      ))}
    </div>
  )
}

/** Joins tally parts so a line breaks only after a dot: "2 won" or "3 to play" stay whole. */
const joinParts = (parts: readonly string[]) =>
  parts.map((part) => part.replaceAll(' ', '\u00a0')).join('\u00a0· ')

function tallyText(t: Tally): string {
  if (t.picks === 0) return 'no picks'
  const parts = [`${t.picks} ${t.picks === 1 ? 'pick' : 'picks'}`]
  if (t.won + t.lost > 0) parts.push(`${t.won} won`, `${t.lost} lost`)
  if (t.pending > 0 && t.won + t.lost > 0) parts.push(`${t.pending} to play`)
  if (t.won + t.lost > 0) parts.push(`${unitsText(t.units)} units`)
  return joinParts(parts)
}

function RoundSection(props: {
  round: MarketRound
  title: string
  rule: MarketRule
  slips: RoundSlips | undefined
  open: boolean
  name: (id: string) => ReactNode
  plainName: (id: string) => string
}) {
  const { round, title, rule, slips, open, name, plainName } = props
  return (
    <details open={open} className="group">
      <summary className="cursor-pointer list-none border-b border-rule-2 pb-2.5 sm:px-2 [&::-webkit-details-marker]:hidden">
        <span className="mr-3 inline-block w-2.5 text-[13px] text-ink-4" aria-hidden="true">
          <span className="group-open:hidden">▸</span>
          <span className="hidden group-open:inline">▾</span>
        </span>
        <h2 className="inline font-display text-[19px] font-bold uppercase tracking-[0.02em]">
          {title}
        </h2>
        {/* On a phone the tally takes its own line, under the title. */}
        <span className="num block pl-[22px] text-[13px] text-ink-3 sm:ml-3 sm:inline sm:pl-0">
          {tallyText(round)}
          {round.sources.length > 0 && (
            <>
              {' · '}
              <span className="whitespace-nowrap">
                {round.sources.map(sourceLabel).join(' + ')}
              </span>
            </>
          )}
          {round.readOn && (
            <>
              , <span className="whitespace-nowrap">read {shortDate(round.readOn)}</span>
            </>
          )}
        </span>
      </summary>
      <div className="overflow-x-auto">
        {/* Fixed column widths on wider screens, so the columns line up from round to round. */}
        <table className="w-full text-sm sm:table-fixed">
          <colgroup>
            <col className="sm:w-[31%] lg:w-auto" />
            <col className="sm:w-[10%] lg:w-[76px]" />
            <col className="sm:w-[10%] lg:w-[76px]" />
            <col className="sm:w-[15%] lg:w-[120px]" />
            <col className="sm:w-[24%] lg:w-[190px]" />
            <col className="sm:w-[10%] lg:w-[80px]" />
          </colgroup>
          <thead>
            <tr className="text-left text-xs text-ink-4">
              <th className="py-2 pr-1.5 font-normal sm:pr-2 sm:pl-2">Match</th>
              <th className="py-2 pr-1.5 text-right font-normal sm:pr-2">Model</th>
              <th
                className="py-2 pr-1.5 text-right font-normal sm:pr-2"
                title="The market's chance for each team with the margin removed (the two add up to 100%). The model never uses it."
              >
                Market
              </th>
              <th
                className="py-2 pr-1 pl-1 font-normal sm:pr-2 sm:pl-6"
                title="How sure the model is: high needs solid data on both teams and a clear favourite"
              >
                <span className="sm:hidden">Conf.</span>
                <span className="hidden sm:inline">Confidence</span>
              </th>
              <th
                className="py-2 pr-1 font-normal sm:pr-2"
                title={`The team the model gives at least ${Math.round(rule.minEdge * 100)} points more than the market, picked for the price (it can be the underdog).${rule.skipLittleData ? ' Matches with little tier-1 data on a team are skipped.' : ''}`}
              >
                <span className="sm:hidden">Pick</span>
                <span className="hidden sm:inline">Value pick</span>
              </th>
              <th className="py-2 text-right font-normal sm:pr-2">Result</th>
            </tr>
          </thead>
          {[...round.matches].sort(byConfidence).map((match) => (
            <MatchRows
              key={`${match.teamA}-${match.teamB}`}
              match={match}
              name={name}
              plainName={plainName}
            />
          ))}
        </table>
      </div>
      {slips && <SlipsBlock slips={slips} name={name} />}
    </details>
  )
}

function MatchRows(props: {
  match: MarketMatch
  name: (id: string) => ReactNode
  plainName: (id: string) => string
}) {
  const { match, name, plainName } = props
  const reasons = matchReasons(match)
  const [open, setOpen] = useState(false)
  const toggle = () => setOpen(!open)
  // A picked match opens and closes its reasons with a tap anywhere on it.
  const rowToggle = reasons !== undefined
  const sides = [
    { team: match.teamA, model: match.modelA, market: match.marketA },
    {
      team: match.teamB,
      model: 1 - match.modelA,
      market: match.marketA === undefined ? undefined : 1 - match.marketA,
    },
  ]
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the chevron button is the keyboard path; a row click is a mouse shortcut
    <tbody
      className={`border-t border-rule ${rowToggle ? 'cursor-pointer hover:over-hover' : ''}`}
      title={match.reason}
      onClick={rowToggle ? toggle : undefined}
    >
      {sides.map((side, i) => (
        <tr key={side.team}>
          <td className={`whitespace-nowrap pr-1 sm:pr-2 sm:pl-2 ${i === 0 ? 'pt-2.5' : 'pb-2.5'}`}>
            {rowToggle && i === 0 && (
              <button
                type="button"
                aria-expanded={open}
                aria-label={`Why ${match.pick ? plainName(match.pick) : 'this pick'}`}
                onClick={(e) => {
                  e.stopPropagation()
                  toggle()
                }}
                className="-mx-2 -my-1 mr-[calc(0.125rem-0.5rem)] inline-block w-[calc(0.625rem+1rem)] cursor-pointer rounded-sm px-2 py-1 text-xs text-ink-3 max-lg:-my-3 max-lg:-mx-3 max-lg:w-9 max-lg:py-3.5 max-lg:px-3 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink sm:mr-[calc(0.25rem-0.5rem)] sm:w-[calc(0.75rem+1rem)]"
              >
                {open ? '▾' : '▸'}
              </button>
            )}
            {!(rowToggle && i === 0) && (
              <span className="mr-0.5 inline-block w-2.5 sm:mr-1 sm:w-3" />
            )}
            <TeamLogo teamId={side.team} className="mr-1.5 align-middle sm:mr-2" />
            <span className={match.result?.winner === side.team ? 'font-semibold' : ''}>
              {name(side.team)}
            </span>
            {i === 0 && (
              <span className="ml-2 hidden text-[11px] uppercase tracking-[0.06em] text-ink-4 sm:inline">
                {match.format}
              </span>
            )}
          </td>
          <td
            className={`num pr-1.5 text-right font-display text-[17px] font-semibold text-accent sm:pr-2 sm:text-[19px] ${i === 0 ? 'pt-2.5' : 'pb-2.5'}`}
          >
            {pct(side.model)}
          </td>
          <td
            className={`num pr-1.5 text-right font-display text-[17px] text-ink-2 sm:pr-2 sm:text-[19px] ${i === 0 ? 'pt-2.5' : 'pb-2.5'}`}
          >
            {side.market === undefined ? '–' : pct(side.market)}
          </td>
          {i === 0 && (
            <>
              <td rowSpan={2} className="py-2.5 pr-1 pl-1 align-middle sm:pr-2 sm:pl-6">
                <ConfidenceCell confidence={match.confidence} />
              </td>
              <td rowSpan={2} className="py-2.5 pr-1 align-middle sm:pr-2">
                <PickCell match={match} name={name} />
              </td>
              <td
                rowSpan={2}
                className="num whitespace-nowrap py-2.5 text-right align-middle sm:pr-2"
              >
                {match.result ? (
                  match.result.score
                ) : (
                  <span className="whitespace-nowrap text-ink-3" title="To play">
                    <span className="sm:hidden">–</span>
                    <span className="hidden sm:inline">to play</span>
                  </span>
                )}
              </td>
            </>
          )}
        </tr>
      ))}
      {reasons && open && (
        <tr>
          <td colSpan={6} className="pb-3 sm:pl-7">
            <span className="flex flex-wrap items-center gap-1">
              {[...reasons.pros, ...reasons.cons].map((term) => (
                <ReasonTag key={term.part} term={term} />
              ))}
            </span>
          </td>
        </tr>
      )}
    </tbody>
  )
}

/** The pick's reasons: parts that add 3+ points toward it, and parts that take 3+ away. */
function matchReasons(match: MarketMatch): { pros: GapTerm[]; cons: GapTerm[] } | undefined {
  const { parts, pick, marketA } = match
  if (!parts || pick === undefined || marketA === undefined) return undefined
  const pickIsA = pick === match.teamA
  const tags = reasonTags(gapTerms(parts, pickIsA, pickIsA ? marketA : 1 - marketA))
  return tags.pros.length + tags.cons.length > 0 ? tags : undefined
}

const signedPoints = (value: number) =>
  `${value > 0 ? '+' : '−'}${Math.abs(Math.round(value * 100))}`

function ReasonTag({ term }: { term: GapTerm }) {
  const pro = term.value > 0
  return (
    <span
      className={`num inline-block whitespace-nowrap rounded-sm border px-2 py-0.5 text-xs ${pro ? 'border-transparent bg-fill text-ink' : 'border-rule text-ink-3'}`}
    >
      {pro ? WHY_FOR[term.part] : WHY_AGAINST[term.part]} {signedPoints(term.value)}
    </span>
  )
}

function PickCell({ match, name }: { match: MarketMatch; name: (id: string) => ReactNode }) {
  // Still to play and no odds yet: the bookmaker had not listed it when the round was read.
  if (match.skip === 'no-odds' && !match.result) {
    return <span className="text-xs text-ink-3">odds not read yet</span>
  }
  if (match.pick === undefined) {
    return (
      <span className="text-xs text-ink-3">
        skip · {SKIP_LABEL[match.skip ?? 'no-odds']}
        {match.skip === 'small-edge' && match.edge && (
          <span className="whitespace-nowrap"> {shortOf(match.edge.value)}</span>
        )}
      </span>
    )
  }
  // The space lets a narrow column put the edge on its own line.
  const edge = match.edge ? (
    <>
      {' '}
      <span className="num whitespace-nowrap text-xs text-ink-3">{points(match.edge.value)}</span>
    </>
  ) : null
  if (match.pickWon === undefined) {
    return (
      <span>
        <span className="font-semibold text-accent">{name(match.pick)}</span>
        {edge}
      </span>
    )
  }
  return (
    <span>
      <span className={`font-semibold ${match.pickWon ? 'text-win' : 'text-loss'}`}>
        {name(match.pick)}
        {match.pickWon ? '\u00a0✓' : '\u00a0✗'}
      </span>
      {edge}
    </span>
  )
}

/** High stands out in ink and bold, medium in plain ink, low muted. */
function ConfidenceCell({ confidence }: { confidence: MarketMatch['confidence'] }) {
  const style =
    confidence === 'high'
      ? 'font-bold text-ink'
      : confidence === 'medium'
        ? 'text-ink-2'
        : 'text-ink-3'
  return (
    <span className={`font-display text-sm uppercase tracking-wider ${style}`}>
      <span className="sm:hidden">{CONFIDENCE_SHORT[confidence]}</span>
      <span className="hidden sm:inline">{CONFIDENCE_LABEL[confidence]}</span>
    </span>
  )
}

const SLIP_LABEL: Record<SlipView['kind'], string> = {
  safer: 'Safer',
  riskier: 'Risky',
  extra: 'Extra',
}

const SLIP_TITLE: Record<SlipView['kind'], string> = {
  safer: 'Value picks the model expects to win (High or Medium confidence), combined',
  riskier: 'Value picks with less chance but a better price: underdogs and Low confidence picks',
  extra: 'Value picks left over after the first two slips',
}

/** A round's bet slips: picks, the model's chance that all win, combined odds and the result. */
function SlipsBlock({ slips, name }: { slips: RoundSlips; name: (id: string) => ReactNode }) {
  const oddsTitle =
    slips.odds === 'real'
      ? "Combined odds: the picks' odds multiplied"
      : "Combined odds: the picks' margin-free odds multiplied (real payouts are a little lower)"
  return (
    <div className="mt-7">
      <h3 className="mb-1.5 text-xs uppercase tracking-[0.06em] text-ink-4">Bet slip combos</h3>
      {slips.noSlip ? (
        <p className="mt-1 text-sm text-ink-3">No slip this round: {slips.noSlip}.</p>
      ) : (
        // One grid for all slips (each row a subgrid): the picks' column is as wide as the longest
        // picks, so the numbers follow them closely and still line up from slip to slip.
        <ul className="mt-1 sm:grid sm:grid-cols-[110px_minmax(0,max-content)_auto]">
          {slips.slips.map((slip) => (
            <li
              key={slipKey(slip)}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-rule py-3 text-sm sm:col-span-3 sm:grid sm:grid-cols-subgrid sm:gap-x-6 sm:px-2"
            >
              <span className="w-full shrink-0 sm:w-[110px]" title={SLIP_TITLE[slip.kind]}>
                <SlipKind slip={slip} />
              </span>
              {/* flex-auto, not flex-1: sized by its names, so on a narrow screen the numbers
                  wrap to their own line instead of squeezing the picks under them. */}
              <span className="min-w-0 flex-auto">
                {slip.legs.map((leg, i) => (
                  <span key={leg.pick}>
                    {i > 0 && <span className="mx-1 text-ink-3">+</span>}
                    <span className={`font-semibold ${legStyle(slip, i)}`}>
                      {name(leg.pick)}
                      {legMark(slip, i)}
                    </span>
                  </span>
                ))}
              </span>
              {/* One group, so the numbers wrap together and line up from slip to slip. */}
              <span className="num grid w-full grid-cols-3 gap-x-3 whitespace-nowrap sm:flex sm:w-auto sm:gap-x-4">
                <span
                  className="text-ink-2 sm:w-[100px] sm:text-right"
                  title="The model's chance that every pick wins"
                >
                  all win {pct(slip.outcome.chanceAll)}
                </span>
                <span className="text-ink-2 sm:w-[90px] sm:text-right" title={oddsTitle}>
                  {slip.outcome.odds !== undefined && `odds ${slip.outcome.odds.toFixed(2)}`}
                </span>
                <span className="text-right sm:w-[100px]">
                  <SlipResult slip={slip} />
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const slipKey = (slip: SlipView) => `${slip.kind}-${slip.legs.map((l) => l.pick).join('-')}`

/** A leg's colour: accent while to play, then won or lost, with ✓ or ✗ (`legMark`). */
function legStyle(slip: SlipView, i: number): string {
  const winner = slip.winners[i]
  const pick = slip.legs[i]?.pick
  if (winner === VOID_LEG) return 'text-ink-3'
  return winner === undefined ? 'text-accent' : winner === pick ? 'text-win' : 'text-loss'
}

/** A played leg's ✓ or ✗, so won and lost differ by more than colour. */
function legMark(slip: SlipView, i: number): string {
  const winner = slip.winners[i]
  if (winner === undefined || winner === VOID_LEG) return ''
  return winner === slip.legs[i]?.pick ? '\u00a0✓' : '\u00a0✗'
}

/** "SAFER" in small caps, with "one pick" when the slip has a single leg. */
function SlipKind({ slip }: { slip: SlipView }) {
  return (
    <span className="font-display text-[15px] font-bold uppercase tracking-[0.08em] text-ink">
      {SLIP_LABEL[slip.kind]}
      {slip.legs.length === 1 && (
        <span className="ml-1 font-sans font-normal normal-case tracking-normal text-ink-3">
          one pick
        </span>
      )}
    </span>
  )
}

function SlipResult({ slip }: { slip: SlipView }) {
  if (slip.outcome.status === 'pending') return <span className="text-ink-3">to play</span>
  if (slip.outcome.status === 'void') return <span className="text-ink-3">forfeit</span>
  return (
    <span className={`font-semibold ${slip.outcome.status === 'won' ? 'text-win' : 'text-loss'}`}>
      {slip.outcome.status === 'won' ? 'won' : 'lost'}
      {slip.outcome.units !== undefined && ` ${unitsText(slip.outcome.units)}`}
    </span>
  )
}
