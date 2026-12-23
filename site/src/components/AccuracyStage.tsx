/** A stage row of the Accuracy tab, opened (canvas `AccStageOpen`). */
import { type CSSProperties, type ReactNode, useState } from 'react'
import type { VersionScore } from '../../../engine/track-record.ts'
import type { AccuracyMatch, AccuracyRound, ExpectedTeam, StageAccuracy } from '../lib/accuracy.ts'
import { type EventData, teamName, teamShortName } from '../lib/data.ts'
import { pct, shortDate } from '../lib/format.ts'
import { marketSide } from '../lib/track.ts'
import { CalibrationDots } from './CalibrationDots.tsx'
import { PickMark } from './PickMark.tsx'
import { SQUARE } from './SquareLegend.tsx'
import { TeamLogo } from './TeamLogo.tsx'

/** How a played match's card marks the favourite (lab, "accuracy-cards"). */
export type CardMarks = 'edge' | 'chip-outline' | 'chip-filled' | 'square'

const EDGE = {
  won: 'border-l-win-mark',
  close: 'border-l-loss-close',
  upset: 'border-l-loss',
  open: 'border-l-ink-4',
}

/** "v0.4" for "0.4.0": the versions never differ in the last digit. */
const shortVersion = (version: string) => `v${version.replace(/\.0$/, '')}`

const error = (brier: number) => brier.toFixed(3)

/** Who was closer on the same matches, in words; 0.005 apart or less reads as level. */
export function marketVerdict(model: number, market: number): string {
  const side = marketSide(model, market)
  if (side === 0) return 'About level with the market'
  return side < 0 ? 'The model was a little better' : 'The market was a little better'
}

export function StageDetail(props: { event: EventData; stage: StageAccuracy; marks?: CardMarks }) {
  const { event, stage, marks = 'edge' } = props
  // The extras the stage does not need at a glance, folded away until asked for.
  const [more, setMore] = useState(false)
  if (stage.scored === 0 && stage.rounds.length === 0) {
    return <p className="text-sm text-ink-3">No predictions saved for this stage yet.</p>
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-[minmax(0,.9fr)_minmax(0,1fr)_minmax(0,1.3fr)]">
        <Score stage={stage} />
        {stage.versions?.some((v) => v.matches > 0) && (
          <Versions versions={stage.versions} more={more} />
        )}
        {stage.stage.type === 'swiss' && <Expected event={event} stage={stage} more={more} />}
      </div>

      <button
        type="button"
        data-more
        aria-expanded={more}
        onClick={() => setMore((value) => !value)}
        className="-my-2 min-h-11 w-fit rounded-md border border-rule-2 px-4 text-sm font-semibold hover:over-hover"
      >
        {more ? 'Less detail' : 'More detail'}
      </button>

      {stage.rounds.length > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3">
          <span>
            {marks === 'edge' || marks === 'square'
              ? "Orange: the favourite's chance. Right: maps won."
              : '✓ ✗: did the favourite win. Right: maps won.'}
          </span>
          {stage.olderVersions.length > 0 && (
            <span>
              "older": the favourite's chance in {stage.olderVersions.map(shortVersion).join(' · ')}
              .
            </span>
          )}
          {more && <span>Error: the squared error of our chance (Brier), 0 is perfect.</span>}
        </p>
      )}

      <div
        className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,180px),1fr))] items-start gap-3 lg:grid-cols-[repeat(var(--rounds),minmax(0,1fr))]"
        // One column per round from a laptop up, never wider than a quarter.
        style={{ '--rounds': Math.max(4, stage.rounds.length) } as CSSProperties}
      >
        {stage.rounds.map((round) => (
          <Round key={round.round} event={event} round={round} more={more} marks={marks} />
        ))}
      </div>
      {more && stage.calibration.length > 0 && (
        <Card label={`Were the ${stage.stage.name} percentages honest?`} className="max-w-2xl">
          <CalibrationDots bins={stage.calibration} />
        </Card>
      )}
    </div>
  )
}

function Card(props: { label: string; children: ReactNode; className?: string }) {
  return (
    <section
      className={`flex flex-col gap-2 rounded-md border border-rule bg-box px-5 py-4 ${props.className ?? ''}`}
    >
      <h3 className="text-xs uppercase tracking-[0.06em] text-ink-3">{props.label}</h3>
      {props.children}
    </section>
  )
}

