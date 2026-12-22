import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import exceptionsJson from './size-scale-exceptions.json'

/**
 * The text and spacing scale of docs/core/design.md ("Sizes"), for new and changed code. Values off
 * the scale that were there before it are listed per file, with how often each is used, in
 * `size-scale-exceptions.json`. That list may only get shorter: a new or extra value fails, and so
 * does a listed one that is gone. After removing some, shorten the list with
 * `SHRINK=1 npx vitest run site/src/lib/size-scale.test.ts` (it never adds or raises an entry).
 */
const TEXT = [12, 13, 14, 16, 20, 24, 32, 40, 48, 64]
const SPACE = [0, 1, 2, 4, 6, 8, 10, 12, 16, 20, 24, 32, 40, 48, 64]

/** Tailwind's named text sizes, in px. */
const NAMED: Record<string, number> = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
  '4xl': 36,
  '5xl': 48,
  '6xl': 60,
  '7xl': 72,
  '8xl': 96,
  '9xl': 128,
}

/** Sizes as Tailwind classes (`text-…`, padding, margin, gap), and font sizes set by hand. */
const TEXT_CLASS = /(?<![\w-])text-(xs|sm|base|lg|\d?xl|\[(?:length:)?[\d.][^\]\s]*\])(?![\w-])/g
const SPACE_CLASS =
  /(?<![\w-])-?(?:p|m|px|py|pt|pr|pb|pl|ps|pe|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y)-(px|\d+(?:\.\d+)?|\[[^\]\s]+\])(?![\w-])/g
const BY_HAND = /\b(?:fontSize|font-size)\b/g

/** `[13px]` or `[length:13px]` → 13; undefined for any other unit or a sum. */
const arbitrary = (value: string): number | undefined => {
  const px = value.match(/^\[(?:length:)?([\d.]+)px\]$/)?.[1]
  return px === undefined ? undefined : Number(px)
}

/** Every size in a source text that is not on the scale, with how often it is used. */
function offScale(source: string): Record<string, number> {
  const found: Record<string, number> = {}
  const add = (name: string) => {
    found[name] = (found[name] ?? 0) + 1
  }
  for (const [name, value = ''] of source.matchAll(TEXT_CLASS)) {
    const px = NAMED[value] ?? arbitrary(value)
    if (px === undefined || !TEXT.includes(px)) add(name)
  }
  for (const [name, value = ''] of source.matchAll(SPACE_CLASS)) {
    const px = value === 'px' ? 1 : value.startsWith('[') ? arbitrary(value) : Number(value) * 4
    if (px === undefined || !SPACE.includes(px)) add(name)
  }
  for (const [name] of source.matchAll(BY_HAND)) add(name)
  return found
}

const src = new URL('../', import.meta.url)
const listFile = new URL('./size-scale-exceptions.json', import.meta.url)
const listed: Record<string, Record<string, number>> = exceptionsJson
const now = Object.fromEntries(
  globSync('**/*.{ts,tsx}', { cwd: src })
    .filter((file) => !file.endsWith('.test.ts'))
    .sort()
    .map((file) => [file, offScale(readFileSync(new URL(file, src), 'utf8'))] as const)
    .filter(([, sizes]) => Object.keys(sizes).length > 0),
)

if (process.env.SHRINK) {
  const shorter = Object.entries(listed).flatMap(([file, sizes]) => {
    const kept = Object.entries(sizes).flatMap(([name, count]) => {
      const left = Math.min(count, now[file]?.[name] ?? 0)
      return left > 0 ? [[name, left] as const] : []
    })
    return kept.length > 0 ? [[file, Object.fromEntries(kept)] as const] : []
  })
  writeFileSync(listFile, `${JSON.stringify(Object.fromEntries(shorter), null, 2)}\n`)
}

describe('the text and spacing scale', () => {
  it('is the one in the design rules', () => {
    const rules = readFileSync('docs/core/design.md', 'utf8')
    expect(rules).toContain(`Text sizes in px: ${TEXT.join(', ')}.`)
    expect(rules).toContain(`(padding, margin, gap): ${SPACE.join(', ')}.`)
  })

  it('finds sizes off the scale', () => {
    expect(offScale('text-sm sm:text-[13px] text-ink p-2.5 -mb-px mx-auto gap-[12px] w-7')).toEqual(
      {},
    )
    expect(
      offScale('text-lg md:text-[15px] text-[0.6em] p-3.5 -mt-[7px] lg:gap-x-7 text-[15px]'),
    ).toEqual({
      'text-lg': 1,
      'text-[15px]': 2,
      'text-[0.6em]': 1,
      'p-3.5': 1,
      '-mt-[7px]': 1,
      'gap-x-7': 1,
    })
    expect(offScale('style={{ fontSize: 15 }}')).toEqual({ fontSize: 1 })
  })

  it.skipIf(process.env.SHRINK)('has no new exception, and no listed one that is gone', () => {
    const added: string[] = []
    const gone: string[] = []
    for (const file of new Set([...Object.keys(now), ...Object.keys(listed)])) {
      for (const name of new Set([
        ...Object.keys(now[file] ?? {}),
        ...Object.keys(listed[file] ?? {}),
      ])) {
        const [is, was] = [now[file]?.[name] ?? 0, listed[file]?.[name] ?? 0]
        if (is > was) added.push(`${file}: ${name} (${is}, listed ${was})`)
        if (is < was) gone.push(`${file}: ${name} (${is}, listed ${was})`)
      }
    }
    expect(added, 'off the scale: use a size from docs/core/design.md, "Sizes"').toEqual([])
    expect(gone, 'fewer than listed, good: shorten the list with SHRINK=1 (see above)').toEqual([])
  })
})
