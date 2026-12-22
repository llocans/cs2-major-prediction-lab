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

export interface Experiment {
  /** In the address: `#/lab/<id>`. */
  id: string
  title: string
  /** The question the variants answer. */
  question: string
  /** The width it opens at. */
  width: LabWidth
  variants: [Variant, Variant, Variant?, Variant?]
}

export const experiments: Experiment[] = []
