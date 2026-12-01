import { globSync, readFileSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  lastDate,
  listedAgents,
  listedDependencies,
  listedSkills,
  pastRoutines,
} from './doc-checks.ts'
import { repoPath, repoRoot } from './files.ts'

const read = (path: string) => readFileSync(repoPath(path), 'utf8')

describe('doc parsers', () => {
  it('reads package names from the dependency table', () => {
    const md = [
      '## Dependencies',
      '',
      'Text.',
      '',
      '| Package | Why |',
      '| --- | --- |',
      '| react, react-dom | UI |',
      '| zod | Validation |',
      '',
      'Not used: tsx.',
      '| other | table |',
    ].join('\n')
    expect([...listedDependencies(md)]).toEqual(['react', 'react-dom', 'zod'])
  })

  it('reads skill and agent names from CLAUDE.md', () => {
    const md = [
      '## Skills (`.claude/skills/`)',
      '| Skill | When |',
      '| --- | --- |',
      '| `simulate` | Odds |',
      '',
      '## Subagents (`.claude/agents/`)',
      '',
      '`reviewer` (Sonnet, high) · `checker` (Haiku, low)',
      '',
      '## Models',
      '`not-an-agent`',
    ].join('\n')
    expect([...listedSkills(md)]).toEqual(['simulate'])
    expect([...listedAgents(md)]).toEqual(['reviewer', 'checker'])
  })

  it("finds a text's last date, a December date read in January in the year before", () => {
    expect(lastDate('daily 21:00, Nov 22 - Dec 12', '2026-12-01')).toBe('2026-12-12')
    expect(lastDate('18:00 on Nov 27, Dec 1, Dec 6, Dec 14 (playoffs)', '2027-01-10')).toBe(
      '2026-12-14',
    )
    expect(lastDate('Sundays 18:30', '2026-12-01')).toBeUndefined()
  })

  it('lists routines whose dates are all past, never recurring ones', () => {
    const md = [
      '## 2. Claude judgment tasks: Claude cloud scheduled tasks',
      '',
      '| Task | Skill | When (UTC) | Model |',
      '| --- | --- | --- | --- |',
      '| research | `research-team` | daily 21:00, Nov 22 - Dec 12 | Sonnet |',
      '| reviews | `review-stage` | 18:00 on Nov 27, Dec 14 | Sonnet |',
      '| cleanup | `cleanup` | Sundays 18:30 | Sonnet |',
    ].join('\n')
    expect(pastRoutines(md, '2026-12-01')).toEqual([])
    expect(pastRoutines(md, '2026-12-13')).toHaveLength(1)
    expect(pastRoutines(md, '2026-12-15')).toHaveLength(2)
  })
})

describe('repository docs', () => {
  it('list every dependency in docs/core/engineering.md', () => {
    const pkg = JSON.parse(read('package.json')) as {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }
    const listed = listedDependencies(read('docs/core/engineering.md'))
    const names = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)]
    expect(names.filter((name) => !listed.has(name))).toEqual([])
    expect([...listed].filter((name) => !names.includes(name))).toEqual([])
  })

  it('list exactly the skills and agents that exist', () => {
    const claude = read('CLAUDE.md')
    const skills = globSync('.claude/skills/*/SKILL.md', { cwd: repoRoot }).map((file) =>
      basename(dirname(file)),
    )
    const agents = globSync('.claude/agents/*.md', { cwd: repoRoot }).map((file) =>
      basename(file, '.md'),
    )
    expect([...listedSkills(claude)].sort()).toEqual(skills.sort())
    expect([...listedAgents(claude)].sort()).toEqual(agents.sort())
  })

  it('describe every script in docs/scripts.md', () => {
    const doc = read('docs/scripts.md')
    const scripts = globSync('scripts/{*,research/*}.ts', { cwd: repoRoot })
      .filter((file) => !file.endsWith('.test.ts'))
      .map((file) => file.replace(/^scripts\//, ''))
    expect(scripts.filter((name) => !doc.includes(`\`${name}`))).toEqual([])
  })
})
