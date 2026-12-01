import { describe, expect, it } from 'vitest'
import { statusNeedsCommit, statusSignature } from './status.ts'

const status = (opts: {
  generated?: string
  se?: string
  mouz?: string
  adv?: string
  model?: string
}) =>
  [
    '# Event: status',
    '',
    `Generated ${opts.generated ?? '2026-12-01T15:02:26.451Z'} by scripts. Do not edit by hand.`,
    '',
    '- Stage: Stage 3, round 1 next',
    '- Results logged in this stage: 0',
    `- Model ${opts.model ?? '0.4.0'}, 12000 runs, max SE ${opts.se ?? '0.46'} pp`,
    '',
    '## Next matches',
    `- MOUZ ${opts.mouz ?? '75%'} vs FUT (bo3, high)`,
    '',
    '## Advance odds',
    `- MOUZ (0-0): ${opts.adv ?? '93%'}`,
    '',
    '## Title odds (whole event, top 8)',
    '- MOUZ: 28.2% (playoffs 93%)',
    '',
  ].join('\n')

describe('statusNeedsCommit', () => {
  it('ignores the generated time, the standard error and simulated odds', () => {
    const a = status({})
    const b = status({ generated: '2026-12-01T16:00:00.000Z', se: '0.44', adv: '92%' })
    expect(statusNeedsCommit(a, b)).toBe(false)
  })

  it('commits when a next-match chance changes', () => {
    expect(statusNeedsCommit(status({}), status({ mouz: '73%' }))).toBe(true)
  })

  it('commits when the model version changes', () => {
    expect(statusNeedsCommit(status({}), status({ model: '0.5.0' }))).toBe(true)
  })

  it('commits a status file that is not committed yet', () => {
    expect(statusNeedsCommit(undefined, status({}))).toBe(true)
  })

  it('keeps the model version but drops the run details', () => {
    expect(statusSignature(status({}))).toContain('- Model 0.4.0\n')
    expect(statusSignature(status({}))).not.toContain('Advance odds')
  })
})
