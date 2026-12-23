import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  type EventData,
  highlights,
  latestForms,
  loadEvent,
  mapStats,
  officialRatings,
  params,
  ratingHistory,
  ratingsReplayedUntil,
  shortFromVrs,
  teamNotesById,
} from '../lib/data.ts'
import { kickoffLabel, pct, shortDate, zoneLabel } from '../lib/format.ts'
import { oddsBeforeStages } from '../lib/overview.ts'
import { eventHref } from '../lib/router.ts'
import { latestEvent } from '../lib/team-history.ts'
import {
  filterTeams,
  followedEvents,
  latestStarted,
  moveStart,
  movesSince,
  shortName,
  type TeamRow,
  teamHref,
  teamRows,
} from '../lib/team-list.ts'
import {
  mapStrengths,
  type RoadMatch,
  ratingScale,
  ratingSeries,
  teamResults,
  teamRoad,
} from '../lib/teams.ts'
import { chanceVerdict } from '../lib/verdict.ts'
import { PickChip } from './PickMark.tsx'
import { TeamLogo } from './TeamLogo.tsx'
import { FormSquares, RankMove } from './TeamMarks.tsx'

type Followed = (typeof followedEvents)[number]

/**
 * One team (canvas `TeamFuria`, `PhTeamPanel`): a panel over the dimmed list, full screen on a
 * phone. A modal `<dialog>`, so focus stays inside; Esc, ✕ or a click outside goes back to the list.
 */
export function TeamProfile(props: {
  teamId: string
  query: URLSearchParams
  /** Opened from the list on screen: closing steps back to it, so no entry is left behind. */
  fromList: boolean
}) {
  const { teamId, query, fromList } = props
  const ref = useRef<HTMLDialogElement>(null)
  const listed = filterTeams(query).rows
  // Previous and next walk the list as filtered; a team outside it walks the whole list.
  const list = listed.some((r) => r.teamId === teamId) ? listed : teamRows
  const at = list.findIndex((r) => r.teamId === teamId)
  const row = list[at]
  // Replaces the address, so Back leaves the panel instead of stepping through teams.
  const go = (to: string) => window.location.replace(teamHref(to, query))
  const close = () => {
    if (fromList) window.history.back()
    else window.location.replace(teamHref(undefined, query))
  }

  // A layout effect, so the dialog closes while still on the page and focus returns to its card.
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    // Focus the panel, not its first button: a touch screen would draw a ring around that one.
    dialog?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      dialog?.close()
    }
  }, [])

  // Another team starts at its top.
  useEffect(() => {
    if (teamId) ref.current?.scrollTo(0, 0)
  }, [teamId])

  if (!row) return null
  const before = list[at - 1]
  const after = list[at + 1]

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard closes it with Esc (onCancel).
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={row.name}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[920px] overflow-y-auto overscroll-contain bg-page text-ink backdrop:bg-banner/75 md:border-l md:border-rule-2"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      // A click on the backdrop reaches the dialog itself, left of its box.
      onClick={(e) => e.target === ref.current && e.clientX < e.currentTarget.offsetLeft && close()}
    >
      <div
        className="sticky top-0 z-10 flex items-center gap-2 border-b border-rule bg-panel px-2 py-1.5 md:gap-3 md:px-6 md:py-3"
        data-spread="the panel's bar: back at its start, stepping and close at its end"
      >
        <button
          type="button"
          onClick={close}
          className="inline-flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium md:min-h-10 md:border md:border-rule-2 md:px-3.5"
        >
          <span aria-hidden="true">←</span> All teams
        </button>
        <p className="num flex-1 text-right text-xs text-ink-3 max-md:text-center md:text-[13px]">
          <span className="max-md:hidden">Team </span>
          {at + 1} of {list.length}
        </p>
        <StepButton label="Previous team" team={before} go={go} side="left" />
        <StepButton label="Next team" team={after} go={go} side="right" />
        <button
          type="button"
          onClick={close}
          className="flex h-11 w-11 items-center justify-center text-2xl text-ink-3 hover:text-ink md:h-10 md:w-10"
          aria-label="Close"
          title="Close"
        >
          ×
        </button>
      </div>
      <Body key={teamId} row={row} />
    </dialog>
  )
}

