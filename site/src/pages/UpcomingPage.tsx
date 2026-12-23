import { type CSSProperties, useEffect, useRef, useState } from 'react'
import type { AnnouncedEvent, AnnouncedStage } from '../../../data/schemas/index.ts'
import { visitorToday } from '../components/EventCards.tsx'
import { Page, SectionHeader } from '../components/Page.tsx'
import { TeamLogo } from '../components/TeamLogo.tsx'
import { eventSummaries, lightEvent, params, ratingsFor } from '../lib/data.ts'
import { dateRange, dayMonth } from '../lib/event-list.ts'
import { ordinal } from '../lib/format.ts'
import { latestEvent } from '../lib/team-history.ts'
import {
  beforeItStarts,
  bracketRounds,
  groupPlaces,
  type PlaceOutcome,
  placeTimelineLabels,
  stageSummary,
  type TeamSlot,
  teamSlots,
} from '../lib/upcoming.ts'

/**
 * An announced event before its field and stages are all known (canvas `UpBannerB`,
 * `PhUpcoming`): the steps before it starts, to scale; the team slots; the format drawn from the
 * announced file; and an empty Predictions box until the field and draw are known. Works with no
 * teams known. Every fact comes from `announced.json` and its sources; unknowns read TBA.
 */
export function UpcomingPage({ event }: { event: AnnouncedEvent }) {
  const ratings = ratingsFor(params).teams
  const slots = teamSlots(event, ratings)
  const known = slots.filter((s) => s.kind === 'known')
  const unrated = known.filter((s) => s.kind === 'known' && s.rank === undefined)
  return (
    <Page className="gap-11 pb-10">
      <Timeline event={event} />
      <Teams event={event} slots={slots} />
      <div className="flex flex-wrap items-stretch gap-5">
        <Format event={event} />
        <section className="flex min-w-0 flex-[1_1_340px] flex-col gap-3.5 rounded-md border border-rule bg-panel px-[22px] py-5">
          <h2 className="font-display text-2xl font-bold uppercase tracking-[0.02em] lg:text-[26px]">
            Predictions
          </h2>
          {/* Four rows high, or as high as Format beside it leaves: a row per team, fading out below. */}
          <div className="relative min-h-[172px] flex-1">
            <div
              className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]"
              aria-hidden="true"
            >
              {Array.from({ length: event.teamCount }, (_, i) => (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: empty rows in a fixed order.
                  key={i}
                  className="grid grid-cols-[22px_1fr_44px] items-center gap-3 border-b border-rule py-2"
                >
                  <span className="size-[22px] rounded-full bg-fill" />
                  <span>
                    <span className="mb-1.5 block h-2 w-3/5 rounded-sm bg-fill" />
                    <span className="block h-[3px] bg-fill">
                      <span
                        className="block h-[3px] bg-fill"
                        style={{ width: `${88 * 0.78 ** i}%` }}
                      />
                    </span>
                  </span>
                  <span className="h-3.5 rounded-sm bg-fill" />
                </div>
              ))}
            </div>
            <div className="absolute inset-0 flex items-center justify-center bg-panel/55 p-4">
              <p className="max-w-[260px] rounded-md border border-rule-2 bg-box px-3.5 py-2.5 text-center text-sm">
                Title odds appear once all {event.teamCount} teams and the draw are known
              </p>
            </div>
          </div>
          <p className="max-w-prose text-[13px] leading-relaxed text-ink-3">
            {known.length === 0
              ? 'Teams are rated as they are announced.'
              : `${known.length - unrated.length} of the ${known.length} known teams are in our ratings.`}
            {unrated.length > 0 &&
              ` Not rated yet: ${unrated.map((s) => (s.kind === 'known' ? s.name : '')).join(', ')}.`}
          </p>
          <p className="text-[13px] leading-relaxed text-ink-3">
            The stage tabs, Pick'Em, Market odds and Accuracy open as the event fills in.
          </p>
        </section>
      </div>
      <p className="max-w-prose text-xs leading-relaxed text-ink-4">
        Source:{' '}
        {event.source.map((s, i) => (
          <span key={s.name}>
            {i > 0 && '; '}
            {s.url ? (
              <a href={s.url} className="text-ink-3 underline hover:text-ink">
                {s.name}
              </a>
            ) : (
              s.name
            )}
            , read {dayMonth(s.retrievedAt)}
          </span>
        ))}
        . Unknowns stay TBA until the source has them.
      </p>
    </Page>
  )
}

