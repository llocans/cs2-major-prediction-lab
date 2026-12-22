/**
 * Which checkout a hook should look at. In a session started in a worktree, CLAUDE_PROJECT_DIR is the
 * main folder (seen 2026-12-22), and any session can edit files in another worktree
 * (`../cs2-preview`). So the hooks ask git: the edited file's own checkout, or the one the session
 * works in. Only checkouts of this repository count. Dependency-free: git and the file system.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, realpathSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

export interface HookInput {
  session_id?: string
  stop_hook_active?: boolean
  cwd?: string
  tool_input?: { file_path?: string }
}

interface Checkout {
  root: string
  /** The .git folder all worktrees of one repository share. */
  commonDir: string
}

function checkoutOf(dir: string): Checkout | undefined {
  try {
    const [root = '', commonDir = ''] = execFileSync(
      'git',
      ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-common-dir'],
      { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    ).split('\n')
    return root && commonDir
      ? { root: realpathSync.native(root), commonDir: realpathSync.native(commonDir) }
      : undefined
  } catch {
    return undefined
  }
}

/** The checkout `dir` is in, when it belongs to the same repository as the project folder. */
function sameRepoRoot(dir: string, projectDir: string): string | undefined {
  const found = checkoutOf(dir)
  return found && found.commonDir === checkoutOf(projectDir)?.commonDir ? found.root : undefined
}

/** The folder the session works in: the checkout its shell is in, else the project folder. */
export function sessionRoot(input: HookInput): string | undefined {
  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? input.cwd
  if (!projectDir || !input.cwd) return projectDir
  return sameRepoRoot(input.cwd, projectDir) ?? projectDir
}

export interface EditedFile {
  root: string
  /** Path inside the checkout, with forward slashes. */
  relativePath: string
  filePath: string
}

/** The edited file and the checkout it belongs to; undefined for files outside this repository. */
export function editedFile(input: HookInput): EditedFile | undefined {
  const projectDir = process.env.CLAUDE_PROJECT_DIR ?? input.cwd
  const given = input.tool_input?.file_path
  if (!given || !projectDir) return undefined
  const filePath = resolve(input.cwd ?? projectDir, given)
  // A new file's folder may not exist yet: ask from the nearest one that does. Real paths, because
  // git answers with them (/tmp is a link on macOS).
  let existing = filePath
  while (!existsSync(existing)) existing = dirname(existing)
  const realPath = join(realpathSync.native(existing), relative(existing, filePath))
  const dir = existing === filePath ? dirname(realPath) : existing
  // Without git, fall back to the project folder.
  const root =
    sameRepoRoot(dir, projectDir) ??
    (checkoutOf(projectDir) ? undefined : realpathSync.native(projectDir))
  if (!root) return undefined
  const relativePath = relative(root, realPath).split('\\').join('/')
  return relativePath.startsWith('../') ? undefined : { root, relativePath, filePath }
}
