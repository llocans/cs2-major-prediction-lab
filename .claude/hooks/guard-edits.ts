/**
 * PreToolUse (Edit|Write). Denies:
 *  - edits to docs/core/ while on the main branch (core changes go through a core/* branch + PR)
 *  - edits to snapshot files that already exist (snapshots are never edited)
 * Both are judged in the edited file's own checkout, so other worktrees are covered too. Edits made
 * through Bash (sed, scripts) are not seen by hooks: CI's history guard catches those for snapshots.
 * Fast and dependency-free: no Zod, no network.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { editedFile, type HookInput } from './checkout.ts'

function deny(reason: string): never {
  const output = {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  }
  process.stdout.write(JSON.stringify(output))
  process.exit(0)
}

const edited = editedFile(JSON.parse(readFileSync(0, 'utf8')) as HookInput)
if (!edited) process.exit(0)
const { root, relativePath, filePath } = edited

if (/^data\/events\/[^/]+\/snapshots\//.test(relativePath) && existsSync(filePath)) {
  deny(`${relativePath} is a saved snapshot. Snapshots are never edited; save a new one instead.`)
}

if (relativePath.startsWith('docs/core/')) {
  let branch = ''
  try {
    branch = execFileSync('git', ['branch', '--show-current'], {
      cwd: root,
      encoding: 'utf8',
    })
      .toString()
      .trim()
  } catch {
    // No git or detached HEAD: treat as main to stay safe.
    branch = 'main'
  }
  if (branch === 'main' || branch === '') {
    deny('docs/core/ is protected on main. Create a core/<topic> branch and open a PR.')
  }
}

process.exit(0)
