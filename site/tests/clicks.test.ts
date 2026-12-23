import { existsSync } from 'node:fs'
import { type Browser, type BrowserContextOptions, chromium, type Page } from 'playwright'
import { createServer, type ViteDevServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it, type TestContext } from 'vitest'

/**
 * What a visitor does, in a real browser on the development build: a what-if, the menus, a team's
 * panel, the theme button. The development build, so React's warnings show (the UI audit measures
 * the production build, which hides them): every test fails on a console error. It runs the preview
 * states (`site/.env.states`), where PGL Singapore is live and a what-if can be tried.
 */

// Skipped where Chromium is not installed (e.g. a cloud session); CI installs it, so it always runs there.
const hasChromium = existsSync(chromium.executablePath())
const EVENT = '#/e/pgl-major-singapore-2026/'
const DESKTOP = { width: 1440, height: 900 }
const PHONE = { width: 375, height: 812 }

let server: ViteDevServer
let browser: Browser
let base = ''

beforeAll(async () => {
  if (!hasChromium) return
  server = await createServer({
    mode: 'states',
    logLevel: 'error',
    // Its own cache, so a dev server running in this folder is not disturbed.
    cacheDir: '../node_modules/.vite-clicks',
    server: { port: 0, open: false },
  })
  await server.listen()
  base = server.resolvedUrls?.local[0] ?? ''
  browser = await chromium.launch()
  // The first load compiles the site; Vite may reload it once.
  const page = await browser.newPage()
  await page.goto(base)
  await page.getByRole('heading', { level: 1 }).waitFor()
  await page.close()
}, 60_000)

afterAll(async () => {
  await browser?.close()
  await server?.close()
})

/** Opens a page in a fresh browser profile; the test fails if the console shows an error. */
async function open(
  test: TestContext,
  route: string,
  options: BrowserContextOptions = {},
): Promise<Page> {
  const context = await browser.newContext({
    viewport: DESKTOP,
    colorScheme: 'dark',
    reducedMotion: 'reduce',
    ...options,
  })
  context.setDefaultTimeout(15_000)
  const page = await context.newPage()
  const errors: string[] = []
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  page.on('pageerror', (error) => errors.push(error.message))
  // The test's own hook: the tests run side by side.
  test.onTestFinished(async () => {
    await context.close()
    expect(errors).toEqual([])
  })
  await page.goto(`${base}${route}`)
  await page.locator('main > *').first().waitFor()
  return page
}

