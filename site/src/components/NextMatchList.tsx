import type { EventData } from '../lib/data.ts'
import { teamName, teamShortName } from '../lib/data.ts'
import { kickoffLabel, pct, zoneLabel } from '../lib/format.ts'
import { type NextMatch, roundLabel } from '../lib/overview.ts'
import { eventHref } from '../lib/router.ts'
import { bo } from '../lib/upcoming.ts'
import { SectionHeader } from './Page.tsx'
import { TeamLogo } from './TeamLogo.tsx'

/**
 * The matches still to play in the latest round (canvas `EvOverview`, `PhOverview`): kickoff in
 * the visitor's time zone, the favourite first with our chance, and the model's confidence. A row
 * opens the match's Stage or Playoffs tab.
 */
export function NextMatchList({ event, matches }: { event: EventData; matches: NextMatch[] }) {
  const [first] = matches
  const stage = event.config.stages.find((s) => s.id === first?.stageId)
  if (!first || !stage) return null
  const now = new Date()
  const formats = [...new Set(matches.map((m) => bo(m.format)))].join(' and ')
  const href = eventHref(
    event.config.id,
    stage.type === 'swiss' ? { tab: 'stage', stageId: stage.id } : { tab: 'playoffs' },
  )
  const prefix = stage.type === 'swiss' ? `${stage.name}, ` : ''
  return (
    <section>
      <SectionHeader
        title="Next matches"
        aside={`${prefix}${roundLabel(stage, first.round)} · ${formats} · Times in your time zone (${zoneLabel(now)})`}
      />
      <ul className="border-t border-rule">
        {matches.map((match) => {
          const aFirst = match.pA >= 0.5
          const [fav, other] = aFirst ? [match.teamA, match.teamB] : [match.teamB, match.teamA]
          const p = aFirst ? match.pA : 1 - match.pA
          return (
            <li key={`${match.teamA}-${match.teamB}`} className="border-b border-rule">
              <a
                href={href}
                className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-2 px-2 py-3 hover:over-hover sm:grid-cols-[104px_minmax(0,22rem)_200px] sm:py-[13px]"
              >
                <span className="num text-sm text-ink-2">
                  {match.startsAt ? kickoffLabel(match.startsAt, now) : 'Time TBA'}
                </span>
                <span className="text-xs text-ink-3 sm:hidden">{match.confidence} confidence</span>
                <span className="col-span-2 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 sm:col-span-1">
                  <span className="flex min-w-0 items-center gap-2">
                    <TeamLogo teamId={fav} />
                    <span className="font-semibold">{teamName(event, fav)}</span>
                  </span>
                  <span className="text-[13px] text-ink-4">vs</span>
                  <span className="flex min-w-0 items-center gap-2">
                    <TeamLogo teamId={other} />
                    <span className="text-ink-2">{teamName(event, other)}</span>
                  </span>
                </span>
                <span className="col-span-2 sm:col-span-1">
                  {/* Each % at its own end of the bar under it. */}
                  <span className="mb-1.5 flex items-center justify-between gap-2" data-chart>
                    <span
                      className="num font-display text-xl font-bold text-accent"
                      title={`${teamShortName(event, fav)} wins`}
                    >
                      {pct(p)}
                    </span>
                    <span className="hidden text-xs text-ink-3 sm:inline">
                      {match.confidence} confidence
                    </span>
                    <span
                      className="num font-display text-xl text-accent"
                      title={`${teamShortName(event, other)} wins`}
                    >
                      {pct(1 - p)}
                    </span>
                  </span>
                  <span className="block h-1 bg-track">
                    <span className="block h-1 bg-accent-mark" style={{ width: `${100 * p}%` }} />
                  </span>
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
