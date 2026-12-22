import type { ReactNode } from 'react'
import { Page, SectionHeader } from '../components/Page.tsx'
import { allParams, eventToday, params, ratingsFor, stageParams } from '../lib/data.ts'
import { kickoffLabel, shortDate, zoneLabel } from '../lib/format.ts'
import { stageBoxes } from '../lib/overview.ts'
import { followedEvents, latestStarted, shortName } from '../lib/team-list.ts'
import { versionName } from '../lib/track.ts'
import { PHONE, useMediaQuery } from '../lib/useMediaQuery.ts'

const runs = params.sim.runs.toLocaleString('en-US')

/** The four steps, each with its icon (24×24 stroke paths). */
const STEPS: Array<[string, string, ReactNode]> = [
  [
    'Rate',
    'A strength rating per team on every map',
    <path key="p" d="M4 18v-7M10 18V5M16 18v-9M21 18v-10" />,
  ],
  [
    'Veto',
    'Bans and picks, the way each team usually does them',
    <path
      key="p"
      d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7zM14.5 5.5l4 4M18.5 5.5l-4 4M5.5 14.5l4 4M9.5 14.5l-4 4"
    />,
  ],
  [
    'Match',
    'Rating gaps on those maps give the win chance',
    <path key="p" d="M12 3v18M5 21h14M4 7h16M4 7l-2.5 6h5zM20 7l-2.5 6h5z" />,
  ],
  [
    'Simulate',
    `The rest of the event, played ${runs} times`,
    <path key="p" d="M20 8a9 9 0 1 0 1 6M20 3v5h-5" />,
  ],
]

const SOURCES: Array<[string, string, string]> = [
  ['VRS', 'Valve rankings', 'Starting strength of every team'],
  ['Maps', 'HLTV', 'Map results and ban/pick habits, last 3 months'],
  ['Results', 'Liquipedia', 'Draws and results'],
  ['Compare', 'Bookmakers', 'Odds to compare with, never used by the model'],
]

/** What each model version added, oldest first. Which stages use it comes from the event configs. */
const VERSIONS = [
  ['0.1', 'Valve rankings plus three months of map results.'],
  ['0.2', 'The veto uses each team’s real ban and pick habits.'],
  ['0.3', 'Map strength from every map a team played, recent and LAN maps counting more.'],
  ['0.4', 'Adds form since the Valve rankings date and how big each map win was.'],
]

/** The live event and its stage on now, if any. */
const live = followedEvents.find((e) => e.status === 'live' && !e.config.backtest)
const liveStage =
  live &&
  stageBoxes(live.config, live.results.matches, eventToday(live.config)).find(
    (box) => box.state !== 'finished',
  )?.stage

/** The version making the odds now; between events, the latest one. */
const inUse = liveStage ? stageParams(liveStage) : params
const shown = live ?? latestStarted
/** That event's stages the version makes (or made) the official odds for. */
const stagesInUse =
  shown?.config.stages.filter((s) => stageParams(s).version === inUse.version) ?? []
const alongside = [...new Set(stagesInUse.flatMap((s) => s.model?.alongside ?? []))].sort()
const ratings = ratingsFor(inUse)
/** The result the ratings were last saved after ("log-result <id>"). */
const lastResult = followedEvents
  .flatMap((e) => e.results.matches)
  .find((m) => ratings.reason === `log-result ${m.id}`)
const mapWindow = inUse.ratingBuild?.window ?? inUse.veto.habits?.window

const listed = new Intl.ListFormat('en-GB', { type: 'conjunction' })

/**
 * How the numbers on this site are made, in short (canvas `Methodology`): one sentence, what is in
 * use now, four steps, the data, a few facts and the model versions. Numbers come from params.json,
 * the ratings and the event configs. The full spec is docs/model.md.
 */
