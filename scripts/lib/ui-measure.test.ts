import { existsSync } from 'node:fs'
import { type Browser, chromium } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  LEVEL_STEP_DARK,
  LEVEL_STEP_LIGHT,
  LEVEL_STEP_TINT,
  LINE_MAX_CHARS,
  type Measured,
  measure,
  SPREAD_MIN_BOX,
  SPREAD_MIN_PX,
  SPREAD_MIN_SHARE,
  UNEVEN_MIN_PX,
  UNEVEN_MIN_SHARE,
} from './ui-measure.ts'

/**
 * Feeds `measure` small pages with one known problem each (and a clean one), so the UI audit can
 * never quietly stop catching what it is meant to catch.
 */
const page = (body: string, column = 300) => `<!doctype html><html><head><style>
  body { margin: 0; background: #f5f4ef; color: #15171b; font: 14px sans-serif; }
  main { width: ${column}px; margin: 0 16px; }
  .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style></head><body><main>${body}</main></body></html>`

// Skipped where Chromium is not installed (e.g. a cloud session); CI installs it, so it always runs there.
const hasChromium = existsSync(chromium.executablePath())

let browser: Browser

beforeAll(async () => {
  if (hasChromium) browser = await chromium.launch()
})

afterAll(async () => {
  await browser?.close()
})

async function run(body: string, mobile = false, column = 300): Promise<Measured> {
  const tab = await browser.newPage({ viewport: { width: column + 75, height: 600 } })
  await tab.setContent(page(body, column))
  const result = await tab.evaluate(measure, mobile)
  await tab.close()
  return result
}

const kinds = (m: Measured) => m.failures.map((f) => f.kind)

