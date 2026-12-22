import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  LEVEL_STEP_DARK,
  LEVEL_STEP_LIGHT,
  LEVEL_STEP_TINT,
} from '../../../scripts/lib/ui-measure.ts'

/**
 * The background levels (docs/core/design.md, "Background levels"), checked on the tokens and in the
 * code; what sits on what on the drawn pages is checked by `npm run ui-audit` (kind `level`).
 */
const site = join(import.meta.dirname, '../..')
const css = readFileSync(join(site, 'src/theme.css'), 'utf8')

type Rgb = [number, number, number]

/** The tokens written in the rule of `selector` that sets the levels. */
function block(selector: string): Record<string, string> {
  const rules = css.split('\n}').filter((rule) => rule.includes('--page: #'))
  const body = rules.find((rule) => rule.includes(`\n${selector} {`))
  if (!body) throw new Error(`No rule ${selector} with the levels in theme.css`)
  return Object.fromEntries(
    [...body.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', m[2] ?? '']),
  )
}
const light = block(':root')
const themes = {
  dark: { ...light, ...block(':root[data-theme="dark"]') },
  light,
  // The header, the footer and their menus, dark in both themes.
  frame: { ...light, ...block('.brand-frame') },
}
type Theme = keyof typeof themes

function color(theme: Theme, token: string): Rgb {
  const value = themes[theme][token as keyof (typeof themes)[Theme]] as string | undefined
  const name = value?.match(/^var\(--([a-z0-9-]+)\)$/)?.[1]
  if (name) return color(theme, name)
  const hex = value?.match(/^#([0-9a-f]{6})$/)?.[1]
  if (!hex) throw new Error(`--${token} is not a plain colour in ${theme}: ${value}`)
  return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Rgb
}
const mix = (top: Rgb, share: number, under: Rgb) =>
  top.map((v, i) => v * share + (under[i] ?? 0) * (1 - share)) as Rgb
/** The share a hover lays over a level: one per theme. */
const hoverShare = (theme: Theme) => Number.parseFloat(themes[theme]['hover-share'] ?? '') / 100
/** The share of its colour any other fill lays over a level, as theme.css writes it. */
const share = (token: string) => {
  const percent = css.match(new RegExp(`--${token}: color-mix\\(in srgb, var\\(--\\w+\\) (\\d+)%`))
  if (!percent) throw new Error(`No share for --${token}`)
  return Number(percent[1]) / 100
}
const luminance = (c: Rgb) => {
  const [r = 0, g = 0, b = 0] = c.map((v) =>
    v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
  )
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const lightness = (c: Rgb) => {
  const y = luminance(c)
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y
}
const contrast = (a: Rgb, b: Rgb) => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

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
    const metals = ['metal-gold', 'metal-silver', 'metal-bronze', 'live']
    const tints = [at('win-soft'), at('loss-soft'), ...metals.map((m) => mix(at(m), 0.07, ground))]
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
