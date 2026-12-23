/**
 * Screenshots of the built site for the README, in a real browser (Playwright, Chromium).
 *
 * Builds the site, opens a few pages at 1440x900 in the dark theme, waits for the simulation to
 * finish and saves the top of each page (one screen high) to `docs/images/`. Re-run after a visible
 * change to the site so the README shows what the site looks like now.
 *
 * Usage: node scripts/readme-screenshots.ts [--no-build]
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { siteRoutes } from './lib/site-routes.ts'

const root = join(import.meta.dirname, '..')
const outDir = join(root, 'docs', 'images')

/** Route → file name. Event routes are found on the site, so a new event needs no change here. */
const SHOTS: Array<{ route: string | ((nav: string[]) => string | undefined); file: string }> = [
  { route: '#/', file: 'home.png' },
  // The first Swiss stage: finished first, so its bracket is full of results.
  { route: (nav) => nav.find((r) => /^#\/e\/[^/]+\/stage\//.test(r)), file: 'stage.png' },
  { route: (nav) => nav.find((r) => /^#\/e\/[^/]+\/market$/.test(r)), file: 'market-odds.png' },
  { route: '#/track-record', file: 'track-record.png' },
]

if (!process.argv.includes('--no-build')) {
  const build = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn'], {
    cwd: root,
    stdio: 'inherit',
  })
  if (build.status !== 0) process.exit(build.status ?? 1)
}

mkdirSync(outDir, { recursive: true })
// vite.config.ts sets `root: 'site'` relative to the working directory.
process.chdir(root)
const server = await preview({ preview: { port: 0, open: false }, logLevel: 'warn' })
const base = server.resolvedUrls?.local[0]
if (!base) throw new Error('Preview server did not start')

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })
const nav = await siteRoutes(page, base)

for (const shot of SHOTS) {
  const route = typeof shot.route === 'string' ? shot.route : shot.route(nav)
  if (!route) continue
  await page.goto(`${base}${route}`)
  await page.waitForFunction(
    () =>
      document.querySelector('main') !== null &&
      document.querySelector('[data-rough]') === null &&
      // biome-ignore lint/performance/useDomNodeTextContent: only text the viewer can see counts here
      !document.body.innerText.includes('Simulating'),
    undefined,
    { timeout: 90_000, polling: 250 },
  )
  await page.evaluate(() => document.fonts.ready)
  // The "Problem" box says this computer has no recent sync stamp: true for a fresh checkout, not
  // something a README reader needs to see.
  // Also no empty scrollbar gutter: headless Chromium draws no scrollbar into it.
  await page.addStyleTag({
    content:
      '[role="alert"] { display: none !important; } html { scrollbar-gutter: auto !important; }',
  })
  await page.screenshot({ path: join(outDir, shot.file) })
  console.log(`${route} → docs/images/${shot.file}`)
}

await browser.close()
await new Promise<void>((resolve) => server.httpServer.close(() => resolve()))
