import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

/** The variants page (site/src/lab/) is for us: it is in the preview-states build only. */
describe('the variants page', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lab-build-'))
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  /** All the JavaScript and styles of a fresh build. */
  function built(name: string, ...args: string[]): string {
    const outDir = join(dir, name)
    const vite = join('node_modules', 'vite', 'bin', 'vite.js')
    const run = spawnSync(
      process.execPath,
      [vite, 'build', '--logLevel', 'error', '--outDir', outDir, ...args],
      { encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production' } },
    )
    expect(run.status, run.stderr).toBe(0)
    const assets = join(outDir, 'assets')
    return readdirSync(assets)
      .filter((file) => /\.(js|css)$/.test(file))
      .map((file) => readFileSync(join(assets, file), 'utf8'))
      .join('\n')
  }

  it('is in the preview-states build and absent from the normal one', { timeout: 60_000 }, () => {
    const states = built('states', '--mode', 'states')
    expect(states).toContain('#/lab')
    expect(states).toContain('data-light')
    const site = built('site')
    expect(site).toContain('#/track-record')
    // Neither its address nor its code (`lab` in the pattern main.tsx tests the address with).
    expect(site).not.toMatch(/#\/lab|\\\/lab|both themes/)
    // Nor the light colour options (site/src/lab/light.ts and .css).
    expect(site).not.toMatch(/data-light|Light colour options/)
    // Nor the fictional events of site/fixtures/.
    expect(site).not.toContain('fixture-forfeits')
    // An event's heavy files are one download, not one per snapshot (vite.config.ts, `eventChunk`).
    const files = readdirSync(join(dir, 'site', 'assets'))
    expect(files.filter((file) => file.startsWith('event-pgl-major'))).toHaveLength(1)
    expect(files.filter((file) => /^(stage-\d|playoffs)-r\d/.test(file))).toEqual([])
  })
})
