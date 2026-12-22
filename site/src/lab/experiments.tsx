/**
 * What the variants page shows (`#/lab`; how to use it: `.claude/skills/ui-review/SKILL.md`,
 * "Variants"). One entry per open choice, two to four variants each, built from the site's real
 * components on frozen data. Remove an entry once the choice is made.
 */
import type { ReactNode } from 'react'
import { HomeTop } from '../components/HomeHero.tsx'
import { HomeValuePicks } from '../components/HomeValuePicks.tsx'
import {
  BeforePlayoffs,
  Bracket,
  BracketKey,
  betweenEvents,
  majorNumbers,
  Probabilities,
} from './finished-major.tsx'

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

const SINGAPORE = '#/e/pgl-major-singapore-2026/'

/** Home's top between two events. */
const between = { events: betweenEvents, numbers: majorNumbers }
const PLAIN = [
  "Before each match, an AI model gives both teams' chance to win.",
  'See where it disagrees with the bookmakers, and how often it was right.',
]
const PICK =
  'Teams the AI model rates higher than the bookmakers do. Picked for the price, so often the underdog; not a tip on who wins.'

/** From the first-time visitor review (2026-12-22), most helpful to a newcomer first. */
export const experiments: Experiment[] = [
  {
    id: 'value-picks',
    title: '1. Value picks on home',
    question:
      'A newcomer read these as tips on who wins. Say what they are? (Totals here include a fictional event.)',
    width: 1440,
    variants: [
      { name: 'Today', render: () => <HomeValuePicks /> },
      { name: 'One line says what a pick is', render: () => <HomeValuePicks explain={PICK} /> },
      {
        name: 'The line, and each row names the pick (recommended)',
        render: () => <HomeValuePicks explain={PICK} named />,
      },
    ],
  },
  {
    id: 'before-playoffs',
    title: '2. Finished playoffs table',
    question: 'Once played it is all 100% and 0%. Show what AI gave each team before?',
    width: 1440,
    variants: [
      { name: 'Today: results, with the change in small', render: () => <Probabilities /> },
      {
        name: "AI's chances before the playoffs, and how each team did (recommended)",
        render: () => <BeforePlayoffs />,
      },
    ],
  },
  {
    id: 'hero',
    title: '3. Top of home',
    question: 'The button leads to an event with no predictions; 70% covers only the sure calls.',
    width: 1440,
    variants: [
      { name: 'Today', render: () => <HomeTop {...between} /> },
      {
        name: 'The hit rate over all matches, and a link to the last event',
        render: () => <HomeTop {...between} overall last="link" />,
      },
      {
        name: 'Plainer lines, and the last event as the button (recommended)',
        render: () => <HomeTop {...between} lines={PLAIN} overall last="button" />,
      },
    ],
  },
  {
    id: 'wrong-calls',
    title: '4. Wrong calls in the brackets',
    question: 'A crossed-out 74% ✗ read as a cancelled match. Drop the line through it?',
    width: 1440,
    variants: [
      { name: 'Today: crossed out', render: () => <Bracket /> },
      { name: 'Only the ✗', render: () => <Bracket plain /> },
      {
        name: 'Only the ✗, and a key that says what the % is (recommended)',
        render: () => <Bracket plain pickKey={<BracketKey />} />,
      },
    ],
  },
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
]
