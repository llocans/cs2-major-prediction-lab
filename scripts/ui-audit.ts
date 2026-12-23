/**
 * Measured UI checks on the built site, in a real browser (Playwright, Chromium).
 *
 * Opens every page (the home page's links, each event's tabs and each opened Accuracy row,
 * `lib/site-routes.ts`) at desktop (1440x900), laptop (1024x768) and mobile (375x812) widths, in the
 * light and dark themes, waits for the simulation to finish and measures it. WORKERS pages are
 * measured at a time, each worker in a browser context of its own; the report keeps the page order.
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
 *  - text contrast under WCAG AA (4.5:1, or 3:1 for large text), see-through layers counted as drawn
 *  - background levels: page, panel or box in the wrong place, or too close to the one under it
 *    (`docs/core/design.md`, "Background levels")
 *  - empty gaps: two neighbours in a row at least 96 px and 25% of their box apart (charts, marked
 *    `data-chart`, are left out; a deliberate gap is marked `data-spread="<reason>"`)
 *  - empty height: a box at least 96 px and 25% taller than what it holds, or two parts of one box
 *    that far above each other (the same two ways out)
 *  - lines of text over 85 characters
 * Warnings (listed in the report, not failing):
 *  - mobile tap targets under 24 px that sit closer than 24 px to another target (WCAG 2.5.8)
 *  - a block that ends at least 160 px and a third of the row above the one beside it, and an empty
 *    gap in a box under 400 px wide that is not a column of numbers (amber on `-gaps.png`)
 *  - each `data-spread` gap, with its reason, so every exception stays in view
 *
 * Writes `.ui-audit/report.md` and a full-page screenshot per page, width and theme (plus a
 * `-gaps.png` copy with each empty gap and long line boxed in red, when there are any), so a reviewer
 * (the `ui-review` skill) can look at exactly what was measured. On a pass it stamps the site's
 * fingerprint in `.claude/state/` for the Stop hook.
 *
 * Usage: node scripts/ui-audit.ts [--no-build]  (the states build is always made)
 */
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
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

interface AuditPage {
  route: string
  base: string
  tag: string
}

interface PageResult {
  /** One report section per width and theme. */
  sections: string[]
  failures: number
  warnings: number
}

/** Pages measured at once. Each runs its own simulation, so never more than the machine has cores. */
const WORKERS = Math.min(6, availableParallelism())

// Relative to Vite's root, `site/`.
const STATES_DIST = '../.ui-audit/states-dist'

async function build(...args: string[]) {
  const run = spawn('npx', ['vite', 'build', '--logLevel', 'warn', ...args], {
    cwd: root,
    stdio: 'inherit',
  })
  const status = await new Promise<number | null>((resolve, reject) => {
    run.on('error', reject)
    run.on('exit', resolve)
  })
  if (status !== 0) process.exit(status ?? 1)
}

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })
await Promise.all([
  process.argv.includes('--no-build') ? undefined : build(),
  build('--mode', 'states', '--outDir', STATES_DIST),
])

// vite.config.ts sets `root: 'site'` relative to the working directory.
process.chdir(root)
const server = await serve({})
const states = await serve({ mode: 'states', build: { outDir: STATES_DIST } })

const browser = await chromium.launch()
const [siteFound, statesFound] = await Promise.all([
  inNewPage((page) => siteRoutes(page, server.base)),
  inNewPage((page) => statesRoutes(page, states.base)),
])
const pages: AuditPage[] = [
  ...siteFound.map((route) => ({ route, base: server.base, tag: '' })),
  ...statesFound.map((route) => ({ route, base: states.base, tag: 'states' })),
]

// Each worker takes the next page until none are left; results keep the page's place in the list.
const results: PageResult[] = []
let next = 0
await Promise.all(
  Array.from({ length: Math.min(WORKERS, pages.length) }, () =>
    inNewPage(async (page) => {
      const pageErrors: string[] = []
      page.on('console', (msg) => {
        if (msg.type() === 'error') pageErrors.push(msg.text())
      })
      page.on('pageerror', (error) => pageErrors.push(error.message))
      for (let i = next++; i < pages.length; i = next++) {
        results[i] = await auditPage(page, pageErrors, pages[i] as AuditPage)
      }
    }),
  ),
)
const sections = results.flatMap((result) => result.sections)
const failureCount = results.reduce((sum, result) => sum + result.failures, 0)
const warningCount = results.reduce((sum, result) => sum + result.warnings, 0)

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

