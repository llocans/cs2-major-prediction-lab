/**
 * Doc checks that depend on today's date, for the weekly checkup (`cleanup` skill): routines in
 * `docs/automation.md` whose dates are all past. Prints one finding per line, nothing when all is
 * well; exit 0 either way (a finding is for the checkup, not a failure). The date-free doc checks are
 * tests in `npm run check` (`scripts/lib/doc-checks.test.ts`).
 * Usage: node scripts/check-docs.ts [--today YYYY-MM-DD]
 */
import { readFileSync } from 'node:fs'
import { pastRoutines } from './lib/doc-checks.ts'
import { repoPath } from './lib/files.ts'

const at = process.argv.indexOf('--today')
const today = at === -1 ? new Date().toISOString().slice(0, 10) : (process.argv[at + 1] ?? '')
if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) {
  console.error('Usage: node scripts/check-docs.ts [--today YYYY-MM-DD]')
  process.exit(1)
}
for (const finding of pastRoutines(readFileSync(repoPath('docs/automation.md'), 'utf8'), today)) {
  console.log(finding)
}
