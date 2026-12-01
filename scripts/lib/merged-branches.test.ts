import { describe, expect, it } from 'vitest'
import { mergedBranches, mergedWarning, parseBranches, parseWorktrees } from './merged-branches.ts'

describe('merged branches', () => {
  const branches = parseBranches(
    [
      'main\torigin/main\t',
      'feat/squashed\torigin/feat/squashed\t[gone]',
      'feat/merge-commit\torigin/feat/merge-commit\t',
      'feat/open\torigin/feat/open\t[ahead 2]',
      'claude/fresh\t\t',
      'feat/new\torigin/main\t',
    ].join('\n'),
  )

  it('parses for-each-ref lines', () => {
    expect(branches[1]).toEqual({
      name: 'feat/squashed',
      upstream: 'origin/feat/squashed',
      track: '[gone]',
    })
    expect(branches[4]).toEqual({ name: 'claude/fresh', upstream: '', track: '' })
  })

  it('finds squashed (remote gone) and merge-commit (ancestor) branches, never main or a fresh one', () => {
    const ancestors = new Set(['main', 'feat/merge-commit', 'claude/fresh', 'feat/new'])
    expect(mergedBranches(branches, ancestors)).toEqual(['feat/squashed', 'feat/merge-commit'])
  })

  it('names the worktrees on merged branches and lists the rest as branches', () => {
    const worktrees = parseWorktrees(
      [
        'worktree /repo',
        'HEAD abc',
        'branch refs/heads/main',
        '',
        'worktree /repo-old',
        'HEAD def',
        'branch refs/heads/feat/squashed',
        '',
        'worktree /repo-detached',
        'HEAD 123',
        'detached',
        '',
      ].join('\n'),
    )
    expect(worktrees).toEqual([
      { path: '/repo', branch: 'main' },
      { path: '/repo-old', branch: 'feat/squashed' },
    ])
    const warning = mergedWarning(['feat/squashed', 'feat/merge-commit'], worktrees) ?? ''
    expect(warning).toContain('- worktree /repo-old on feat/squashed')
    expect(warning).toContain('- branches: feat/merge-commit')
    expect(mergedWarning([], worktrees)).toBeUndefined()
  })
})
