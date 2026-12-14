import { useRef, useState } from 'react'
import { Page, SectionHeader } from '../components/Page.tsx'
import { TeamLogo } from '../components/TeamLogo.tsx'
import { FormSquares, RankMove } from '../components/TeamMarks.tsx'
import { TeamProfile } from '../components/TeamProfile.tsx'
import { officialRatings, params, ratingsReplayedUntil } from '../lib/data.ts'
import { shortDate } from '../lib/format.ts'
import { setQuery } from '../lib/router.ts'
import {
  filterTeams,
  movesSince,
  shortName,
  type TeamFilter,
  type TeamRow,
  teamHref,
  teamRows,
} from '../lib/team-list.ts'
import { PHONE, useMediaQuery } from '../lib/useMediaQuery.ts'

/** Cards shown on a phone before "Show all". */
const PHONE_CARDS = 12

const FILTER_LABEL: Record<TeamFilter, string> = {
  all: 'All',
  top10: 'Top 10',
  playing: 'Playing now',
}
const HEADING: Record<TeamFilter, string> = {
  all: 'All teams',
  top10: 'Top 10',
  playing: 'Playing now',
}

/**
 * Every rated team (canvas `Teams`, `PhTeams`): the top three large, then a card each. A team opens
 * in a panel over the list (`#/teams/<id>`). Filter and search are in the address.
 */