function Score({ stage }: { stage: StageAccuracy }) {
  const { scored, favouriteWon, brier, market, toPlay, forfeited, version } = stage
  return (
    <Card label={`${stage.stage.name} score`}>
      <p className="num font-display font-bold leading-none">
        <span className="text-[44px]">{scored ? favouriteWon : 'TBA'}</span>
        {scored > 0 && <span className="text-2xl text-ink-4"> / {scored}</span>}
      </p>
      <p className="num text-[13px] text-ink-2">
        {scored ? `favourites won (${pct(favouriteWon / scored)})` : 'no match played yet'}
        {toPlay > 0 && ` · ${toPlay} to play`}
        {forfeited > 0 && ` · ${forfeited} forfeited, not scored`}
      </p>
      {brier !== undefined && (
        <p className="num text-[13px] leading-relaxed text-ink-3">
          Our error <b className="text-accent">{error(brier)}</b>
          {market && market.matches === scored && (
            <>
              {' '}
              · market <b className="text-ink-2">{error(market.market)}</b>
            </>
          )}
          {' · '}coin flip 0.250
          {market && market.matches === scored && (
            <>
              <br />
              {marketVerdict(market.model, market.market)} this stage.
            </>
          )}
          {market && market.matches < scored && (
            <>
              <br />
              On the {market.matches} matches with odds: ours {error(market.model)}, market{' '}
              {error(market.market)}. {marketVerdict(market.model, market.market)} there.
            </>
          )}
        </p>
      )}
      {version && (
        <p className="num text-xs text-ink-4">Official odds: model {shortVersion(version)}</p>
      )}
    </Card>
  )
}

/** Official version first, then the older ones from the oldest. */
const inOrder = (versions: VersionScore[]) =>
  [...versions].sort((a, b) =>
    a.role === b.role ? a.version.localeCompare(b.version) : a.role === 'main' ? -1 : 1,
  )

function Versions({ versions, more }: { versions: VersionScore[]; more: boolean }) {
  const matches = versions[0]?.matches ?? 0
  // Bars share one scale, wide enough for a version worse than a coin flip.
  const scale = Math.max(0.3, ...versions.map((v) => v.brier ?? 0))
  return (
    <Card label={`Every version, same ${matches} ${matches === 1 ? 'match' : 'matches'}`}>
      {inOrder(versions).map((v) => (
        <div
          key={v.version}
          className="grid grid-cols-[40px_minmax(0,1fr)_44px] items-center gap-x-2.5 text-[13px]"
        >
          <span className={v.role === 'main' ? 'font-semibold text-accent' : 'text-ink-2'}>
            {shortVersion(v.version)}
          </span>
          <span className="h-2 rounded-sm bg-track" aria-hidden="true">
            <span
              className={`block h-full rounded-sm ${v.role === 'main' ? 'bg-accent-mark' : 'bg-ink-4'}`}
              style={{ width: `${((v.brier ?? 0) / scale) * 100}%` }}
            />
          </span>
          <span className={`num text-right ${v.role === 'main' ? 'font-semibold' : 'text-ink-3'}`}>
            {v.brier === undefined ? '–' : error(v.brier)}
          </span>
          <span className="num col-start-2 col-end-4 text-xs text-ink-4">
            {v.matches > 0 ? `favourite won ${v.hits} of ${v.matches}` : 'no shared match yet'}
            {more && v.bo1Map.of > 0 && ` · Bo1 map guessed ${v.bo1Map.right} of ${v.bo1Map.of}`}
          </span>
        </div>
      ))}
      <p className="text-xs text-ink-4">
        Average error, lower is better. Orange made the official odds.
      </p>
    </Card>
  )
}

function Expected(props: { event: EventData; stage: StageAccuracy; more: boolean }) {
  const { event, stage, more } = props
  const { expected } = stage
  const next = expected?.next ?? event.config.stages.find((s) => s.id === advanceTo(stage))?.name
  const target = next === 'Playoffs' ? 'the playoffs' : (next ?? 'the next stage')
  if (!expected) {
    return (
      <Card label={`Who we expected to reach ${target}`}>
        <p className="text-[13px] text-ink-3">Shown once the stage is finished.</p>
      </Card>
    )
  }
  const made = expected.top.filter((t) => t.advanced).length
  const chips = (teams: ExpectedTeam[]) =>
    teams.map((team) => (
      <li
        key={team.teamId}
        className="flex items-center gap-1.5 rounded-md border border-rule bg-fill px-2 py-1 text-xs"
        title={teamName(event, team.teamId)}
      >
        <TeamLogo teamId={team.teamId} />
        {teamShortName(event, team.teamId)}
        <span className="num text-ink-3">{pct(team.p)}</span>
        <span
          className={`font-bold ${team.advanced ? 'text-win' : 'text-loss'}`}
          aria-hidden="true"
        >
          {team.advanced ? '✓' : '✕'}
        </span>
        <span className="sr-only">{team.advanced ? 'advanced' : 'went out'}</span>
      </li>
    ))
  return (
    <Card label={`Who we expected to reach ${target}`}>
      <p className="num text-[13px] text-ink-2">
        <b className="text-ink">
          {made} of our top {expected.top.length}
        </b>{' '}
        made it. Chances from before round 1{more && `; error ${error(expected.brier)}`}.
      </p>
      <ul className="flex flex-wrap gap-1.5">{chips(expected.top)}</ul>
      {expected.fromLower.length > 0 && (
        <ul className="flex flex-wrap items-center gap-1.5">
          <li className="text-xs text-ink-4">Made it from lower:</li>
          {chips(expected.fromLower)}
        </ul>
      )}
      {more && expected.rest.length > 0 && (
        <ul className="flex flex-wrap items-center gap-1.5">
          <li className="text-xs text-ink-4">Also out:</li>
          {chips(expected.rest)}
        </ul>
      )}
    </Card>
  )
}

