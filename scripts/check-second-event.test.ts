import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// Runs the second-event check (in its own temp copy of the repo) as part of `npm run check`.
it('a second event leaves the finished one alone, on made-up data', () => {
  const run = spawnSync(process.execPath, [join(import.meta.dirname, 'check-second-event.ts')], {
    encoding: 'utf8',
    timeout: 120_000,
  })
  expect(run.stdout).toContain('All second event checks passed.')
  expect(run.status).toBe(0)
}, 130_000)
