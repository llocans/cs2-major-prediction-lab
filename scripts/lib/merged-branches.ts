/**
 * Finds local branches and worktrees whose work is already on main, for the session start warning
 * (`.claude/hooks/session-start.ts`). PRs are squash-merged and their head branch is deleted on
 * merge, so a squashed branch is never an ancestor of main: what marks it is its remote branch
 * being gone. A branch merged with a merge commit is also caught by being an ancestor of main.
 * Pure: the hook passes in git's output.
 */

/** One local branch as `git for-each-ref` describes it (see `BRANCH_FORMAT`). */
export interface LocalBranch {
  name: string
  /** The remote branch it tracks (`origin/feat/x`), or '' when it was never pushed. */
  upstream: string
  /** `[gone]` when the tracked remote branch no longer exists, else '' or `[ahead 1]` etc. */
  track: string
}

/** Format for `git for-each-ref refs/heads`, parsed by `parseBranches`. */
export const BRANCH_FORMAT = '%(refname:short)%09%(upstream:short)%09%(upstream:track)'

export function parseBranches(output: string): LocalBranch[] {
  return output
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [name = '', upstream = '', track = ''] = line.split('\t')
      return { name, upstream, track }
    })
}

/** Worktree path → its branch name, from `git worktree list --porcelain` (detached ones left out). */
export function parseWorktrees(porcelain: string): { path: string; branch: string }[] {
  const worktrees: { path: string; branch: string }[] = []
  let path: string | undefined
  for (const line of porcelain.split('\n')) {
    if (line.startsWith('worktree ')) path = line.slice('worktree '.length)
    else if (line.startsWith('branch refs/heads/') && path !== undefined) {
      worktrees.push({ path, branch: line.slice('branch refs/heads/'.length) })
    }
  }
  return worktrees
}

/**
 * Branches (other than main) whose work is on main: their remote branch is gone, or they were
 * pushed and are an ancestor of main (`ancestorsOfMain`, from `git branch --merged origin/main`).
 * A branch never pushed, or one that tracks main itself (`git switch -c x origin/main`), is left
 * out even when it points at main: it is a fresh branch, not a merged one.
 */
export function mergedBranches(branches: LocalBranch[], ancestorsOfMain: Set<string>): string[] {
  return branches
    .filter(({ name }) => name !== 'main')
    .filter(
      ({ name, upstream, track }) =>
        track === '[gone]' ||
        (upstream !== '' && upstream !== 'origin/main' && ancestorsOfMain.has(name)),
    )
    .map(({ name }) => name)
}

/** The warning for the session start, or undefined when nothing merged is left behind. */
export function mergedWarning(
  merged: string[],
  worktrees: { path: string; branch: string }[],
): string | undefined {
  if (merged.length === 0) return undefined
  const mergedSet = new Set(merged)
  const trees = worktrees.filter(({ branch }) => mergedSet.has(branch))
  const inTree = new Set(trees.map(({ branch }) => branch))
  const loose = merged.filter((name) => !inTree.has(name))
  const lines = ['Merged work still kept locally (its PR is merged or its remote branch is gone):']
  for (const { path, branch } of trees) lines.push(`- worktree ${path} on ${branch}`)
  if (loose.length > 0) lines.push(`- branches: ${loose.join(', ')}`)
  lines.push(
    'Remove them without asking the user, once checked: no uncommitted or unmerged work, no notes that exist only there, no session or process still using the worktree (`git worktree remove`, `git branch -D` for squash-merged ones). Leave what fails a check and say what it still holds.',
  )
  return lines.join('\n')
}