const advanceTo = (stage: StageAccuracy) =>
  stage.stage.type === 'swiss' ? stage.stage.advanceTo : undefined

function Round(props: { event: EventData; round: AccuracyRound; more: boolean; marks: CardMarks }) {
  const { event, round, more, marks } = props
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div>
        <h3 className="font-display text-base font-bold uppercase">{round.label}</h3>
        <p className="num text-xs text-ink-3">
          {round.scored > 0 &&
            `${round.favouriteWon} of ${round.scored} · error ${error(round.brier ?? 0)}`}
          {more && `${round.scored > 0 ? ' · ' : ''}saved ${shortDate(round.savedAt)}`}
        </p>
      </div>
      {round.matches.map((match) => (
        <MatchCard
          key={`${match.favourite}-${match.other}`}
          event={event}
          match={match}
          more={more}
          marks={marks}
        />
      ))}
    </section>
  )
}

function MatchCard(props: {
  event: EventData
  match: AccuracyMatch
  more: boolean
  marks: CardMarks
}) {
  const { event, match, more, marks } = props
  // Hover shows the reason on a computer; a touch screen needs a tap.
  const [why, setWhy] = useState(false)
  const played = match.winner !== undefined
  const upset = match.kind === 'upset'
  const note = [
    match.reason,
    upset && match.pWinner !== undefined ? `Upset: the winner had ${pct(match.pWinner)}.` : '',
  ]
    .filter(Boolean)
    // Each part is its own sentence.
    .map((part) => (part && /[.!?]$/.test(part) ? part : `${part}.`))
    .join(' ')
  // The card's last line: its tag, then format and error once "More detail" is on.
  const line = [
    match.tag,
    more && match.format.toUpperCase(),
    match.brier === undefined ? 'to play' : more && `error ${error(match.brier)}`,
  ]
    .filter(Boolean)
    .join(' · ')
  const row = (teamId: string, chance: number, favourite: boolean, maps: number | undefined) => {
    const lost = played && match.winner !== teamId
    const won = match.winner === teamId
    const chip = marks === 'chip-outline' || marks === 'chip-filled'
    const columns =
      marks === 'edge'
        ? 'grid-cols-[20px_minmax(0,1fr)_34px_14px] gap-[7px]'
        : 'grid-cols-[20px_minmax(0,1fr)_auto_10px] gap-1.5 lg:max-xl:gap-1'
    return (
      <div className={`grid items-center text-[13px] ${columns}`}>
        <TeamLogo teamId={teamId} />
        <span
          className={`truncate ${won ? 'font-semibold' : lost ? 'text-ink-4' : ''}`}
          title={teamName(event, teamId)}
        >
          {teamShortName(event, teamId)}
          {won && <span className="sr-only"> (won)</span>}
        </span>
        {chip && favourite && played ? (
          <span className="text-right">
            <PickMark
              pick={{ team: teamId, p: chance, verdict: won ? 'hit' : 'miss' }}
              upset={upset && marks === 'chip-filled'}
            />
          </span>
        ) : (
          <span
            className={`num text-right ${favourite ? 'font-semibold text-accent' : 'text-ink-4'} ${chip ? 'pr-1 text-xs' : ''} ${marks === 'square' ? 'flex items-center justify-end gap-1.5' : ''}`}
          >
            {pct(chance)}
            {/* The room of the mark above or below it, so the numbers line up. */}
            {chip && <span className="inline-block w-3.5" />}
            {marks === 'square' && (
              <span
                className={`box-border size-3 rounded-sm ${favourite ? SQUARE[match.kind] : ''}`}
              />
            )}
          </span>
        )}
        <span className={`num text-right ${won ? 'font-semibold' : 'text-ink-4'}`}>
          {maps ?? '–'}
        </span>
      </div>
    )
  }
  return (
    <article
      className={`flex flex-col gap-1.5 rounded-md border border-l-[3px] ${upset && marks === 'chip-outline' ? 'border-loss' : 'border-rule'} bg-box px-2.5 py-2 ${EDGE[match.kind]}`}
      title={note || undefined}
    >
      {row(match.favourite, match.p, true, match.maps?.[0])}
      {row(match.other, 1 - match.p, false, match.maps?.[1])}
      {(line !== '' || match.older.length > 0) && (
        <p className="num text-xs text-ink-4">
          {line}
          {match.older.length > 0 && (
            <>
              {line !== '' && <br />}
              older{' '}
              {match.older.map((p) => (p === undefined ? '–' : Math.round(p * 100))).join(' · ')}
            </>
          )}
        </p>
      )}
      {note && (
        <>
          <button
            type="button"
            aria-expanded={why}
            onClick={() => setWhy((value) => !value)}
            className="-my-1 min-h-6 w-fit text-xs font-semibold text-ink-2 underline underline-offset-2 max-md:-my-2 max-md:min-h-11"
          >
            {why ? 'Hide why' : 'Why?'}
          </button>
          {why && <p className="text-xs text-ink-2">{note}</p>}
        </>
      )}
    </article>
  )
}
