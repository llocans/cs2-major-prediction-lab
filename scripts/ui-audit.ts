/**
 * Measured UI checks on the built site, in a real browser (Playwright, Chromium).
 *
 * Opens every page (the home page's links, each event's tabs and each opened Accuracy row,
 * `lib/site-routes.ts`) at desktop (1440x900), laptop (1024x768) and mobile (375x812) widths, in the
 * light and dark themes, waits for the simulation to finish and measures:
 *
 * A second, shorter pass builds the preview states (`site/.env.states`: an event shown live, an
 * announced event, a backtest) and measures the pages that differ there; today's data cannot show
 * them.
 *
 * Failures (exit code 1):
 *  - console errors and uncaught page errors
 *  - horizontal page scroll
 *  - cut-off text (an ellipsis is showing)
 *  - content hidden in a sideways scroll box (only boxes marked `data-scrolls`, the brackets, may scroll)
 *  - content that sticks out of the page column without a scroll box of its own
 *  - a table wider than the box it sits in (it runs under its neighbour)
 *  - text drawn over other text
 *  - text contrast under WCAG AA (4.5:1, or 3:1 for large text)
 *  - empty gaps: two neighbours in a row at least 96 px and 25% of their box apart (charts, marked
 *    `data-chart`, are left out; a deliberate gap is marked `data-spread="<reason>"`)
 *  - lines of text over 85 characters
 * Warnings (listed in the report, not failing):
 *  - mobile tap targets under 24 px that sit closer than 24 px to another target (WCAG 2.5.8)
 *  - each `data-spread` gap, with its reason, so every exception stays in view
 *
 * Writes `.ui-audit/report.md` and a full-page screenshot per page, width and theme (plus a
 * `-gaps.png` copy with each empty gap and long line boxed in red, when there are any), so a reviewer
 * (the `ui-review` skill) can look at exactly what was measured. On a pass it stamps the site's
 * fingerprint in `.claude/state/` for the Stop hook.
 *
 * Usage: node scripts/ui-audit.ts [--no-build]  (the states build is always made)
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { chromium, type Page } from 'playwright'
import { loadEnv, preview } from 'vite'
import { AUDIT_STAMP, siteFingerprint } from './lib/site-fingerprint.ts'
import { siteRoutes } from './lib/site-routes.ts'
import { type Issue, measure } from './lib/ui-measure.ts'

const root = join(import.meta.dirname, '..')
const outDir = join(root, '.ui-audit')

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  // The narrowest two-column layout (Tailwind lg): side-by-side content is tightest here.
  { name: 'laptop', width: 1024, height: 768 },
  { name: 'mobile', width: 375, height: 812 },
] as const
const THEMES = ['light', 'dark'] as const

// Relative to Vite's root, `site/`.
const STATES_DIST = '../.ui-audit/states-dist'

function build(...args: string[]) {
  const run = spawnSync('npx', ['vite', 'build', '--logLevel', 'warn', ...args], {
    cwd: root,
    stdio: 'inherit',
  })
  if (run.status !== 0) process.exit(run.status ?? 1)
}

if (!process.argv.includes('--no-build')) build()

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })
build('--mode', 'states', '--outDir', STATES_DIST)

// vite.config.ts sets `root: 'site'` relative to the working directory.
process.chdir(root)
const server = await serve({})
const states = await serve({ mode: 'states', build: { outDir: STATES_DIST } })

const browser = await chromium.launch()
const page = await browser.newPage()
let pageErrors: string[] = []
page.on('console', (msg) => {
  if (msg.type() === 'error') pageErrors.push(msg.text())
})
page.on('pageerror', (error) => pageErrors.push(error.message))

const pages = [
  ...(await siteRoutes(page, server.base)).map((route) => ({ route, base: server.base, tag: '' })),
  ...(await statesRoutes(states.base)).map((route) => ({
    route,
    base: states.base,
    tag: 'states',
  })),
]

const sections: string[] = []
let failureCount = 0
let warningCount = 0

for (const { route, base, tag } of pages) {
  for (const viewport of VIEWPORTS) {
    for (const theme of THEMES) {
      pageErrors = []
      await page.setViewportSize({ width: viewport.width, height: viewport.height })
      await page.emulateMedia({ colorScheme: theme })
      await page.goto(`${base}${route}`)
      const settled = await waitForSimulation(page)
      // Folded extras (an Accuracy stage's "More detail") are measured unfolded.
      for (const toggle of await page.$$('[data-more][aria-expanded="false"]')) await toggle.click()
      const measured = await page.evaluate(measure, viewport.name === 'mobile')
      if (!settled) measured.failures.push({ kind: 'simulation', detail: 'did not finish in 90 s' })
      for (const error of pageErrors) measured.failures.push({ kind: 'console', detail: error })

      const label = `${tag && `${tag} `}${route} · ${viewport.name} · ${theme}`
      const slug = route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'overview'
      const name = `${tag && `${tag}-`}${slug}-${viewport.name}-${theme}`
      const shot = `${name}.png`
      await page.screenshot({ path: join(outDir, shot), fullPage: true })
      // Each block of the page on its own, sharp enough for a reviewer to read small text.
      let block = 0
      for (const element of await page.$$('main > * > *, main aside')) {
        const box = await element.boundingBox()
        if (!box || box.width < 40 || box.height < 40) continue
        block++
        await element.screenshot({ path: join(outDir, `${name}-block${block}.png`) })
      }

      // Empty gaps and long lines drawn on the page, so the reviewer sees what was measured.
      const marked = measured.failures.filter((i) => i.rect)
      if (marked.length > 0) {
        await page.evaluate(drawMarks, marked)
        await page.screenshot({ path: join(outDir, `${name}-gaps.png`), fullPage: true })
        await page.evaluate(() => {
          for (const mark of document.querySelectorAll('[data-audit-mark]')) mark.remove()
        })
      }

      failureCount += measured.failures.length
      warningCount += measured.warnings.length
      const lines = [
        ...measured.failures.map((i) => `- FAIL ${i.kind}: ${i.detail}`),
        ...measured.warnings.map((i) => `- warn ${i.kind}: ${i.detail}`),
      ]
      const gapsShot = marked.length > 0 ? ` · marked: \`${name}-gaps.png\`` : ''
      sections.push(
        `## ${label}\n\nScreenshot: \`${shot}\`${gapsShot}\n\n${lines.join('\n') || '- clean'}\n`,
      )
      console.log(
        `${measured.failures.length ? 'FAIL' : 'ok  '} ${label}` +
          (measured.failures.length ? ` (${measured.failures.length})` : '') +
          (measured.warnings.length ? ` · ${measured.warnings.length} warnings` : ''),
      )
    }
  }
}

await browser.close()
await server.close()
await states.close()

const report = `# UI audit\n\n${failureCount} failures, ${warningCount} warnings across ${pages.length} pages x ${VIEWPORTS.length} widths x ${THEMES.length} themes.\n\n${sections.join('\n')}`
writeFileSync(join(outDir, 'report.md'), report)
console.log(`\n${failureCount} failures, ${warningCount} warnings. Report: .ui-audit/report.md`)

if (failureCount > 0) process.exit(1)
const stamp = join(root, AUDIT_STAMP)
mkdirSync(dirname(stamp), { recursive: true })
writeFileSync(stamp, JSON.stringify({ fingerprint: siteFingerprint(root), at: new Date() }))

async function serve(config: Parameters<typeof preview>[0]) {
  const running = await preview({
    ...config,
    preview: { port: 0, open: false },
    logLevel: 'warn',
  })
  const base = running.resolvedUrls?.local[0]
  if (!base) throw new Error('Preview server did not start')
  const close = () => new Promise<void>((resolve) => running.httpServer.close(() => resolve()))
  return { base, close }
}

/**
 * The states pages worth measuring, only those today's data does not already show: home, All
 * events, Teams and Track record (with its opened rows) with an event live; the live event's overview, playoffs and Accuracy tab (its
 * stage tabs hold the same finished stages as the real build); and each fixture event's overview,
 * first stage, playoffs and Accuracy tab.
 */