function StepButton(props: {
  label: string
  team: TeamRow | undefined
  go: (teamId: string) => void
  side: 'left' | 'right'
}) {
  const { label, team, go, side } = props
  return (
    <button
      type="button"
      disabled={!team}
      onClick={() => team && go(team.teamId)}
      aria-label={team ? `${label}: ${team.name}` : label}
      className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-rule-2 px-3 text-[13px] font-medium disabled:border-rule disabled:text-ink-4 md:h-10 md:min-w-10"
    >
      {side === 'left' && <span aria-hidden="true">‹</span>}
      {team && (
        <span className="flex items-center gap-2 max-lg:hidden">
          <TeamLogo teamId={team.teamId} />
          {team.short}
        </span>
      )}
      {side === 'right' && <span aria-hidden="true">›</span>}
    </button>
  )
}

function Body({ row }: { row: TeamRow }) {
  const { teamId } = row
  const notes = teamNotesById[teamId] ?? {}
  const form = latestForms.get(teamId)
  // A backtest only replays a past event: no block of its own.
  const events = followedEvents.filter(
    (e) => !e.config.backtest && e.teams.participants.some((p) => p.teamId === teamId),
  )
  const last = teamResults(teamId, followedEvents).slice(-5)

  return (
    <div className="flex flex-col gap-5 px-4 py-5 md:gap-6 md:px-7 md:py-6">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-4 md:gap-x-12">
        <span className="flex min-w-0 items-center gap-5">
          <TeamLogo teamId={teamId} size="hero" className="md:h-20 md:w-20" />
          <div className="min-w-0">
            <h2 className="font-display text-[40px] font-bold uppercase leading-[0.95] md:text-[52px]">
              {row.name}
            </h2>
            <p className="num mt-2 text-xs text-ink-2 md:text-[13px]">
              {[form && `VRS #${form.vrs.rank}`, `coach ${notes.coach ?? 'TBA'}`]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <p className="num mt-1 text-xs text-ink-3">
              {[
                form && `Valve ranking ${shortDate(form.asOf)}`,
                notes.coachDate && `coach read ${shortDate(notes.coachDate)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </span>
        <dl className="grid w-full grid-cols-2 gap-2.5 md:w-auto md:gap-7">
          <div className="rounded-md border border-rule bg-panel px-3.5 py-3 md:border-0 md:bg-transparent md:p-0">
            <dt className={LABEL}>Rating</dt>
            <dd className="num mt-1.5 font-display text-[34px] font-bold leading-none md:text-[40px]">
              {Math.round(row.rating)}
            </dd>
            <dd className="num mt-1 flex items-center gap-1.5 text-xs text-ink-3">
              #{row.rank} of {teamRows.length}
              <RankMove move={row.move} since={movesSince} />
            </dd>
          </div>
          <div className="rounded-md border border-rule bg-panel px-3.5 py-3 md:border-0 md:bg-transparent md:p-0">
            <dt className={LABEL}>Form</dt>
            <dd className="mt-2.5 flex">
              <FormSquares results={last} name={shortName} size="lg" />
            </dd>
            <dd className="num mt-2 text-xs text-ink-3">
              last {last.length} {last.length === 1 ? 'match' : 'matches'}
            </dd>
          </div>
        </dl>
      </header>

      {events.map((event) => (
        <EventBlock key={event.config.id} teamId={teamId} event={event} />
      ))}

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <MapCard teamId={teamId} />
        <div className="flex min-w-0 flex-col gap-4">
          <RatingCard teamId={teamId} />
          <LineupCard teamId={teamId} />
        </div>
      </div>

      <BeforeForm teamId={teamId} />

      <p className="max-w-prose text-xs text-ink-3">
        Ratings and chances: model v{params.version}, ratings updated{' '}
        {shortDate(officialRatings.asOf)}. Results: Liquipedia (CC BY-SA 3.0).
      </p>
    </div>
  )
}

/** One event: the team's road through it as match cards. */
function EventBlock({ teamId, event }: { teamId: string; event: Followed }) {
  const [data, setData] = useState<EventData>()
  const [failed, setFailed] = useState(false)
  const id = event.config.id
  useEffect(() => {
    let live = true
    loadEvent(id).then(
      (loaded) => live && setData(loaded),
      () => live && setFailed(true),
    )
    return () => {
      live = false
    }
  }, [id])

  const outcome = latestEvent(teamId, [event])
  const playing = outcome?.playingNow === true
  const latest = highlights.get(id)?.latest
  const titleNow = playing ? latest?.titleOdds.find((t) => t.teamId === teamId)?.p : undefined
  const titleBefore =
    event.status === 'finished' && data
      ? oddsBeforeStages(data.config, data.snapshots, teamId).at(0)
      : undefined
  const upcoming =
    playing && latest && data
      ? latest.nextMatches.map((m) => ({
          ...m,
          stageId: latest.stageId,
          round: latest.beforeRound,
          startsAt: data.bookmakerOdds.find(
            (o) =>
              o.stageId === latest.stageId &&
              o.round === latest.beforeRound &&
              [m.teamA, m.teamB].includes(o.teamA) &&
              [m.teamA, m.teamB].includes(o.teamB),
          )?.startsAt,
        }))
      : []
  const road = data
    ? teamRoad(teamId, data.config, data.results.matches, data.snapshots, upcoming)
    : []

  return (
    <section
      className={`flex flex-col gap-3.5 rounded-md border border-l-[3px] border-rule bg-panel p-3.5 md:px-5 md:py-4 ${playing ? 'border-l-live' : event.status === 'finished' ? 'border-l-win-mark' : 'border-l-rule-2'}`}
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5">
        <h3 className="flex items-center gap-2.5 text-sm font-semibold">
          <StatusBadge status={event.status} />
          <a
            href={eventHref(id, { tab: 'overview' })}
            className="hover:underline max-lg:inline-flex max-lg:min-h-11 max-lg:items-center max-lg:-my-3"
          >
            {event.config.name}
          </a>
        </h3>
        <p className="num text-[13px] text-ink-3">
          {outcome && <span className="text-ink-2">{outcome.result}</span>}
          {titleNow !== undefined && (
            <>
              {' '}
              · Title odds <b className="text-accent">{pct(titleNow, 1)}</b>
            </>
          )}
          {titleBefore && (
            <>
              {' '}
              · Title odds before{' '}
              {titleBefore.stage.type === 'single-elimination'
                ? 'the playoffs'
                : titleBefore.stage.name}{' '}
              <b className="text-accent">{pct(titleBefore.p, 1)}</b>
            </>
          )}
        </p>
      </div>
      {road.length > 0 ? (
        <>
          <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {road.map((match) => (
              <MatchCard key={match.key} match={match} />
            ))}
          </ul>
          <p className="num text-[11px] text-ink-3">
            % is our chance for this team before the match.
            {road.some((m) => !m.result && m.startsAt) &&
              ` Times in your time zone (${zoneLabel(new Date())}).`}
          </p>
        </>
      ) : (
        <p className="text-[13px] text-ink-3">
          {failed
            ? 'Could not load this event.'
            : !data
              ? 'Loading…'
              : event.status === 'finished'
                ? 'No results for this event yet.'
                : 'No match played or drawn yet.'}
        </p>
      )}
    </section>
  )
}

function MatchCard({ match }: { match: RoadMatch }) {
  const { result } = match
  const edge = result ? (result.won ? 'border-t-win-mark' : 'border-t-loss') : 'border-t-ink-4'
  return (
    <li
      className={`flex min-w-0 flex-col gap-1.5 rounded-md border border-t-2 border-rule bg-box px-2.5 py-2.5 max-sm:px-2 ${edge}`}
    >
      <span className="flex items-baseline justify-between gap-1">
        <span className="text-[11px] uppercase tracking-wide text-ink-3 max-sm:tracking-normal">
          {match.label}
        </span>
        {match.p !== undefined && <Chance p={match.p} won={result?.won} />}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold">
        <TeamLogo teamId={match.opponent} />
        <span className="min-w-0">{shortName(match.opponent)}</span>
      </span>
      <span
        className={`num text-xs font-semibold ${result ? (result.won ? 'text-win' : 'text-loss') : 'text-ink-2'}`}
      >
        {result
          ? `${result.won ? 'Won' : 'Lost'} ${result.score}`
          : match.startsAt
            ? kickoffLabel(match.startsAt, new Date())
            : `${match.format === 'bo1' ? 'Bo1' : match.format === 'bo3' ? 'Bo3' : 'Bo5'} · to play`}
      </span>
    </li>
  )
}

/**
 * Our chance before the match. Once played, marked as in the brackets only when we picked this
 * team: green ✓ if it won, red ✗ if it lost.
 */
function Chance({ p, won }: { p: number; won: boolean | undefined }) {
  const verdict = won === undefined ? undefined : chanceVerdict(p, won)
  const title = "The model's chance for this team before the match"
  const size = 'font-display text-base font-bold leading-none'
  if (verdict === undefined)
    return (
      <span
        className={`num ${size} ${won === undefined ? 'text-accent' : 'text-ink-3'}`}
        title={title}
      >
        {pct(p)}
      </span>
    )
  return (
    // Pulled out by its own padding, so the card is as high and its text as far right as without it.
    <PickChip won={verdict === 'hit'} className={`-my-px -mr-1 ${size}`} title={title}>
      {pct(p)}
      <span className="inline-block w-3.5 text-right">{verdict === 'hit' ? '✓' : '✗'}</span>
    </PickChip>
  )
}

function StatusBadge({ status }: { status: Followed['status'] }) {
  const style = {
    live: 'bg-live text-live-ink',
    finished: 'border border-win text-win',
    upcoming: 'border border-rule-2 text-ink-2',
  }[status]
  return (
    <span
      className={`rounded-sm px-1.5 py-px font-display text-[11px] font-bold uppercase tracking-[0.12em] ${style}`}
    >
      {status}
    </span>
  )
}

function Card(props: { title: string; note?: ReactNode; className?: string; children: ReactNode }) {
  const { title, note, className = '', children } = props
  return (
    <section
      className={`rounded-md border border-rule bg-panel p-3.5 md:px-5 md:py-4 ${className}`}
    >
      <div className="mb-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="font-display text-[19px] font-bold uppercase tracking-[0.02em]">{title}</h3>
        {note && <p className="num text-[11px] text-ink-3">{note}</p>}
      </div>
      {children}
    </section>
  )
}

function MapCard({ teamId }: { teamId: string }) {
  const stats = mapStats.get(teamId)
  const maps = mapStrengths(
    latestStarted?.config.mapPool ?? [],
    officialRatings.teams[teamId]?.maps,
    stats?.maps,
  )
  // Half the bar is the largest offset the model allows.
  const width = (offset: number) =>
    (Math.min(Math.abs(offset), params.maps.maxOffset) / params.maps.maxOffset) * 50
  return (
    // The rows share the height of the two cards beside it: no empty block under the last.
    <Card title="Map strength" note="rating vs its average · record" className="flex flex-col">
      <ul className="grid flex-1 auto-rows-fr">
        {maps.map((m) => (
          <li
            key={m.map}
            className="grid grid-cols-[62px_minmax(0,1fr)_36px_42px] items-center gap-2.5 py-1.5"
          >
            <span className="text-[13px] font-medium">{m.name}</span>
            <span className="relative block h-3 rounded-sm bg-track" aria-hidden="true">
              <span className="absolute -top-0.5 -bottom-0.5 left-1/2 w-px bg-rule-2" />
              {m.offset !== undefined && (
                <span
                  className={`absolute inset-y-0 rounded-sm bg-accent-mark`}
                  style={{
                    left: `${m.offset >= 0 ? 50 : 50 - width(m.offset)}%`,
                    width: `${width(m.offset)}%`,
                  }}
                />
              )}
            </span>
            <span
              className={`num text-right font-display text-[15px] font-bold ${m.offset === undefined ? 'text-ink-3' : 'text-ink'}`}
            >
              {m.offset === undefined
                ? '–'
                : `${m.offset >= 0 ? '+' : '−'}${Math.abs(Math.round(m.offset))}`}
            </span>
            <span className="num text-right text-[11px] text-ink-3">
              {m.record ? `${m.record.won}-${m.record.lost}` : '–'}
            </span>
          </li>
        ))}
      </ul>
      <p className="num mt-2 text-[11px] text-ink-3">
        {stats
          ? `Record ${shortDate(stats.window.from)} to ${shortDate(stats.window.to)}, ${stats.filter} (HLTV, read ${shortDate(stats.source.retrievedAt)}).`
          : 'Record: TBA.'}
      </p>
    </Card>
  )
}

/** The rating at the start of the latest event and after each of the team's matches since. */
function RatingCard({ teamId }: { teamId: string }) {
  const event = latestStarted
  const matches = event?.results.matches.filter((m) => m.teamA === teamId || m.teamB === teamId)
  const series = ratingSeries(ratingHistory, moveStart, teamId, new Set(matches?.map((m) => m.id)))
  const [start] = series
  const end = series.at(-1)
  if (!event || !start || !end) {
    return (
      <Card title="Rating">
        <p className="text-[13px] text-ink-3">TBA</p>
      </Card>
    )
  }
  const { floor, ceiling } = ratingScale(ratingHistory)
  const change = Math.round(end.rating) - Math.round(start.rating)
  // One axis label per stage, under its bars: a long run has too many bars to label each.
  const stageOf = (matchId: string | undefined) => {
    const match = event.results.matches.find((m) => m.id === matchId)
    if (!match) return ''
    const stage = event.config.stages.find((s) => s.id === match.stageId)
    return stage?.type === 'swiss' ? stage.name.replace('Stage ', 'S') : 'PO'
  }
  const groups: Array<{ label: string; points: typeof series }> = []
  for (const point of series) {
    const label = stageOf(point.matchId)
    const last = groups.at(-1)
    if (last?.label === label) last.points.push(point)
    else groups.push({ label, points: [point] })
  }
  return (
    <Card
      title="Rating"
      note={
        series.length > 1 && (
          <span className="text-ink-2">
            {change >= 0 ? '+' : '−'}
            {Math.abs(change)} since {movesSince}
          </span>
        )
      }
    >
      {series.length > 1 ? (
        <>
          <p
            className="num flex items-baseline justify-between gap-3 text-[11px] text-ink-3"
            data-chart
          >
            <span>
              <b className="font-display text-[15px] text-ink">{Math.round(start.rating)}</b> on{' '}
              {movesSince}
            </span>
            <span>
              now <b className="font-display text-[15px] text-ink">{Math.round(end.rating)}</b>
            </span>
          </p>
          <div
            className="mt-2 flex gap-1"
            role="img"
            aria-label={`Rating after each match: ${series.map((s) => Math.round(s.rating)).join(', ')}`}
          >
            {groups.map((group) => (
              <span
                key={group.label}
                className="flex min-w-0 flex-col gap-1"
                style={{ flex: `${group.points.length} 1 0` }}
              >
                <span className="flex h-16 items-end gap-px md:gap-0.5">
                  {group.points.map((point) => (
                    <span
                      key={point.matchId ?? 'start'}
                      className="block min-w-0 flex-1 rounded-t-sm bg-accent-mark"
                      style={{ height: `${((point.rating - floor) / (ceiling - floor)) * 64}px` }}
                      title={`${Math.round(point.rating)}`}
                    />
                  ))}
                </span>
                <span className="h-4 overflow-visible whitespace-nowrap border-t border-rule-2 pt-0.5 text-center text-[11px] leading-[14px] text-ink-3">
                  {group.label}
                </span>
              </span>
            ))}
          </div>
          <p className="num mt-2 text-[11px] text-ink-3">
            One bar per match. Same scale for every team: a bar starts at {floor}, a full one would
            be {ceiling}.
            {ratingsReplayedUntil &&
              ` Before ${shortDate(ratingsReplayedUntil)}: replayed from saved results.`}
          </p>
        </>
      ) : (
        <p className="num text-[13px] text-ink-3">
          {Math.round(end.rating)}: no match since {movesSince}.
        </p>
      )}
    </Card>
  )
}

function LineupCard({ teamId }: { teamId: string }) {
  const ratings = teamNotesById[teamId]?.ratings
  if (!ratings) {
    return (
      <Card title="Lineup">
        <p className="text-[13px] text-ink-3">Player ratings: TBA</p>
      </Card>
    )
  }
  // The bar runs from 0.70 to 1.30, where nearly every HLTV rating falls.
  const width = (rating: number) => Math.min(Math.max((rating - 0.7) / 0.6, 0.04), 1) * 100
  return (
    <Card title="Lineup" note="HLTV rating 3.0">
      <ul>
        {ratings.players.map((p) => (
          <li
            key={p.player}
            className="grid grid-cols-[92px_minmax(0,1fr)_34px] items-center gap-2.5 py-1"
          >
            <span className="text-[13px] font-medium">{p.player}</span>
            <span className="block h-1.5 rounded-sm bg-track" aria-hidden="true">
              <span
                className={`block h-1.5 rounded-sm ${p.rating >= 1 ? 'bg-ink-2' : 'bg-ink-4'}`}
                style={{ width: `${width(p.rating)}%` }}
              />
            </span>
            <span className="num text-right text-xs" title={`${p.maps} maps`}>
              {p.rating.toFixed(2)}
            </span>
          </li>
        ))}
      </ul>
      <p className="num mt-2 text-[11px] text-ink-3">
        {shortDate(ratings.from)} to {shortDate(ratings.to)}, {ratings.filter}
        {ratings.retrievedAt && ` (read ${shortDate(ratings.retrievedAt)})`}.
      </p>
    </Card>
  )
}

/** The last ten series of the team's research, from Valve's ranking tables. */
function BeforeForm({ teamId }: { teamId: string }) {
  const form = latestForms.get(teamId)
  if (!form || form.recent.length === 0) return null
  const series = form.recent.slice(0, 10).reverse()
  const mark =
    latestStarted && form.asOf < latestStarted.summary.start
      ? latestStarted.config.look.mark
      : undefined
  return (
    <section>
      <div className="mb-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="font-display text-[19px] font-bold uppercase tracking-[0.02em]">
          {mark ? `Before ${mark}` : 'Recent form'}
        </h3>
        <p className="num max-w-prose text-xs text-ink-3">
          last {series.length} series, oldest first · {form.summary.last90Days.won} won,{' '}
          {form.summary.last90Days.lost} lost in 90 days · # is the opponent's Valve rank,{' '}
          {shortDate(form.asOf)}
        </p>
      </div>
      <ol className="grid grid-cols-5 gap-1.5 md:grid-cols-10">
        {series.map((s, i) => (
          <li
            // biome-ignore lint/suspicious/noArrayIndexKey: the same opponent can appear twice on one day; the list never reorders.
            key={i}
            className={`min-w-0 rounded-md border-t-[3px] bg-panel px-1 py-2 text-center ${s.result === 'W' ? 'border-t-win-mark' : 'border-t-loss'}`}
            title={`${shortDate(s.date)}: ${s.result === 'W' ? 'won' : 'lost'} against ${s.opponent}`}
          >
            <p
              className={`font-display text-lg font-bold leading-none ${s.result === 'W' ? 'text-win' : 'text-loss'}`}
            >
              {s.result}
            </p>
            <p className="mt-1 text-[11px] leading-tight break-words">
              {shortFromVrs(latestStarted, s.opponent)}
            </p>
            <p className="num text-[11px] text-ink-3">
              {s.opponentRank ? `#${s.opponentRank}` : ''}
            </p>
            <p className="num text-[11px] text-ink-3">{shortDate(s.date)}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

const LABEL = 'text-xs uppercase tracking-wider text-ink-3'
