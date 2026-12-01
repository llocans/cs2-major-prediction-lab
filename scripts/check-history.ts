/**
 * Fails when saved snapshots were edited, renamed or deleted, or logged results removed, between
 * two commits (`scripts/lib/history-guard.ts`). Used by `.github/workflows/guard.yml`.
 * Usage: node scripts/check-history.ts <base> [head]   (no head: the working tree)
 */
import { historyViolations } from './lib/history-guard.ts'

const [base, head] = process.argv.slice(2)
if (!base) {
  console.error('Usage: node scripts/check-history.ts <base> [head]')
  process.exit(1)
}
const violations = historyViolations(base, head)
if (violations.length > 0) {
  console.error(`History guard failed (${violations.length}):\n${violations.join('\n')}`)
  process.exit(1)
}
console.log(
  `OK: no snapshot edited or removed, no result removed (${base}..${head ?? 'working tree'})`,
)