/** Places in a group's legend: "1st and 2nd", or a run of three or more as "4th–8th". */
function placeRange(list: readonly number[]): string {
  const run = list.length >= 3 && list.every((n, i) => i === 0 || n === (list[i - 1] ?? 0) + 1)
  return run
    ? `${ordinal(list[0] ?? 0)}–${ordinal(list.at(-1) ?? 0)}`
    : list.map(ordinal).join(' and ')
}

const POINT = {
  today: 'border-ink text-ink',
  qualifier: 'border-ink-2 text-ink-2',
  stage: 'border-ink text-ink',
  end: 'border-ink text-ink',
} as const

/** "Before it starts": today to the last day to scale (a list on a phone), unknown steps as chips. */
function Timeline({ event }: { event: AnnouncedEvent }) {
  const { points, tba } = beforeItStarts(event, visitorToday())
  // The line's width, so the labels can be placed in pixels; 900 px until it is measured.
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(900)
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const observer = new ResizeObserver(() => setWidth(box.clientWidth || 900))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])
  const labels = placeTimelineLabels(points, width)
  // How far the labels under the line reach past the box (their small text may wrap), measured, so
  // the chips below always start 12 px under the lowest one (their own margin collapses into this).
  const [past, setPast] = useState(0)
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const under = [...box.querySelectorAll<HTMLElement>('[data-under]')]
    const observer = new ResizeObserver(() =>
      setPast(Math.max(0, ...under.map((l) => l.offsetTop + l.offsetHeight)) - box.clientHeight),
    )
    for (const label of under) observer.observe(label)
    return () => observer.disconnect()
  })
  const date = (p: (typeof points)[number]) =>
    p.end ? dateRange(p.start, p.end) : dayMonth(p.start)
  return (
    <section>
      <SectionHeader
        title="Before it starts"
        aside={<span className="hidden md:inline">To scale, today to the last day</span>}
      />
      {/* Desktop: labels above and below the line, never meeting (`placeTimelineLabels`). */}
      <div
        ref={ref}
        data-chart
        className="relative mx-20 mt-2 hidden h-[132px] md:block"
        style={{ marginBottom: past + 12 }}
      >
        <div aria-hidden="true" className="absolute top-[64px] right-0 left-0 h-0.5 bg-rule-2" />
        <ol className="absolute inset-0">
          {points.map((p) => (
            <li
              key={`${p.kind}-${p.start}`}
              className="absolute top-0 bottom-0 w-0"
              style={{ left: `${100 * p.at}%` }}
            >
              <span
                className={`absolute top-[58px] -left-[7px] size-3.5 rounded-full border-[3px] bg-page ${POINT[p.kind]}`}
              />
            </li>
          ))}
        </ol>
        {labels.map((l) => {
          const first = l.points[0]
          const last = l.points.at(-1)
          if (!first || !last) return null
          const sub = l.points.flatMap((p) => (p.sub ? [p.sub] : [])).join(' · ')
          return (
            // A zero-width slot at the label's place, as for the dots: the label hangs from it.
            <span
              key={`${first.kind}-${first.start}`}
              className="absolute top-0 bottom-0 w-0"
              style={{ left: `${100 * l.at}%` }}
            >
              <span
                data-under={l.lane === 'below' ? '' : undefined}
                className={`absolute -left-20 w-40 text-center ${l.lane === 'above' ? 'bottom-[80px]' : 'top-[82px]'}`}
              >
                <span
                  className={`num block font-display text-xl font-bold ${POINT[first.kind].split(' ')[1]}`}
                >
                  {l.points.length > 1
                    ? dateRange(first.start, last.end ?? last.start)
                    : date(first)}
                </span>
                <span className="block text-[13px] font-semibold">
                  {l.points.map((p) => p.label).join(' · ')}
                </span>
                {sub && <span className="block text-xs text-ink-3">{sub}</span>}
              </span>
            </span>
          )
        })}
      </div>
      <ol className="flex flex-col md:hidden">
        {points.map((p) => (
          <li
            key={`${p.kind}-${p.start}`}
            className="relative grid grid-cols-[14px_1fr] gap-x-3 pb-4 last:pb-0"
          >
            <span
              className={`mt-1 size-3.5 rounded-full border-[3px] bg-page ${POINT[p.kind]}`}
              aria-hidden="true"
            />
            <span>
              <span className={`num font-display text-lg font-bold ${POINT[p.kind].split(' ')[1]}`}>
                {date(p)}
              </span>{' '}
              <span className="text-sm font-semibold">{p.label}</span>
              {p.sub && <span className="block text-xs text-ink-3">{p.sub}</span>}
            </span>
          </li>
        ))}
      </ol>
      {tba.length > 0 && (
        <p className="mt-5 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[13px] text-ink-3">Not announced yet:</span>
          {tba.map((t) => (
            <span
              key={t}
              className="rounded-full border border-dashed border-ink-4 px-2.5 py-1 text-[13px] text-ink-2"
            >
              {t}: TBA
            </span>
          ))}
        </p>
      )}
    </section>
  )
}