export function TeamsPage({ teamId, query }: { teamId?: string; query: URLSearchParams }) {
  const { filter, rows } = filterTeams(query)
  const search = query.get('q') ?? ''
  const phone = useMediaQuery(PHONE)
  const [all, setAll] = useState(false)
  // Whether the list was on screen before a panel opened over it (not a direct link to a team).
  const fromList = useRef(false)
  if (!teamId) fromList.current = true
  const plain = filter === 'all' && search.trim() === ''
  const shown = phone && plain && !all ? rows.slice(0, PHONE_CARDS) : rows
  const playing = teamRows.filter((r) => r.latest?.playingNow).length

  const set = (key: 'q' | 'show', value: string) => {
    const next = new URLSearchParams(query)
    if (value === '' || value === 'all') next.delete(key)
    else next.set(key, value)
    setQuery(next)
  }

  return (
    <Page>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
        <label className="flex min-h-11 w-full items-center gap-2.5 rounded-lg border border-rule-2 px-3.5 text-sm text-ink-3 focus-within:border-ink sm:w-80">
          <SearchIcon />
          <input
            type="search"
            aria-label="Find a team"
            placeholder="Find a team"
            value={search}
            onChange={(e) => set('q', e.target.value)}
            className="min-h-10 min-w-0 flex-1 max-lg:min-h-11 bg-transparent text-ink outline-none placeholder:text-ink-3"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(FILTER_LABEL) as TeamFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => set('show', f)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 text-sm max-lg:min-h-11 ${filter === f ? 'border-ink bg-ink font-semibold text-paper' : 'border-rule-2 text-ink-2 hover:text-ink'}`}
            >
              {f === 'playing' && playing > 0 && (
                <span className="h-[7px] w-[7px] rounded-full bg-live" aria-hidden="true" />
              )}
              {FILTER_LABEL[f]}
              {f === 'playing' && <span className="num">{playing}</span>}
            </button>
          ))}
        </div>
        <p className="num text-[13px] text-ink-3 lg:ml-auto">
          Sorted by rating{movesSince && ` · moves since ${movesSince}`}
        </p>
      </div>

      {plain && (
        <section aria-label="Top three" className="relative">
          <div
            className="no-scrollbar flex gap-3 overflow-x-auto md:grid md:grid-cols-3 md:gap-3.5"
            data-scrolls
          >
            {rows.slice(0, 3).map((row) => (
              <TopCard key={row.teamId} row={row} query={query} />
            ))}
          </div>
          <span className="scroll-fade-paper absolute inset-y-0 right-0 w-8 md:hidden" />
        </section>
      )}

      <section>
        <SectionHeader title={plain || filter !== 'all' ? HEADING[filter] : 'Matching teams'} />
        {shown.length === 0 ? (
          <p className="text-sm text-ink-3">
            {filter === 'playing' && playing === 0
              ? 'No team is playing right now.'
              : 'No team matches.'}{' '}
            <button
              type="button"
              onClick={() => setQuery(new URLSearchParams())}
              className="font-semibold text-ink underline underline-offset-2"
            >
              Show all teams
            </button>
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4">
            {shown.map((row) => (
              <li key={row.teamId} className="flex">
                <Card row={row} query={query} />
              </li>
            ))}
          </ul>
        )}
        {shown.length < rows.length && (
          <button
            type="button"
            onClick={() => setAll(true)}
            className="mt-2.5 min-h-12 w-full rounded-md border border-rule-2 text-sm font-medium"
          >
            Show all {rows.length} teams
          </button>
        )}
        <p className="mt-3.5 text-xs text-ink-3">
          Squares: the last 5 matches at events we follow. Best and worst map are by rating. The
          line at the bottom is the team's latest event; a red dot means it is playing now. Ratings:
          model v{params.version}, updated {shortDate(officialRatings.asOf)}
          {movesSince && `; moves count from ${movesSince}, before the event`}.
          {ratingsReplayedUntil &&
            ` Ratings before ${shortDate(ratingsReplayedUntil)} are replayed from saved results.`}
        </p>
      </section>

      {teamId && <TeamProfile teamId={teamId} query={query} fromList={fromList.current} />}
    </Page>
  )
}

/** Gold, silver and bronze for the top three's rank and top edge (theme.css; grey without a palette). */
const METAL: Record<number, { text: string; edge: string }> = {
  1: { text: 'text-gold', edge: 'border-t-gold' },
  2: { text: 'text-silver', edge: 'border-t-silver' },
  3: { text: 'text-bronze', edge: 'border-t-bronze' },
}

/** One of the three best rated teams, large. */
function TopCard({ row, query }: { row: TeamRow; query: URLSearchParams }) {
  const metal = METAL[row.rank] ?? { text: 'text-ink-4', edge: 'border-t-ink-4' }
  return (
    <a
      href={teamHref(row.teamId, query)}
      className={`relative flex min-h-[220px] w-[280px] shrink-0 flex-col gap-3.5 overflow-hidden rounded-lg border border-t-[3px] border-rule ${metal.edge} bg-paper-2 p-[18px] hover:border-x-rule-2 hover:border-b-rule-2 md:w-auto md:min-h-[236px] md:p-[22px]`}
    >
      <TeamLogo
        teamId={row.teamId}
        size="mark"
        className="watermark absolute -right-12 -bottom-14"
      />
      <span className="relative flex items-start justify-between">
        <TeamLogo teamId={row.teamId} size="hero" />
        <span
          className={`num font-display text-[52px] font-bold leading-none md:text-[64px] ${metal.text}`}
        >
          #{row.rank}
        </span>
      </span>
      <span className="relative">
        <span className="block font-display text-[30px] font-bold uppercase leading-none md:text-[34px]">
          {row.name}
        </span>
        <span className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]">
          <span className="num text-ink-3">
            Rating <b className="font-semibold text-ink">{Math.round(row.rating)}</b>
          </span>
          <RankMove move={row.move} since={movesSince} />
          {row.vrsRank !== undefined && (
            <span className="num text-ink-3" title="Valve's ranking before the event">
              VRS #{row.vrsRank}
            </span>
          )}
        </span>
      </span>
      <span className="relative">
        <FormSquares results={row.form} name={shortName} size="lg" />
      </span>
      <span className="relative mt-auto flex items-center gap-2 text-[13px]">
        <Dot live={row.latest?.playingNow} />
        <span className={row.latest?.playingNow ? 'text-ink' : 'text-ink-3'}>
          {row.next ?? row.latest?.result ?? 'No event yet'}
        </span>
      </span>
    </a>
  )
}

function Card({ row, query }: { row: TeamRow; query: URLSearchParams }) {
  const { maps, latest } = row
  return (
    <a
      href={teamHref(row.teamId, query)}
      className="relative flex min-w-0 flex-1 flex-col gap-2.5 overflow-hidden rounded-lg border border-rule bg-paper-2 p-3 hover:border-rule-2 hover:bg-paper-3 md:gap-3 md:p-4"
    >
      <TeamLogo
        teamId={row.teamId}
        size="card-mark"
        className="watermark absolute -top-6 -right-8"
      />
      <span className="relative flex items-center gap-2.5 md:gap-3">
        <TeamLogo teamId={row.teamId} size="card" />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-tight md:text-[17px]">
            <span className="md:hidden">{row.short}</span>
            <span className="max-md:hidden">{row.name}</span>
          </span>
          <span className="mt-0.5 flex items-center gap-2 text-xs">
            <span className="num text-ink-2">#{row.rank}</span>
            <RankMove move={row.move} since={movesSince} />
          </span>
        </span>
      </span>
      <span className="relative flex flex-wrap items-center justify-between gap-2">
        <FormSquares results={row.form} name={shortName} />
        {maps && (
          <span className="flex flex-wrap gap-1 text-[11px] md:flex-col md:items-end md:text-xs">
            <span
              className="rounded-md bg-paper-3 px-1.5 py-px font-semibold text-ink"
              title="Best map"
            >
              <span>Best </span>
              {maps.best.name}
            </span>
            <span className="rounded-md border border-rule-2 px-1.5 text-ink-3" title="Worst map">
              <span>Worst </span>
              {maps.worst.name}
            </span>
          </span>
        )}
      </span>
      <span className="relative mt-auto flex items-start gap-1.5 text-[11px] leading-snug md:text-xs">
        <span className="mt-1">
          <Dot live={latest?.playingNow} />
        </span>
        <span className="min-w-0">
          {latest ? (
            <>
              <span className="block text-ink-3">{latest.mark}</span>
              <span className={`block ${latest.playingNow ? 'text-ink' : 'text-ink-3'}`}>
                {latest.result}
              </span>
            </>
          ) : (
            <span className="text-ink-3">No event yet</span>
          )}
        </span>
      </span>
    </a>
  )
}

function Dot({ live }: { live: boolean | undefined }) {
  return (
    <span
      className={`block h-[7px] w-[7px] shrink-0 rounded-full ${live ? 'bg-live' : 'bg-ink-4'}`}
      aria-hidden="true"
    />
  )
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5 14 14" />
    </svg>
  )
}
