/**
 * What the variants page shows (`#/lab`; how to use it: `.claude/skills/ui-review/SKILL.md`,
 * "Variants"). One entry per open choice, two to four variants each, built from the site's real
 * components on frozen data. Remove an entry once the choice is made.
 */
import type { ReactNode } from 'react'
import configJson from '../../../data/events/pgl-major-singapore-2026/config.json'
import resultsJson from '../../../data/events/pgl-major-singapore-2026/results.json'
import teamsJson from '../../../data/events/pgl-major-singapore-2026/teams.json'
import { EventConfig, EventResults, EventTeams } from '../../../data/schemas/index.ts'
import { HomeBoard } from '../components/HomeBoard.tsx'
import { eventSummaries } from '../lib/data.ts'
import { type EventSummary, fullSummary } from '../lib/event-summary.ts'

/** The widths the site is checked at. */
export type LabWidth = 1440 | 1024 | 375

export interface Variant {
  /** What it does, in a few words; the page letters them A, B, C, D. */
  name: string
  render: () => ReactNode
}

/** A choice about the whole site: each variant is the real site, opened with its own `?…` option. */
export interface SiteVariant {
  name: string
  /** The part of the address before the `#`, e.g. `levels=B`. */
  search: string
}

/** A real page to look at the site variants on. */
export interface LabPage {
  label: string
  hash: string
}

export interface Experiment {
  /** In the address: `#/lab/<id>`. */
  id: string
  title: string
  /** The question the variants answer. */
  question: string
  /** The width it opens at. */
  width: LabWidth
  variants:
    | [Variant, Variant, Variant?, Variant?]
    | [SiteVariant, SiteVariant, SiteVariant?, SiteVariant?]
  /** The pages to pick from, for site variants. */
  pages?: LabPage[]
}

/** PGL Singapore with every result in, whatever date the preview states are cut at. */
const singapore = fullSummary(
  {
    config: EventConfig.parse(configJson),
    results: EventResults.parse(resultsJson),
    teams: EventTeams.parse(teamsJson),
  },
  '2026-12-22',
)

/** Named events, always as upcoming, so the picture does not change with the calendar. */
const asUpcoming = (...ids: string[]): EventSummary[] =>
  ids.flatMap((id) => {
    const event = eventSummaries.find((e) => e.id === id)
    return event ? [{ ...event, status: 'upcoming' as const }] : []
  })

/** Home between two events: nothing live, one finished. */
const betweenEvents = {
  live: [],
  upcoming: asUpcoming(
    'blast-bounty-winter-2027',
    'pgl-bucharest-2027',
    'iem-krakow-2027',
    'pgl-cluj-napoca-2027',
    'blast-open-singapore-2027',
    'iem-rio-2027',
  ),
  finished: [singapore],
}

const SINGAPORE = '#/e/pgl-major-singapore-2026/'

export const experiments: Experiment[] = [
  {
    id: 'levels',
    title: 'Background shades',
    question: 'Which set of page, panel and box shades should the whole site use?',
    width: 1440,
    // The options themselves: levels.css.
    variants: [
      { name: 'Today', search: 'levels=A' },
      { name: 'Steps: the same page, each thing on top clearly lighter', search: 'levels=B' },
      { name: 'Charcoal: a softer dark page, a deeper light one', search: 'levels=C' },
      { name: 'Lines: two shades, boxes drawn with a line', search: 'levels=D' },
    ],
    pages: [
      { label: 'Stage 1', hash: `${SINGAPORE}stage/stage-1` },
      { label: 'Playoffs', hash: `${SINGAPORE}playoffs` },
      { label: 'Home', hash: '#/' },
      { label: 'Event overview', hash: SINGAPORE },
      { label: 'Market odds', hash: `${SINGAPORE}market` },
      { label: 'Teams', hash: '#/teams' },
    ],
  },
  {
    id: 'home-board-1024',
    title: 'Home board at 1024 px',
    question: 'Where does Finished go when it holds one event?',
    width: 1024,
    variants: [
      { name: 'Today: a full-width row below', render: () => <HomeBoard events={betweenEvents} /> },
      {
        name: 'Three columns from 1024 px',
        render: () => (
          <HomeBoard events={betweenEvents} layout={{ grid: 'md:grid-cols-2 lg:grid-cols-3' }} />
        ),
      },
      {
        name: 'Live and Finished stacked beside a longer Upcoming',
        render: () => (
          <HomeBoard
            events={betweenEvents}
            layout={{
              rows: 5,
              grid: 'md:grid-cols-2 md:grid-rows-[1fr_auto] xl:grid-cols-3 xl:grid-rows-1',
              upcoming: 'md:col-start-2 md:row-span-2 md:row-start-1 xl:row-span-1',
              finished: 'md:col-start-1 md:row-start-2 xl:col-start-3 xl:row-start-1',
            }}
          />
        ),
      },
    ],
  },
]