/** The team slots: known teams (our rank, latest event), qualifier places and open places. */
function Teams({ event, slots }: { event: AnnouncedEvent; slots: TeamSlot[] }) {
  const known = slots.filter((s) => s.kind === 'known').length
  const full = eventSummaries.flatMap((s) => {
    const light = s.kind === 'full' ? lightEvent(s.id) : undefined
    return light ? [{ ...light, status: s.status }] : []
  })
  return (
    <section>
      <SectionHeader
        title={`Teams · ${known} of ${event.teamCount} known`}
        aside="Sorted by our rating"
      />
      <div className="mb-4 flex gap-[3px]" aria-hidden="true">
        {slots.map((s, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: one bar per slot, in order.
            key={i}
            className="h-1.5 flex-1 rounded-[1px]"
            style={{
              backgroundColor: s.kind === 'known' ? 'var(--color-ink-3)' : 'var(--color-rule-2)',
            }}
          />
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
        {slots.map((slot, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: slots are in a fixed order.
          <li key={i} className="min-w-0">
            <SlotCard slot={slot} history={full} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function SlotCard(props: { slot: TeamSlot; history: Parameters<typeof latestEvent>[1] }) {
  const { slot, history } = props
  const unknown = (title: string, sub: string) => (
    <div className="flex h-full min-h-[124px] flex-col gap-2.5 rounded-lg border border-dashed border-ink-4 p-3 max-md:min-h-0 md:p-3.5">
      <div className="flex items-center gap-3">
        <span
          className="flex size-8 md:size-10 shrink-0 items-center justify-center rounded-full border border-dashed border-ink-4 font-display text-xl font-bold text-ink-4"
          aria-hidden="true"
        >
          ?
        </span>
        <p className="min-w-0 text-[15px] font-medium text-ink-2">{title}</p>
      </div>
      <p className="mt-auto text-xs text-ink-3">{sub}</p>
    </div>
  )
  if (slot.kind === 'open') return unknown('TBA', 'Place not announced yet')
  if (slot.kind === 'qualifier') {
    return unknown(
      slot.name,
      slot.start
        ? `Qualifier · ${dateRange(slot.start, slot.end ?? slot.start)}`
        : 'Qualifier · dates TBA',
    )
  }
  const latest = slot.teamId ? latestEvent(slot.teamId, history) : undefined
  return (
    <div className="flex h-full min-h-[124px] flex-col gap-2.5 rounded-lg border border-rule bg-panel p-3 md:p-3.5">
      <div className="flex items-center gap-3">
        {slot.teamId && slot.rank !== undefined ? (
          <TeamLogo teamId={slot.teamId} size="card" />
        ) : (
          <span
            className="flex size-8 md:size-10 shrink-0 items-center justify-center rounded-full bg-fill font-display text-xl font-bold text-ink-3"
            aria-hidden="true"
          >
            {slot.name.slice(0, 1).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug [overflow-wrap:anywhere] md:text-base">
            {slot.name}
          </p>
          <p className="num mt-0.5 text-xs text-ink-2">
            {slot.rank !== undefined && slot.rating !== undefined
              ? `Our rank ${slot.rank} · ${Math.round(slot.rating)}`
              : 'Not rated yet'}
          </p>
        </div>
      </div>
      <p className="text-xs text-ink-3">{slot.via}</p>
      <p className="mt-auto flex items-start gap-2 text-xs text-ink-2">
        <span
          className={`mt-[5px] size-1.5 shrink-0 rounded-full ${latest?.playingNow ? 'bg-live' : 'bg-ink-4'}`}
          aria-hidden="true"
        />
        <span>
          {latest
            ? keepScores(
                `${latest.mark} · ${latest.result}${latest.playingNow ? ' (still in)' : ''}`,
              )
            : 'No events we follow yet'}
        </span>
      </p>
    </div>
  )
}

/** The line with each score (3-0) kept whole when a narrow card wraps it. */
const keepScores = (text: string) =>
  text.split(/(\d+-\d+)/).map((part, i) =>
    i % 2 === 1 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed line.
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  )

const OUTCOME: Record<PlaceOutcome, string> = {
  best: 'bg-win-mark',
  on: 'bg-ink-4',
  out: 'bg-loss',
}

/** The format, drawn from the announced file: groups and where each place goes, the bracket, maps. */
function Format({ event }: { event: AnnouncedEvent }) {
  const drawn = event.stages.some((s) => s.type === 'groups' || s.type === 'swiss')
  return (
    <section className="flex min-w-0 flex-[999_1_640px] flex-col gap-5 rounded-md border border-rule bg-panel px-[22px] py-5">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl font-bold uppercase tracking-[0.02em] lg:text-[26px]">
          Format
        </h2>
        {drawn && <p className="text-[13px] text-ink-3">Draw: TBA</p>}
      </div>
      {event.stages.length === 0 && <p className="text-sm text-ink-3">Format: TBA</p>}
      {event.stages.map((stage) => (
        <FormatStage key={stage.name} stage={stage} />
      ))}
      <p className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1.5 text-xs text-ink-3">Map pool</span>
        {event.mapPool ? (
          event.mapPool.map((m) => (
            <span key={m.id} className="rounded-sm bg-fill px-2.5 py-[3px] text-xs text-ink-2">
              {m.name}
            </span>
          ))
        ) : (
          <span className="text-xs text-ink-2">TBA</span>
        )}
      </p>
    </section>
  )
}

function FormatStage({ stage }: { stage: AnnouncedStage }) {
  const places = groupPlaces(stage)
  const dates =
    stage.start || stage.end
      ? stage.start && stage.end
        ? dateRange(stage.start, stage.end)
        : stage.start
          ? `from ${dayMonth(stage.start)}`
          : `until ${dayMonth(stage.end ?? '')}`
      : undefined
  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="font-display text-lg font-bold uppercase">
          {stage.name}{' '}
          {dates && (
            <span className="num ml-2 font-sans text-xs font-normal normal-case text-ink-3">
              {dates}
            </span>
          )}
        </h3>
        <p className="max-w-prose text-xs text-ink-3">{stageSummary(stage)}</p>
      </div>
      {stage.type === 'groups' && stage.groups && places.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
          {Array.from({ length: stage.groups }, (_, g) => (
            <div
              key={String.fromCharCode(65 + g)}
              className="rounded-md border border-rule bg-box px-3 py-2.5"
            >
              <p className="mb-1.5 font-display text-base font-bold">
                GROUP {String.fromCharCode(65 + g)}
              </p>
              {places.map((p) => (
                <p
                  key={p.place}
                  className="grid grid-cols-[3px_30px_minmax(0,1fr)] items-center gap-2 py-[3px]"
                >
                  <span className={`h-4 w-[3px] ${OUTCOME[p.outcome]}`} aria-hidden="true" />
                  <span className="text-xs text-ink-3">{ordinal(p.place)}</span>
                  <span className="text-[13px] text-ink-3">TBA</span>
                </p>
              ))}
            </div>
          ))}
        </div>
      )}
      {stage.placements && stage.placements.length > 0 && (
        <p className="mt-2.5 flex flex-wrap gap-x-[18px] gap-y-1.5 text-xs text-ink-3">
          {stage.placements.map((p, i) => (
            <span key={p.places.join('-')} className="flex items-center gap-[7px]">
              <span
                className={`h-[3px] w-3 ${OUTCOME[p.to ? (i === 0 ? 'best' : 'on') : 'out']}`}
                aria-hidden="true"
              />
              {placeRange(p.places)}: {p.to ?? 'out'}
            </span>
          ))}
        </p>
      )}
      {stage.type === 'single-elimination' && <Bracket stage={stage} />}
    </div>
  )
}

function Bracket({ stage }: { stage: AnnouncedStage }) {
  const rounds = bracketRounds(stage)
  const most = Math.max(...rounds.map((r) => r.matches))
  return (
    <ol
      className="grid gap-x-7 gap-y-3 sm:grid-cols-[repeat(var(--rounds),minmax(0,1fr))]"
      style={{ '--rounds': rounds.length } as CSSProperties}
    >
      {rounds.map((round) => (
        <li key={round.name} className="flex flex-col gap-2">
          <p className="text-xs text-ink-3">
            <span className="font-semibold text-ink">{round.name}</span> ·{' '}
            {round.format ? `Bo${round.format.slice(2)}` : 'Bo TBA'}
            <span className="sm:hidden">
              {' '}
              · {round.matches} {round.matches === 1 ? 'match' : 'matches'}
            </span>
          </p>
          <div
            className="hidden flex-col justify-around gap-2 sm:flex"
            style={{ height: most * 38 }}
          >
            {Array.from({ length: round.matches }, (_, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: match slots in bracket order.
                key={i}
                className="flex h-[30px] items-center rounded-sm border border-l-2 border-rule border-l-ink-4 bg-box px-2.5 text-xs text-ink-3"
              >
                TBA
              </span>
            ))}
          </div>
        </li>
      ))}
    </ol>
  )
}