async function statesRoutes(statesBase: string): Promise<string[]> {
  const env = loadEnv('states', join(root, 'site'), 'VITE_PREVIEW_')
  const live = env.VITE_PREVIEW_AS_OF?.split('/')[0]
  const wanted = new RegExp(
    `^#/(|events|teams|track-record([?]event=.+)?|e/${live}/(|playoffs|accuracy)|e/fixture-[^/]+/(|stage/stage-1|playoffs|accuracy))$`,
  )
  const found = (await siteRoutes(page, statesBase)).filter((route) => wanted.test(route))
  // The filter must never quietly match nothing, e.g. after a renamed fixture or stage.
  for (const needed of [`#/e/${live}/`, '#/e/fixture-']) {
    if (!found.some((route) => route.startsWith(needed)))
      throw new Error(`No preview-state page starts with ${needed}: check site/.env.states`)
  }
  return found
}

/** Runs in the page: a red box with its width over each marked issue (empty gaps, long lines). */
function drawMarks(issues: Issue[]) {
  for (const { rect, kind } of issues) {
    if (!rect) continue
    const mark = document.createElement('div')
    mark.setAttribute('data-audit-mark', '')
    mark.style.cssText = `position:absolute;left:${rect.x}px;top:${rect.y}px;width:${rect.width}px;height:${rect.height}px;z-index:2147483647;pointer-events:none;background:rgba(255,0,80,.35);outline:2px solid #ff0050;color:#fff;font:700 12px sans-serif;display:flex;align-items:center;justify-content:center`
    mark.textContent = kind === 'spread' ? `${Math.round(rect.width)}px` : kind
    document.body.appendChild(mark)
  }
}

/** Waits until no "Simulating" text or grey "rough" numbers remain. False on timeout. */
async function waitForSimulation(p: Page): Promise<boolean> {
  try {
    await p.waitForFunction(
      () =>
        document.querySelector('main') !== null &&
        document.querySelector('[data-rough]') === null &&
        // biome-ignore lint/performance/useDomNodeTextContent: only text the viewer can see counts here
        !document.body.innerText.includes('Simulating'),
      undefined,
      { timeout: 90_000, polling: 250 },
    )
    await p.evaluate(() => document.fonts.ready)
    return true
  } catch {
    return false
  }
}
