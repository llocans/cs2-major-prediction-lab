import type { ReactNode } from 'react'
import { Page, PageHeader } from '../components/Page.tsx'
import { type EventData, params, stageParams } from '../lib/data.ts'

const STEPS = [
  ['Rate', 'A strength rating per team on every map'],
  ['Veto', 'Bans and picks, the way each team usually does them'],
  ['Match', 'Rating gaps on those maps give the win chance'],
  ['Simulate', `The rest of the event, played ${params.sim.runs.toLocaleString('en-US')} times`],
]

const SOURCES = [
  ['Valve rankings', 'Starting strength of every team'],
  ['HLTV', 'Map results and ban/pick habits, last 3 months'],
  ['Liquipedia', 'Draws and results'],
  ['Bookmakers', 'Odds to compare with, never used by the model'],
]

/** What each model version added, newest first. Which stages use it comes from the event config. */
const VERSIONS = [
  ['0.4', 'Adds form since the Valve rankings date and how big each map win was.'],
  ['0.3', 'Map strength from every map a team played, recent and LAN maps counting more.'],
  ['0.2', 'The veto uses each team’s real ban and pick habits.'],
  ['0.1', 'Valve rankings plus three months of map results.'],
]

/**
 * How the numbers on this site are made, in short: one sentence, four steps, the data, a few facts
 * and the model versions. Numbers come from params.json and the event config. The full spec is
 * docs/model.md.
 */
export function MethodologyPage({ event }: { event: EventData }) {
  const stagesOf = (version: string) => {
    const names = event.config.stages
      .filter((s) => stageParams(s).version.replace(/\.0$/, '') === version)
      .map((s) => s.name)
    return names.length > 0 ? names.join(', ') : 'Compared only'
  }

  return (
    <Page as="article" className="max-w-[72ch]">
      <PageHeader title="Methodology" subtitle="How the odds on this site are made." />

      <section className="flex flex-col gap-5">
        <p className="text-base">
          Each team gets a strength rating per map. The model plays out the map veto, turns rating
          gaps into win chances and plays the rest of the event{' '}
          <span className="num font-semibold text-accent">
            {params.sim.runs.toLocaleString('en-US')}
          </span>{' '}
          times in a simulation.
        </p>
        <ol className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="border-t-2 border-accent pt-2">
              <span className="font-display text-base font-bold">
                <span className="num mr-1.5 text-accent">{i + 1}</span>
                {title}
              </span>
              <span className="block text-balance text-xs text-ink-2">{text}</span>
            </li>
          ))}
        </ol>
      </section>

      <Section title="Data">
        <ul className="grid gap-x-3 gap-y-2 text-sm md:grid-cols-2">
          {SOURCES.map(([name, what]) => (
            <li key={name}>
              <span className="font-semibold">{name}</span>
              <span className="block text-pretty text-ink-2">{what}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Good to know">
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-pretty text-ink-2">
          <li>Ratings update after every match; new results arrive within 15 minutes.</li>
          <li>
            <span className="text-accent">Orange</span> is a prediction, plain text a real result.
            Click a prediction to try a what-if; it is never saved.
          </li>
          <li>
            Each round’s predictions are saved before it starts and never changed: see Track record.
          </li>
          <li>
            News like a stand-in can move a rating by at most {params.modifiers.maxAbs} points, with
            a source and an end date.
          </li>
        </ul>
      </Section>

      <Section title="Model versions">
        <ol className="flex flex-col text-sm">
          {VERSIONS.map(([version = '', text]) => (
            <li
              key={version}
              className="flex items-baseline gap-3 border-b border-rule py-2 last:border-b-0"
            >
              <span className="num w-10 shrink-0 font-display text-base font-bold">v{version}</span>
              <span className="text-balance">
                <span className="text-ink-2">{text}</span>
                <span className="block text-xs text-ink-3">{stagesOf(version)}</span>
              </span>
            </li>
          ))}
        </ol>
      </Section>
    </Page>
  )
}

/** A heading and its content close together; the page's larger gap separates sections. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="border-b border-ink pb-1 font-display text-2xl font-bold">{title}</h2>
      {children}
    </section>
  )
}
