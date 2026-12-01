/**
 * Validates every data file against its schema and checks cross-file references. In a git checkout
 * it also checks uncommitted data against HEAD: no saved snapshot edited or removed, no result
 * removed (`scripts/lib/history-guard.ts`).
 * Usage: npm run validate
 */
import { existsSync } from 'node:fs'
import { repoPath } from './lib/files.ts'
import { historyViolations } from './lib/history-guard.ts'
import { validateAllData } from './lib/validate-data.ts'

const { checked, problems: schemaProblems } = validateAllData()
// A throwaway copy of the repo (the flow checks) has no .git: nothing to compare with there.
const problems = existsSync(repoPath('.git'))
  ? [...schemaProblems, ...historyViolations('HEAD')]
  : schemaProblems
if (problems.length > 0) {
  console.error(`Validation failed (${problems.length} problem(s)):\n${problems.join('\n')}`)
  process.exit(1)
}
console.log(`OK: ${checked} data files valid`)
