import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  LEVEL_STEP_DARK,
  LEVEL_STEP_LIGHT,
  LEVEL_STEP_TINT,
} from '../../../scripts/lib/ui-measure.ts'
import { color, contrast, hoverShare, lightness, mix, share, themes } from './theme-css.ts'

/**
 * The background levels (docs/core/design.md, "Background levels"), checked on the tokens and in the
 * code; what sits on what on the drawn pages is checked by `npm run ui-audit` (kind `level`).
 */
const site = join(import.meta.dirname, '../..')

describe.each(['dark', 'light'] as const)('levels in the %s theme', (theme) => {
  const at = (token: string) => color(theme, token)
  const least = theme === 'dark' ? LEVEL_STEP_DARK : LEVEL_STEP_LIGHT
  const levels = ['page', 'panel', 'box'] as const

  it('gets lighter from page to panel to box, each by the smallest step', () => {
    expect(lightness(at('panel')) - lightness(at('page'))).toBeGreaterThanOrEqual(least)
    expect(lightness(at('box')) - lightness(at('panel'))).toBeGreaterThanOrEqual(least)
  })

  it('keeps a tinted panel lighter than the page and near a plain panel', () => {
    const ground = at('tint-ground')
    const metals = ['metal-gold', 'metal-silver', 'metal-bronze']
    const tints = [
      at('win-soft'),
      at('loss-soft'),
      mix(at('live'), 0.06, ground),
      ...metals.map((m) => mix(at(m), 0.07, ground)),
    ]
    for (const tint of tints) {
      expect(lightness(tint) - lightness(at('page'))).toBeGreaterThanOrEqual(LEVEL_STEP_TINT)
      expect(Math.abs(lightness(tint) - lightness(at('panel')))).toBeLessThanOrEqual(6.5)
    }
  })

  it('keeps every text colour at 4.5:1 on every level', () => {
    for (const level of levels)
      for (const text of ['ink', 'ink-2', 'ink-3', 'ink-4', 'accent', 'win', 'loss'])
        expect(contrast(at(text), at(level)), `--${text} on --${level}`).toBeGreaterThanOrEqual(4.5)
    // "Live" as a word stands on the page or a panel, never in a box (there it is a filled badge).
    for (const level of ['page', 'panel'] as const)
      expect(contrast(at('live'), at(level)), `--live on --${level}`).toBeGreaterThanOrEqual(4.5)
    expect(contrast(at('live-ink'), at('live'))).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps it on a hovered page row or panel, and on chips and selected rows for their inks', () => {
    for (const level of ['page', 'panel'] as const)
      for (const text of ['ink', 'ink-2', 'ink-3', 'ink-4', 'accent', 'win', 'loss'])
        expect(
          contrast(at(text), mix(at('tone'), hoverShare(theme), at(level))),
          `--${text} on a hovered --${level}`,
        ).toBeGreaterThanOrEqual(4.5)
    for (const level of levels)
      for (const text of ['ink', 'ink-2', 'ink-3', 'win', 'loss'])
        expect(
          contrast(at(text), mix(at('tone'), share('fill'), at(level))),
          `--${text} on a fill on --${level}`,
        ).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps a hovered panel apart from the page, and the hover itself visible', () => {
    const hovered = lightness(mix(at('tone'), hoverShare(theme), at('panel')))
    expect(hovered - lightness(at('page'))).toBeGreaterThanOrEqual(1.5)
    expect(Math.abs(hovered - lightness(at('panel')))).toBeGreaterThanOrEqual(1.5)
  })

  it('keeps a heading strip apart from the page and its panel', () => {
    const percent = Number.parseFloat(themes[theme]['strip-share'] ?? '') / 100
    const strip = lightness(mix(at('tone'), percent, at('panel')))
    for (const level of ['page', 'panel'] as const)
      expect(Math.abs(strip - lightness(at(level)))).toBeGreaterThanOrEqual(2.5)
  })

  it('keeps the what-if % readable on its own hover', () => {
    for (const level of ['panel', 'box'] as const) {
      const hover = mix(at('accent'), share('accent-soft'), at(level))
      expect(contrast(at('accent'), hover)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps the soft loss squares at 3:1 on the page and a panel', () => {
    for (const level of ['page', 'panel'] as const)
      expect(contrast(at('loss-close'), at(level))).toBeGreaterThanOrEqual(3)
  })
})

it('keeps the header and its menus in the same order', () => {
  const step = lightness(color('frame', 'panel')) - lightness(color('frame', 'page'))
  expect(step).toBeGreaterThanOrEqual(LEVEL_STEP_DARK)
})

describe('level classes in the code', () => {
  const files = globSync('src/**/*.tsx', { cwd: site }).map((file) => ({
    file,
    lines: readFileSync(join(site, file), 'utf8').split('\n'),
  }))
  /** Every line that breaks a rule, as `file:line text`. */
  const found = (broken: (line: string) => boolean) =>
    files.flatMap(({ file, lines }) =>
      lines.flatMap((line, i) => (broken(line) ? [`${file}:${i + 1} ${line.trim()}`] : [])),
    )

  it('has no level under the old names, which draw nothing now', () => {
    expect(files.length).toBeGreaterThan(40)
    expect(found((line) => /\b(bg|text|border)-paper\b/.test(line))).toEqual([])
  })

  it('hovers with the overlay, never by swapping the level', () => {
    expect(found((line) => /hover:bg-(page|panel|box|fill|strip|rule)\b/.test(line))).toEqual([])
  })

  it('uses a line colour as a ground only for lines and the gaps of a joined grid', () => {
    const line = /\b(gap-px|gap-0\.5|h-0\.5|h-px|w-px)\b/
    expect(found((text) => /\bbg-rule(-2)?\b/.test(text) && !line.test(text))).toEqual([])
  })
})