describe.skipIf(!hasChromium)('measure', () => {
  it('passes a clean page', async () => {
    const result = await run('<h1>Stage 1</h1><p>Readable text with room to spare.</p>')
    expect(result.failures).toEqual([])
  })

  it('measures only an open modal dialog, not the page it covers', async () => {
    const tab = await browser.newPage({ viewport: { width: 375, height: 600 } })
    await tab.setContent(
      page(
        '<p>Behind the panel</p><dialog style="position:fixed;inset:0;margin:0"><p>In front</p><p style="margin-top:-30px">Over it</p></dialog>',
      ),
    )
    await tab.evaluate(() => document.querySelector('dialog')?.showModal())
    const result = await tab.evaluate(measure, false)
    await tab.close()
    expect(result.failures.map((f) => f.detail)).toEqual(['<p> "In front" / <p> "Over it"'])
  })

  it('catches cut-off text', async () => {
    const result = await run('<div class="truncate" style="width:60px">Ninjas in Pyjamas</div>')
    expect(kinds(result)).toContain('cut-off')
  })

  it('catches content sticking out of the page column and a horizontal page scroll', async () => {
    const result = await run('<table style="width:420px"><tr><td>wide</td></tr></table>')
    expect(kinds(result)).toEqual(expect.arrayContaining(['sticks-out', 'page-scroll']))
  })

  it('catches a table wider than its box, even inside the page column', async () => {
    const result = await run(
      '<div style="width:200px"><table style="width:280px"><tr><td>wide</td></tr></table></div>',
    )
    expect(kinds(result)).toEqual(['too-wide'])
  })

  it('catches content hidden in an unmarked scroll box', async () => {
    const result = await run(
      '<div style="overflow-x:auto"><table style="width:420px"><tr><td>wide</td></tr></table></div>',
    )
    expect(kinds(result)).toEqual(['scroll-box'])
  })

  it('accepts a scroll box marked data-scrolls (the brackets)', async () => {
    const result = await run(
      '<div data-scrolls style="overflow-x:auto"><table style="width:420px"><tr><td>wide</td></tr></table></div>',
    )
    expect(result.failures).toEqual([])
  })

  it('catches text drawn over other text', async () => {
    const result = await run(
      '<div style="position:relative;height:20px"><span style="position:absolute;left:0">62%</span><span style="position:absolute;left:4px">38%</span></div>',
    )
    expect(kinds(result)).toContain('overlap')
  })

  it('does not count wrapped lines of one paragraph as overlap', async () => {
    const result = await run(
      '<p><strong>Veto.</strong> The model follows the exact ban and pick order of the event, line after line after line.</p>',
    )
    expect(result.failures).toEqual([])
  })

  it('ignores text in a closed details element', async () => {
    const result = await run(
      '<details><summary>Round 1</summary><div class="truncate" style="width:20px">hidden text</div></details>',
    )
    expect(result.failures).toEqual([])
  })

  it('catches low contrast and passes AA contrast', async () => {
    const low = await run('<p style="color:#868a93">muted</p>')
    expect(low.failures[0]?.detail).toMatch(/^#868a93 on #f5f4ef is 3\.1\d:1/)
    const ok = await run('<p style="color:#666970">muted</p>')
    expect(ok.failures).toEqual([])
  })

  it('reads color-mix colours, as a background and as text', async () => {
    const ground = await run(
      '<div style="background:color-mix(in srgb, #000 90%, #fff)"><p style="color:#333">dim</p></div>',
    )
    expect(ground.failures[0]?.detail).toMatch(/^#333333 on #1a1a1a /)
    const text = await run('<p style="color:color-mix(in srgb, #fff 90%, #000)">pale</p>')
    expect(kinds(text)).toEqual(['contrast'])
  })

  it('measures text on a declared ground (data-ground) against that ground', async () => {
    const on = await run('<div data-ground="#131012"><p style="color:#ecebe6">on a photo</p></div>')
    expect(on.failures).toEqual([])
    const off = await run('<div><p style="color:#ecebe6">on the page</p></div>')
    expect(off.failures[0]?.kind).toBe('contrast')
  })

  it('catches two neighbours pushed to the far ends of a row', async () => {
    const result = await run(
      '<div style="display:flex;justify-content:space-between"><span>Playoffs</span><span>5/8</span></div>',
      false,
      600,
    )
    expect(kinds(result)).toEqual(['spread'])
    expect(result.failures[0]?.detail).toMatch(
      /^\d{3}px empty .* between <span> "Playoffs" and <span> "5\/8"/,
    )
    expect(result.failures[0]?.rect?.width).toBeGreaterThan(200)
  })

  it('measures what is drawn, so a stretched empty box does not hide a gap', async () => {
    const stretched = await run(
      '<div style="display:flex"><span style="flex:1">Playoffs</span><span>5/8</span></div>',
      false,
      600,
    )
    expect(kinds(stretched)).toEqual(['spread'])
    // A painted box (a bar's track) is drawn, so it fills the row.
    const bar = await run(
      '<div style="display:flex"><span style="flex:1;background:#ccc">bar</span><span>5/8</span></div>',
      false,
      600,
    )
    expect(bar.failures).toEqual([])
  })

  it('passes neighbours that sit together, and small gaps in a narrow box', async () => {
    const grouped = await run(
      '<div style="display:flex;gap:12px"><span>Playoffs</span><span>5/8</span></div>',
      false,
      600,
    )
    expect(grouped.failures).toEqual([])
    const narrow = await run(
      '<div style="display:flex;gap:80px"><span>Stage 1</span><span>Done</span></div>',
    )
    expect(narrow).toEqual({ failures: [], warnings: [] })
  })

  it('warns about a gap in a narrow box, unless it is a column', async () => {
    const row = (name: string, value: string) =>
      `<li style="display:flex;justify-content:space-between"><span>${name}</span><span>${value}</span></li>`
    const alone = await run(`<ul style="padding:0">${row('Stage 1', '19')}</ul>`)
    expect(alone.failures).toEqual([])
    expect(alone.warnings.map((w) => w.kind)).toEqual(['spread-narrow'])
    // A bracket's scores, a list's %: the numbers line up from row to row.
    const column = await run(
      `<ul style="padding:0">${row('FURIA', '2')}${row('Vitality', '1')}</ul>`,
    )
    expect(column).toEqual({ failures: [], warnings: [] })
  })

  it('catches a card much taller than what it holds', async () => {
    const card = (style: string, more = '') =>
      `<section style="border:1px solid;padding:16px;${style}"><p style="margin:0">Map strength</p>${more}</section>`
    const hollow = await run(card('height:300px'))
    expect(kinds(hollow)).toEqual(['hollow'])
    expect(hollow.failures[0]?.rect?.height).toBeGreaterThan(200)
    // The same space between its two parts (a link pushed to the bottom of a stretched card).
    const pushed = card(
      'height:300px;display:flex;flex-direction:column',
      '<a style="margin-top:auto">All events</a>',
    )
    expect(kinds(await run(pushed))).toEqual(['hollow'])
    // A little room, or a chart's bar whose height is its value.
    expect(kinds(await run(card('height:100px')))).toEqual([])
    expect(kinds(await run(`<div data-chart>${card('height:300px')}</div>`))).toEqual([])
  })

  it('warns about a block that ends far above its neighbour', async () => {
    const row = (extra: string) =>
      `<div style="display:flex;align-items:start;gap:16px"><img alt="" style="width:120px;height:40px;${extra}"><img alt="" style="width:120px;height:500px"></div>`
    const uneven = await run(row(''))
    expect(uneven.failures).toEqual([])
    expect(uneven.warnings.map((w) => w.kind)).toEqual(['uneven'])
    // A sticky side box follows the reader down.
    expect((await run(row('position:sticky;top:0'))).warnings).toEqual([])
  })

  it('leaves charts out and lists a gap marked data-spread as a warning', async () => {
    const row =
      '<div style="display:flex;justify-content:space-between"><span>40%</span><span>100%</span></div>'
    expect(
      (await run(`<figure data-chart style="margin:0">${row}</figure>`, false, 600)).failures,
    ).toEqual([])
    const marked = await run(
      '<div data-spread="axis ends" style="display:flex;justify-content:space-between"><span>a</span><span>b</span></div>',
      false,
      600,
    )
    expect(marked.failures).toEqual([])
    expect(marked.warnings.map((w) => w.detail)).toEqual(['1x data-spread="axis ends"'])
  })

  it('does not take a faint watermark for a neighbour', async () => {
    const row = (mark: string) =>
      `<div style="display:flex;justify-content:space-between"><span>Vitality</span><img ${mark} alt="" style="width:40px;height:40px"></div>`
    expect((await run(row(''), false, 600)).failures.map((f) => f.kind)).toEqual(['spread'])
    expect((await run(row('class="watermark"'), false, 600)).failures).toEqual([])
  })

  it('reports repeated rows once, with how many there are', async () => {
    const row =
      '<div class="row" style="display:flex;justify-content:space-between"><span>a</span><span>b</span></div>'
    const result = await run(row.repeat(3), false, 600)
    expect(result.failures.map((f) => f.detail.match(/\((\d) like it/)?.[1])).toEqual(['3'])
  })

  it('catches lines too long to read', async () => {
    const long = await run(
      `<p style="font-size:5px">${'Every prediction is saved before its round starts and never edited. '.repeat(3)}</p>`,
    )
    expect(kinds(long)).toEqual(['long-line'])
  })

  it('keeps the limits inside measure equal to the exported ones', () => {
    const source = measure.toString()
    const value = (name: string) => Number(source.match(new RegExp(`${name} = ([\\d.]+)`))?.[1])
    expect(value('spreadMinPx')).toBe(SPREAD_MIN_PX)
    expect(value('spreadMinShare')).toBe(SPREAD_MIN_SHARE)
    expect(value('spreadMinBox')).toBe(SPREAD_MIN_BOX)
    expect(value('unevenMinPx')).toBe(UNEVEN_MIN_PX)
    expect(value('unevenMinShare')).toBe(UNEVEN_MIN_SHARE)
    expect(value('lineMaxChars')).toBe(LINE_MAX_CHARS)
    expect(value('stepDark')).toBe(LEVEL_STEP_DARK)
    expect(value('stepLight')).toBe(LEVEL_STEP_LIGHT)
    expect(value('stepTint')).toBe(LEVEL_STEP_TINT)
  })

  describe('background levels', () => {
    const themes = {
      dark: { page: '#0e0f12', panel: '#1b1c20', box: '#28292d', ink: '#ecebe6' },
      light: { page: '#e7e4dc', panel: '#f1efe8', box: '#fbf9f2', ink: '#15171b' },
    }
    /** The details of the level failures of a body drawn in a theme's shades. */
    async function levels(body: string, shades: Partial<typeof themes.dark> = {}, theme = 'dark') {
      const c = { ...themes[theme as 'dark' | 'light'], ...shades }
      const result = await run(
        `<style>html, body, .bg-page { background: ${c.page}; color: ${c.ink} } .bg-panel { background: ${c.panel} } .bg-box { background: ${c.box} } .bg-panel, .bg-box { padding: 12px }</style>${body}`,
      )
      return result.failures.filter((f) => f.kind === 'level').map((f) => f.detail)
    }
    const match = (level: string) =>
      `<section class="bg-panel"><h2>0-0</h2><div class="${level}">NIP 13 M80 10</div></section>`

    it.each(['dark', 'light'])('passes page, panel, box in order (%s)', async (theme) => {
      expect(await levels(match('bg-box'), {}, theme)).toEqual([])
    })

    it.each(['dark', 'light'])(
      "catches the old bracket: a match in the page's shade (%s)",
      async (theme) => {
        const [first, ...rest] = await levels(match('bg-page'), {}, theme)
        expect(first).toMatch(/^the page's shade inside a panel: /)
        expect(rest).toEqual([])
      },
    )

    it('catches the old dark shades: right order, steps too small to see', async () => {
      const old = await levels(match('bg-box'), { panel: '#16171b', box: '#1a1b20' })
      expect(old).toEqual([
        expect.stringContaining('a panel 3.5 lighter than the page under it (at least 5.5)'),
        expect.stringContaining('a box 2.1 lighter than the panel under it (at least 5.5)'),
      ])
    })

    it('catches the old light shades: a raised box darker than its panel', async () => {
      const [old] = await levels(match('bg-box'), { box: '#dcd8ce' }, 'light')
      expect(old).toMatch(/^a box -\d/)
    })

    it('catches a panel in a panel and a box straight on the page', async () => {
      expect(await levels(match('bg-panel'))).toEqual([
        expect.stringMatching(/^a panel on a panel, it belongs on a page/),
      ])
      expect(await levels('<div class="bg-box">Match</div>')).toEqual([
        expect.stringMatching(/^a box on a page, it belongs on a panel/),
      ])
    })

    it('leaves table rows, small marks and a dialog alone', async () => {
      const row = '<table><tr class="bg-panel"><td>FURIA</td></tr></table>'
      const dot = '<span class="bg-page" style="display:block;width:14px;height:14px"></span>'
      expect(
        await levels(
          `<section class="bg-panel">${row}</section>${dot}<dialog open class="bg-page"><div class="bg-panel">Rating</div></dialog>`,
        ),
      ).toEqual([])
    })
  })

  it('measures text on a see-through fill, a hovered row and an oklab colour as drawn', async () => {
    const on = (style: string) =>
      run(
        `<div style="background:#28292d;color:#8d9199"><p style="${style}">Rating</p></div>`,
      ).then(kinds)
    expect(await on('')).toEqual([])
    expect(await on('background:rgb(236 235 230 / 0.08)')).toEqual(['contrast'])
    const row = 'rgb(236 235 230 / 0.08)'
    expect(await on(`background-image:linear-gradient(${row}, ${row})`)).toEqual(['contrast'])
    expect(await on('background:oklab(0.6 0 0 / 0.5)')).toEqual(['contrast'])
  })

  it('does not call the space round a note on a see-through veil empty', async () => {
    const card = (layer: string) =>
      run(
        `<div style="position:relative;height:400px;background:#eee"><p style="height:400px;margin:0;background:#ddd"></p><div style="position:absolute;inset:0;background:${layer}"><p style="margin:0">Title odds appear once the draw is known</p></div></div>`,
      ).then(kinds)
    expect(await card('oklab(0.95 0 0 / 0.55)')).toEqual([])
    expect(await card('#fff')).toEqual(['hollow'])
  })

  it('warns about crowded small tap targets on mobile only', async () => {
    const body =
      '<button style="width:16px;height:16px;padding:0">a</button><button style="width:16px;height:16px;padding:0;margin-left:2px">b</button>'
    expect((await run(body, true)).warnings.map((w) => w.kind)).toEqual(['tap-target'])
    expect((await run(body, false)).warnings).toEqual([])
  })
})
