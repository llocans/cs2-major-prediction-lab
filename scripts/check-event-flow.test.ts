import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// Runs the event check's own check (in a temp copy of the repo) as part of `npm run check`.
it('the event check handles lineup news, failed sources and wrong pages, on made-up data', () => {
  const run = spawnSync(process.execPath, [join(import.meta.dirname, 'check-event-flow.ts')], {
    encoding: 'utf8',
    timeout: 60_000,
  })
  expect(run.stdout + run.stderr).toContain('All checks passed.')
  expect(run.status).toBe(0)
}, 70_000)