/** Runs `use` in a page with a browser context of its own (no shared storage). */
async function inNewPage<T>(use: (page: Page) => Promise<T>): Promise<T> {
  const context = await browser.newContext()
  try {
    return await use(await context.newPage())
  } finally {
    await context.close()
  }
}

/** Measures one page at every width and theme, in the page's own tab. */
async function auditPage(
  page: Page,
  pageErrors: string[],
  { route, base, tag }: AuditPage,
): Promise<PageResult> {
  const result: PageResult = { sections: [], failures: 0, warnings: 0 }
  for (const viewport of VIEWPORTS) {
    for (const theme of THEMES) {
      pageErrors.length = 0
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

      // Empty gaps and long lines drawn (failures red, warnings amber) on the page, so the reviewer sees what was measured.
      const marked = [...measured.failures, ...measured.warnings].filter((i) => i.rect)
      if (marked.length > 0) {
        await page.evaluate(drawMarks, marked)
        await page.screenshot({ path: join(outDir, `${name}-gaps.png`), fullPage: true })
        await page.evaluate(() => {
          for (const mark of document.querySelectorAll('[data-audit-mark]')) mark.remove()
        })
      }

      result.failures += measured.failures.length
      result.warnings += measured.warnings.length
      const lines = [
        ...measured.failures.map((i) => `- FAIL ${i.kind}: ${i.detail}`),
        ...measured.warnings.map((i) => `- warn ${i.kind}: ${i.detail}`),
      ]
      const gapsShot = marked.length > 0 ? ` · marked: \`${name}-gaps.png\`` : ''
      result.sections.push(
        `## ${label}\n\nScreenshot: \`${shot}\`${gapsShot}\n\n${lines.join('\n') || '- clean'}\n`,
      )
      console.log(
        `${measured.failures.length ? 'FAIL' : 'ok  '} ${label}` +
          (measured.failures.length ? ` (${measured.failures.length})` : '') +
          (measured.warnings.length ? ` · ${measured.warnings.length} warnings` : ''),
      )
    }
  }
  return result
}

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
 * first stage, playoffs, Market odds and Accuracy tab.
 */
async function statesRoutes(page: Page, statesBase: string): Promise<string[]> {
  const env = loadEnv('states', join(root, 'site'), 'VITE_PREVIEW_')
  const live = env.VITE_PREVIEW_AS_OF?.split('/')[0]
  const wanted = new RegExp(
    `^#/(|events|teams|track-record([?]event=.+)?|e/${live}/(|playoffs|accuracy)|e/fixture-[^/]+/(|stage/stage-1|playoffs|accuracy|market))$`,
  )
  const found = (await siteRoutes(page, statesBase)).filter((route) => wanted.test(route))
  // The filter must never quietly match nothing, e.g. after a renamed fixture or stage.
  for (const needed of [`#/e/${live}/`, '#/e/fixture-']) {
    if (!found.some((route) => route.startsWith(needed)))
      throw new Error(`No preview-state page starts with ${needed}: check site/.env.states`)
  }
  return found
}

/** Runs in the page: a box with its size over each marked issue; a warning's (`uneven`) is amber. */
function drawMarks(issues: Issue[]) {
  for (const { rect, kind } of issues) {
    if (!rect) continue
    const mark = document.createElement('div')
    mark.setAttribute('data-audit-mark', '')
    const [fill, line] =
      kind === 'uneven' || kind === 'spread-narrow'
        ? ['rgba(255,170,0,.3)', '#ffaa00']
        : ['rgba(255,0,80,.35)', '#ff0050']
    mark.style.cssText = `position:absolute;left:${rect.x}px;top:${rect.y}px;width:${rect.width}px;height:${rect.height}px;z-index:2147483647;pointer-events:none;background:${fill};outline:2px solid ${line};color:#fff;font:700 12px sans-serif;display:flex;align-items:center;justify-content:center`
    mark.textContent = kind.startsWith('spread')
      ? `${Math.round(rect.width)}px`
      : kind === 'hollow' || kind === 'uneven'
        ? `${Math.round(rect.height)}px`
        : kind
    document.body.appendChild(mark)
  }
}

/** Waits until no "Simulating" text or grey "rough" numbers remain. False on timeout. */
async function waitForSimulation(p: Page): Promise<boolean> {
  try {
    await p.waitForFunction(
      () =>
        // Not only the frame: an event's page is empty until its files have loaded.
        document.querySelector('main > *') !== null &&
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
