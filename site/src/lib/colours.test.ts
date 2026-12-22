import { describe, expect, it } from 'vitest'
import { chroma, color, contrast, distance, hex, mix, type Rgb, themes } from './theme-css.ts'

/**
 * The status colours (docs/core/design.md, "Telling the colours apart"): colourful enough not to read
 * as grey, and far enough from each other. Contrast alone misses both: the first light theme passed it
 * with a green and a red that looked the same from afar. The limits are our own numbers, set just
 * under what the dark theme measured when the user found it easy to read (2026-12-22).
 */
const CHROMA = 0.085
const APART: Array<[string, string, number]> = [
  ['win', 'loss', 0.155],
  ['pick-win', 'pick-loss', 0.155],
  ['pick-win', 'ink-3', 0.085],
  ['pick-loss', 'ink-3', 0.085],
  ['loss', 'accent', 0.06],
  ['loss', 'live', 0.075],
  ['live', 'accent', 0.085],
]
const STATUS = ['win', 'loss', 'accent', 'live', 'pick-win', 'pick-loss']
/** The match squares: won, a close loss, an upset. */
const SQUARES = ['win-mark', 'loss-close-fill', 'loss']
const SQUARES_APART = 0.08

/** Every limit a theme's colours break, in words. */
function broken(at: (token: string) => Rgb): string[] {
  const found: string[] = []
  const check = (what: string, value: number, least: number) => {
    if (value < least) found.push(`${what}: ${value.toFixed(3)}, at least ${least}`)
  }
  for (const token of STATUS) check(`${token} colourful`, chroma(at(token)), CHROMA)
  for (const [a, b, least] of APART) check(`${a} from ${b}`, distance(at(a), at(b)), least)
  for (const [i, a] of SQUARES.entries())
    for (const b of SQUARES.slice(i + 1))
      for (const blind of ['red', 'green'] as const)
        check(
          `squares ${a} from ${b}, ${blind} blind`,
          distance(at(a), at(b), blind),
          SQUARES_APART,
        )
  return found
}

describe('status colours', () => {
  it('are colourful and apart in light', () => {
    expect(broken((token) => color('light', token))).toEqual([])
  })

  it('are colourful and apart in dark, but for one known pair of squares', () => {
    // The limit stays: this pair is told apart by the cross on an upset instead (below).
    expect(broken((token) => color('dark', token))).toEqual([
      'squares win-mark from loss, green blind: 0.034, at least 0.08',
    ])
  })

  it('puts a cross on an upset square in both themes', () => {
    for (const theme of ['dark', 'light'] as const)
      expect(themes[theme]['upset-cross'], theme).toMatch(/^url\(/)
  })

  it('fails on the light colours before 2026-12-22, which passed the contrast check', () => {
    const [win, loss, grey] = [hex('#2a6248'), hex('#8f3328'), hex('#4b4f56')]
    const old: Record<string, Rgb> = {
      win,
      loss,
      accent: hex('#a63808'),
      live: hex('#b3262b'),
      'ink-3': grey,
      'pick-win': mix(win, 0.7, grey),
      'pick-loss': mix(loss, 0.7, grey),
      'win-mark': win,
      'loss-close-fill': hex('#b07068'),
    }
    const failed = broken((token) => old[token] ?? grey).map((line) => line.split(':')[0])
    expect(failed).toEqual([
      'win colourful',
      'pick-win colourful',
      'pick-win from pick-loss',
      'pick-win from ink-3',
      'loss from accent',
      'loss from live',
      'live from accent',
      'squares win-mark from loss, green blind',
    ])
  })

  it.each(['dark', 'light'] as const)('keeps marks at 3:1 and chips readable in %s', (theme) => {
    const at = (token: string) => color(theme, token)
    for (const level of ['page', 'panel'])
      for (const mark of ['accent-mark', 'win-mark', 'loss'])
        expect(contrast(at(mark), at(level)), `${mark} on ${level}`).toBeGreaterThanOrEqual(3)
    for (const pick of ['pick-win', 'pick-loss']) {
      const grounds = theme === 'light' ? [`${pick}-chip`] : ['panel', 'box']
      for (const ground of grounds)
        expect(contrast(at(pick), at(ground)), `${pick} on ${ground}`).toBeGreaterThanOrEqual(4.5)
    }
  })
})
