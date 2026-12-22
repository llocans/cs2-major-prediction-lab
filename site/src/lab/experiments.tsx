/**
 * What the variants page shows (`#/lab`; how to use it: `.claude/skills/ui-review/SKILL.md`,
 * "Variants"). One entry per open choice, two to four variants each, built from the site's real
 * components on frozen data. Remove an entry once the choice is made.
 */
import type { ReactNode } from 'react'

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
  /** The part of the address before the `#`, e.g. `light=B`. */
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
  /** The theme it opens in, when the choice is about one theme. */
  theme?: 'dark' | 'light'
  variants:
    | [Variant, Variant, Variant?, Variant?]
    | [SiteVariant, SiteVariant, SiteVariant?, SiteVariant?]
  /** The pages to pick from, for site variants. */
  pages?: LabPage[]
}

const SINGAPORE = '#/e/pgl-major-singapore-2026/'

export const experiments: Experiment[] = [
  {
    id: 'light',
    title: 'Light theme colours',
    question: 'Which green, red and orange should the light theme use?',
    width: 1440,
    theme: 'light',
    // The options themselves: light.css.
    variants: [
      { name: 'Today', search: 'light=A' },
      { name: 'Deeper: stronger green, red and orange, no grey mixed in', search: 'light=B' },
      { name: 'Brighter: B, with brighter bars, squares and arrows', search: 'light=C' },
      { name: 'Chips: C, with each finished % on a tinted chip', search: 'light=D' },
    ],
    pages: [
      { label: 'Stage 1', hash: `${SINGAPORE}stage/stage-1` },
      { label: 'Playoffs', hash: `${SINGAPORE}playoffs` },
      { label: 'Home', hash: '#/' },
      { label: 'Accuracy', hash: `${SINGAPORE}accuracy?stage=stage-1` },
      { label: 'Market odds', hash: `${SINGAPORE}market` },
      { label: 'Teams', hash: '#/teams' },
    ],
  },
]