export function MethodologyPage() {
  const phone = useMediaQuery(PHONE)
  const now = new Date()
  return (
    <Page as="article" className="pb-4">
      <p className="max-w-[900px] text-balance font-display text-2xl font-semibold leading-tight sm:text-[32px]">
        Each team gets a strength rating per map. The model plays out the map veto, turns rating
        gaps into win chances and plays the rest of the event{' '}
        <span className="num font-semibold text-ink">{runs}</span> times.
      </p>

      <section
        aria-label="In use now"
        className="grid gap-6 rounded-md border border-l-[3px] border-rule border-l-ink-4 bg-panel px-5 py-5 sm:px-7 sm:py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] md:items-center md:gap-8"
      >
        <div>
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.06em] text-ink-2">
            <span className="size-2 rounded-full bg-ink-3" />
            In use now
          </p>
          <p className="num mt-2.5 font-display text-[64px] font-bold leading-none text-ink">
            {versionName(inUse.version)}
          </p>
          <p className="mt-2 text-sm text-ink-2">
            {shown && stagesInUse.length > 0
              ? `${live ? 'Makes' : 'Made'} the odds at ${shown.summary.name}: ${listed.format(stagesInUse.map((s) => s.name))}.`
              : 'Not used at an event yet.'}
          </p>
        </div>
        <dl className="grid gap-x-16 gap-y-3.5 sm:grid-cols-[repeat(2,minmax(0,max-content))]">
          <Fact
            label="Ratings updated"
            value={
              <>
                {kickoffLabel(ratings.asOf, now)}{' '}
                <span className="text-xs font-normal text-ink-4">({zoneLabel(now)})</span>
              </>
            }
            note={
              lastResult &&
              `after ${shortName(lastResult.winner)} beat ${shortName(
                lastResult.winner === lastResult.teamA ? lastResult.teamB : lastResult.teamA,
              )}`
            }
          />
          <Fact label="Simulation" value={`${runs} runs`} note="again after every result" />
          <Fact
            label="Map data"
            value={
              mapWindow
                ? `${shortDate(mapWindow.from)} – ${shortDate(mapWindow.to)} ${mapWindow.to.slice(0, 4)}`
                : 'TBA'
            }
            note="then every result we log"
          />
          <Fact
            label="Scored alongside"
            value={alongside.length > 0 ? alongside.map(versionName).join(', ') : 'None'}
            note={alongside.length > 0 ? 'same matches, not the official odds' : undefined}
          />
        </dl>
      </section>

      <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(([title, text, icon], i) => (
          <li
            key={title}
            className="flex flex-col gap-3 rounded-md border border-t-[3px] border-rule border-t-rule-2 bg-panel px-5 py-[18px]"
          >
            <span className="flex items-center justify-between">
              <svg
                viewBox="0 0 24 24"
                className="size-8 text-ink-2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {icon}
              </svg>
              <span
                className="num font-display text-[30px] font-bold leading-none text-ink-4"
                aria-hidden="true"
              >
                {i + 1}
              </span>
            </span>
            <span className="font-display text-2xl font-bold uppercase">{title}</span>
            <span className="text-sm text-ink-2">{text}</span>
          </li>
        ))}
      </ol>

      <div className="grid items-start gap-x-10 gap-y-8 lg:grid-cols-2">
        <section>
          <SectionHeader title="Data" />
          <ul className="grid gap-3 sm:grid-cols-2">
            {SOURCES.map(([tag, name, what]) => (
              <li
                key={name}
                className="flex flex-col gap-2 rounded-md border border-rule bg-panel px-5 py-[18px]"
              >
                <span className="font-display text-xs uppercase tracking-[0.14em] text-ink-3">
                  {tag}
                </span>
                <span className="text-base font-semibold">{name}</span>
                <span className="text-[13px] text-ink-3">{what}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionHeader title="Good to know" />
          <ul className="text-sm text-ink-2">
            <Good icon={<path d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />}>
              Ratings update after every match; new results arrive within 15 minutes.
            </Good>
            <Good
              icon={
                <>
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="4" className="fill-current stroke-none" />
                </>
              }
            >
              <span className="font-semibold text-accent">Orange</span> is a prediction, plain text
              a real result. {phone ? 'Tap' : 'Click'} a prediction to try a what-if; it is never
              saved.
            </Good>
            <Good icon={<path d="M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0v3" />}>
              Each round’s predictions are saved before it starts and never changed: see{' '}
              <a href="#/track-record" className="underline hover:text-ink">
                Track record
              </a>
              .
            </Good>
            <Good icon={<path d="M4 12h16M12 4v16" />}>
              News like a stand-in can move a rating by at most {params.modifiers.maxAbs} points,
              with a source and an end date.
            </Good>
          </ul>
        </section>
      </div>

      <section>
        <SectionHeader
          title="Model versions"
          aside={
            <a
              href="#/track-record"
              className="inline-block py-1 hover:text-ink max-lg:inline-flex max-lg:min-h-11 max-lg:items-center"
            >
              How each version scored: Track record →
            </a>
          }
        />
        <ol className="grid gap-x-7 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          {VERSIONS.map(([version = '', text]) => {
            const current = versionName(inUse.version) === `v${version}`
            return (
              <li
                key={version}
                className={`flex flex-col pt-4 ${current ? 'border-t-2 border-ink' : 'border-t border-rule-2'}`}
              >
                <p className="flex items-center gap-2.5">
                  <span
                    className={`num font-display text-[30px] font-bold leading-none ${current ? 'text-ink' : 'text-ink-3'}`}
                  >
                    v{version}
                  </span>
                  {current && (
                    <span className="rounded-sm border border-ink-4 px-[7px] py-0.5 text-xs font-semibold text-ink">
                      In use
                    </span>
                  )}
                </p>
                <p className="mt-2 mb-2.5 max-w-[250px] grow text-sm text-ink-2">{text}</p>
                <Stages version={version} />
              </li>
            )
          })}
        </ol>
      </section>
    </Page>
  )
}

/** The stages a version made the official odds for, as chips; the event named when there are more. */
function Stages({ version }: { version: string }) {
  const events = followedEvents.filter((e) => !e.config.backtest)
  const used = events.flatMap((e) =>
    e.config.stages
      .filter((s) => versionName(stageParams(s).version) === `v${version}`)
      .filter(() => e.status !== 'upcoming')
      .map((s) => ({
        key: `${e.config.id}-${s.id}`,
        label: events.length > 1 ? `${e.summary.look.mark}: ${s.name}` : s.name,
      })),
  )
  const known = allParams.some((p) => versionName(p.version) === `v${version}`)
  return (
    <p className="flex flex-wrap gap-1.5 text-xs">
      {used.map((s) => (
        <span key={s.key} className="rounded-sm bg-fill px-2 py-[3px]">
          {s.label}
        </span>
      ))}
      {used.length === 0 && (
        <span className="rounded-sm bg-fill px-2 py-[3px] text-ink-3">
          {known ? 'Compared only' : 'Not used'}
        </span>
      )}
    </p>
  )
}

function Fact({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.06em] text-ink-4">{label}</dt>
      <dd className="num mt-1 text-base font-semibold">{value}</dd>
      {note && <dd className="text-xs text-ink-4">{note}</dd>}
    </div>
  )
}

function Good({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3.5 border-t border-rule py-3.5">
      <svg
        viewBox="0 0 24 24"
        className="size-6 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        aria-hidden="true"
      >
        {icon}
      </svg>
      <span className="max-w-prose">{children}</span>
    </li>
  )
}
