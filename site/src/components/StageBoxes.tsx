import type { CSSProperties } from 'react'
import type { EventData } from '../lib/data.ts'
import { teamName, teamShortName } from '../lib/data.ts'
import { dateRange } from '../lib/event-list.ts'
import { kickoffLabel } from '../lib/format.ts'
import type { NextMatch, StageBox } from '../lib/overview.ts'
import { eventHref } from '../lib/router.ts'
import { TeamLogo } from './TeamLogo.tsx'

const STATE = {
  finished: { text: 'Finished', className: 'text-win' },
  // Filled like every live badge: red text does not keep 4.5:1 on the box's live tint.
  live: { text: 'Live', className: 'rounded-sm bg-live px-1.5 py-0.5 text-live-ink' },
  upcoming: { text: 'Upcoming', className: 'text-ink-3' },
} as const

/** An empty slot for a team not known yet: a dashed circle. */
const Slot = ({ size = 20 }: { size?: number }) => (
  <span
    className="inline-block rounded-full border border-dashed border-ink-4"
    style={{ width: size, height: size }}
    aria-hidden="true"
  />
)

/**
 * One box per stage (canvas `EvOverview`, `EvOverviewDone`, `EvBacktest`): its state and dates,
 * then who came through once it is finished (logos), the next match while live, or empty slots.
 * Each box opens its stage.
 */
export function StageBoxes(props: { event: EventData; boxes: StageBox[]; next: NextMatch[] }) {
  const { event, boxes, next } = props
  const cols = { '--cols': boxes.length } as CSSProperties
  return (
    <section aria-labelledby="stages-heading">
      <h2
        id="stages-heading"
        className="mb-3 font-display text-2xl font-bold uppercase tracking-[0.02em] lg:text-[26px]"
      >
        Stages
      </h2>
      <div
        style={cols}
        className="grid grid-cols-1 gap-px overflow-hidden rounded-md border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]"
      >
        {boxes.map((box) => {
          const { stage, state } = box
          const state_ = STATE[state]
          const href = eventHref(
            event.config.id,
            stage.type === 'swiss' ? { tab: 'stage', stageId: stage.id } : { tab: 'playoffs' },
          )
          const upNext = state === 'live' ? next.find((m) => m.stageId === stage.id) : undefined
          return (
            <a
              key={stage.id}
              href={href}
              className={`flex flex-col gap-1.5 border-t-[3px] px-4 pt-3 pb-3.5 sm:gap-2.5 sm:px-[18px] sm:pt-4 sm:pb-[18px] ${state === 'live' ? 'border-live bg-[color-mix(in_srgb,var(--color-live)_7%,var(--color-paper-2))] hover:bg-[color-mix(in_srgb,var(--color-live)_11%,var(--color-paper-2))]' : 'border-rule-2 bg-paper-2 hover:bg-paper-3'}`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="flex items-baseline gap-2.5">
                  <span className="font-display text-xl font-bold uppercase sm:text-2xl">
                    {stage.name}
                  </span>
                  {/* On a phone the dates sit beside the name, so the live stage stays near the top. */}
                  <span className="num text-[13px] text-ink-3 sm:hidden">
                    {dateRange(stage.start, stage.end)}
                  </span>
                </span>
                <span className={`text-xs font-semibold ${state_.className}`}>{state_.text}</span>
              </span>
              <span className="num -mt-1.5 hidden text-[13px] text-ink-3 sm:block">
                {dateRange(stage.start, stage.end)}
              </span>
              <StageContent event={event} box={box} upNext={upNext} />
            </a>
          )
        })}
      </div>
    </section>
  )
}

function StageContent(props: { event: EventData; box: StageBox; upNext?: NextMatch }) {
  const { event, box, upNext } = props
  // The live box is tinted, where `ink-4` falls under 4.5:1.
  const tone = box.state === 'live' ? 'text-ink-3' : 'text-ink-4'
  const label = (text: string) => <span className={`mb-1.5 block text-xs ${tone}`}>{text}</span>
  if (box.state === 'live') {
    if (!upNext) {
      return (
        <span className="num text-sm text-ink-2">
          {box.played} of {box.total} matches played
        </span>
      )
    }
    return (
      <span>
        {label('Next')}
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <TeamLogo teamId={upNext.teamA} />
          {teamShortName(event, upNext.teamA)} – {teamShortName(event, upNext.teamB)}
          <TeamLogo teamId={upNext.teamB} />
          <span className="num text-ink-3">
            {upNext.startsAt ? kickoffLabel(upNext.startsAt, new Date()) : 'time TBA'}
          </span>
        </span>
      </span>
    )
  }
  const playoffs = box.stage.type === 'single-elimination'
  const title = playoffs ? 'Champion' : box.state === 'finished' ? 'Advanced' : 'Advance'
  if (box.through.length === 0) {
    return (
      <span>
        {label(box.state === 'finished' ? `${title}: TBA` : title)}
        <span className="flex flex-wrap gap-1.5">
          {Array.from({ length: box.throughSlots }, (_, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: identical empty slots.
            <Slot key={i} size={playoffs ? 22 : 20} />
          ))}
        </span>
      </span>
    )
  }
  if (playoffs) {
    const [champion = ''] = box.through
    return (
      <span>
        {label(title)}
        <span className="flex items-center gap-2 text-sm font-semibold">
          <TeamLogo teamId={champion} size="md" />
          {teamName(event, champion)}
        </span>
      </span>
    )
  }
  return (
    <span>
      {label(title)}
      <span className="sr-only">{box.through.map((t) => teamName(event, t)).join(', ')}</span>
      <span className="flex flex-wrap gap-1.5" aria-hidden="true">
        {box.through.map((teamId) => (
          <span key={teamId} title={teamName(event, teamId)} className="inline-flex">
            <TeamLogo teamId={teamId} size="md" />
          </span>
        ))}
      </span>
    </span>
  )
}
