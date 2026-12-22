import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Reads the colours out of theme.css and measures them, for the tests only (levels.test.ts,
 * colours.test.ts): nothing on the site imports it.
 */
const css = readFileSync(join(import.meta.dirname, '../theme.css'), 'utf8')

export type Rgb = [number, number, number]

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
export const themes = {
  dark: { ...light, ...block(':root[data-theme="dark"]') } as Record<string, string>,
  light,
  // The header, the footer and their menus, dark in both themes.
  frame: { ...light, ...block('.brand-frame') } as Record<string, string>,
}
export type Theme = keyof typeof themes

/** A token's colour: a hex value, another token, or a mix of two tokens. */
export function color(theme: Theme, token: string): Rgb {
  const value = themes[theme][token]
  const name = value?.match(/^var\(--([a-z0-9-]+)\)$/)?.[1]
  if (name) return color(theme, name)
  const mixed = value?.match(
    /^color-mix\(in srgb, var\(--([a-z0-9-]+)\) (\d+)%, var\(--([a-z0-9-]+)\)\)$/,
  )
  if (mixed?.[1] && mixed[3])
    return mix(color(theme, mixed[1]), Number(mixed[2]) / 100, color(theme, mixed[3]))
  if (!value || !/^#[0-9a-f]{6}$/.test(value))
    throw new Error(`--${token} is not a plain colour in ${theme}: ${value}`)
  return hex(value)
}
export const hex = (value: string) =>
  [1, 3, 5].map((i) => Number.parseInt(value.slice(i, i + 2), 16)) as Rgb
export const mix = (top: Rgb, share: number, under: Rgb) =>
  top.map((v, i) => v * share + (under[i] ?? 0) * (1 - share)) as Rgb
/** The share a hover lays over a level: one per theme. */
export const hoverShare = (theme: Theme) =>
  Number.parseFloat(themes[theme]['hover-share'] ?? '') / 100
/** The share of its colour any other fill lays over a level, as theme.css writes it. */
export const share = (token: string) => {
  const percent = css.match(new RegExp(`--${token}: color-mix\\(in srgb, var\\(--\\w+\\) (\\d+)%`))
  if (!percent) throw new Error(`No share for --${token}`)
  return Number(percent[1]) / 100
}

const linear = (c: Rgb) =>
  c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Rgb
const luminance = (c: Rgb) => {
  const [r, g, b] = linear(c)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** CIE L*, 0 black to 100 white. */
export const lightness = (c: Rgb) => {
  const y = luminance(c)
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y
}
/** WCAG contrast ratio. */
export const contrast = (a: Rgb, b: Rgb) => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** OKLab (Björn Ottosson, https://bottosson.github.io/posts/oklab/): even steps look even. */
function oklab([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
/** OKLCH chroma: how colourful, 0 is grey. */
export const chroma = (c: Rgb) => {
  const [, a, b] = oklab(linear(c))
  return Math.hypot(a, b)
}

/** Full red blindness and green blindness (Machado, Oliveira and Fernandes 2009), on linear light. */
const BLIND = {
  red: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  green: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
} as const
/** How far apart two colours look, in OKLab; `blind`: to a viewer who does not see that colour. */
export function distance(a: Rgb, b: Rgb, blind?: keyof typeof BLIND) {
  const seen = (c: Rgb) => {
    const light = linear(c)
    if (!blind) return oklab(light)
    const [r, g, bl] = light
    const rows = BLIND[blind].map(([x, y, z]) => x * r + y * g + z * bl)
    return oklab(rows.map((v) => Math.min(1, Math.max(0, v))) as Rgb)
  }
  const [p, q] = [seen(a), seen(b)]
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
}