describe.skipIf(!hasChromium).concurrent('a visitor', { timeout: 60_000 }, () => {
  it('tries a what-if and resets it', async (test) => {
    const page = await open(test, `${EVENT}playoffs`)
    const bracket = page.getByRole('region', { name: 'Playoff bracket' })
    const team = bracket.getByRole('button', { name: /^Force FURIA to win/ }).first()
    await team.click()
    const bar = page.getByRole('status').filter({ hasText: 'What-if' })
    await bar.getByText('FURIA', { exact: true }).waitFor()
    const forced = bracket.getByRole('button', { name: /^FURIA forced to win/ })
    await forced.waitFor()
    expect(page.url()).toContain('?')
    // Its dashed what-if outline gives way to the keyboard ring.
    const outline = () => forced.evaluate((b) => getComputedStyle(b).outlineStyle)
    await page.keyboard.press('Tab')
    await forced.focus()
    expect(await outline()).toBe('solid')

    await bar.getByRole('button', { name: 'Reset 1 what-if' }).click()
    await bar.waitFor({ state: 'detached' })
    await team.waitFor()
    expect(await bracket.getByRole('button', { name: /forced to win/ }).count()).toBe(0)
    expect(page.url()).not.toContain('?')
  })

  it('switches event from the header', async (test) => {
    const page = await open(test, '#/')
    const header = page.locator('header')
    const switcher = header.getByRole('button', { name: 'PGL Major Singapore 2026' })
    await switcher.click()
    const event = header.getByRole('link', { name: /PGL Bucharest 2027/ })
    await event.waitFor()
    await page.keyboard.press('Escape')
    await event.waitFor({ state: 'detached' })

    await switcher.click()
    await event.click()
    await page.getByRole('heading', { level: 1, name: /Bucharest 2027/i }).waitFor()
    expect(page.url()).toContain('#/e/pgl-bucharest-2027/')
    expect(await event.count()).toBe(0)
  })

  it('uses the phone menu', async (test) => {
    const page = await open(test, '#/', { viewport: PHONE, hasTouch: true })
    const menu = page.getByRole('dialog', { name: 'Menu' })
    const button = page.getByRole('button', { name: 'Menu', exact: true })
    await button.tap()
    await menu.waitFor()
    await page.keyboard.press('Escape')
    await menu.waitFor({ state: 'detached' })

    await button.tap()
    await menu.getByRole('link', { name: 'Teams' }).tap()
    await page.getByRole('heading', { level: 1, name: 'Teams' }).waitFor()
    expect(await menu.count()).toBe(0)

    await button.tap()
    await menu
      .getByRole('region', { name: 'Switch event' })
      .getByRole('link', { name: /PGL Major Singapore 2026/ })
      .tap()
    await page.getByRole('navigation', { name: 'Event' }).waitFor()
    expect(page.url()).toContain(EVENT)
  })

  it('opens and closes a team panel', async (test) => {
    const page = await open(test, '#/teams')
    const card = page.getByRole('main').getByRole('link', { name: /FURIA/ }).first()
    const panel = page.getByRole('dialog', { name: 'FURIA' })
    for (const close of [
      () => page.keyboard.press('Escape'),
      () => panel.getByRole('button', { name: 'Close' }).click(),
    ]) {
      await card.click()
      await panel.waitFor()
      expect(page.url()).toContain('#/teams/furia')
      await close()
      await panel.waitFor({ state: 'detached' })
      expect(page.url()).toMatch(/#\/teams$/)
      // The page behind can be scrolled again.
      expect(await page.evaluate(() => document.body.style.overflow)).toBe('')
    }
  })

  it('switches the theme, and the choice stays', async (test) => {
    const page = await open(test, '#/')
    const ground = () => page.evaluate(() => getComputedStyle(document.documentElement).background)
    const dark = await ground()
    await page.getByRole('button', { name: 'Switch to light theme' }).click()
    await page.getByRole('button', { name: 'Switch to dark theme' }).waitFor()
    const light = await ground()
    expect(light).not.toBe(dark)
    await page.reload()
    await page.getByRole('button', { name: 'Switch to dark theme' }).waitFor()
    expect(await ground()).toBe(light)
  })

  it('reads a forfeit as W-FF on every page that shows it', async (test) => {
    const event = '#/e/fixture-forfeits-2026/'
    const page = await open(test, event)
    await page.getByText('Beat NAVI W–FF in the final').waitFor()
    // Both brackets: "W" on the winner's row, "FF" on the other's.
    for (const [route, winner, loser] of [
      [`${event}playoffs`, 'FURIA', 'NAVI'],
      [`${event}stage/stage-1`, 'THE ONE', 'Falcons'],
    ] as const) {
      await page.goto(`${base}${route}`)
      const lost = page.getByText('FF', { exact: true })
      await lost.waitFor()
      expect(await lost.locator('..').textContent()).toContain(loser)
      const won = page.getByRole('main').getByText('W', { exact: true })
      expect(await won.locator('..').textContent()).toContain(winner)
    }
    await page.goto(`${base}${event}market/playoffs`)
    await page.getByText('W-FF', { exact: true }).waitFor()
    await page.getByText('skip · forfeit').waitFor()
  })

  it('shows on a finished stage what was said before it, and opens a team from it', async (test) => {
    const page = await open(test, `${EVENT}stage/stage-3`)
    await page.getByRole('heading', { name: "AI's chances before Stage 3" }).waitFor()
    const table = page.getByRole('table')
    // From snapshots/stage-3-r1.json (p30, p03, pAdvance) and the results.
    const row = table.getByRole('row', { name: /MOUZ/ })
    expect(await row.getByRole('cell').allTextContents()).toEqual([
      'MOUZ',
      expect.stringMatching(/^\d-\d (advanced|eliminated)$/),
      '45%',
      '1%',
      '93%',
    ])
    await row.getByRole('button', { name: 'MOUZ' }).click()
    await page.getByRole('complementary', { name: 'MOUZ details' }).waitFor()
  })

  it('says so when nothing was saved before a finished stage', async (test) => {
    const event = '#/e/fixture-forfeits-2026/'
    const page = await open(test, '#/')
    // The round 1 snapshot taken away: read as round 2's.
    await page.route(/fixture-forfeits-2026\/snapshots\/stage-1-r1\.json/, async (route) => {
      const response = await route.fetch()
      const body = (await response.text()).replace('beforeRound = 1', 'beforeRound = 2')
      await route.fulfill({ response, body })
    })
    await page.goto(`${base}${event}stage/stage-1`)
    await page.getByText('No chances were saved before the first match.').waitFor()
    expect(await page.getByRole('table').count()).toBe(0)
  })

  it('keeps the live table on a stage still to finish', async (test) => {
    const page = await open(test, '#/e/fixture-backtest-2026/stage/stage-1')
    await page.getByRole('heading', { name: 'Odds now' }).waitFor()
    await page.getByRole('columnheader', { name: 'Record' }).waitFor()
  })

  // One full load each. `open` fails the test on a React warning or any other console error.
  it.for([
    '#/events',
    '#/track-record',
    '#/methodology',
    EVENT,
    `${EVENT}stage/stage-3`,
    `${EVENT}market`,
    `${EVENT}accuracy`,
    `${EVENT}pickem`,
    '#/e/pgl-bucharest-2027/',
    '#/e/fixture-backtest-2026/',
    '#/e/fixture-forfeits-2026/playoffs',
    '#/lab',
  ])('opens %s', async (route, test) => {
    const page = await open(test, route)
    // Settled: no simulation running, and its last numbers drawn. (Not "networkidle": Playwright never
    // sees a web worker's script finish, so a page with a simulation never gets there.)
    await page.waitForFunction(() => !document.querySelector('[data-rough]'))
    await page.waitForTimeout(500)
    expect(await page.getByText('Could not load').count()).toBe(0)
    expect(await page.getByText('Page not found').count()).toBe(0)
  })
})
