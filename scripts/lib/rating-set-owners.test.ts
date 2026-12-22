import { describe, expect, it } from 'vitest'
import { ownerProblem } from './rating-set-owners.ts'

describe('ownerProblem', () => {
  const owners = { '0.4': 'finished-event' }

  it('lets only the owner write a rating set', () => {
    expect(ownerProblem(owners, '0.4', 'finished-event')).toBeUndefined()
    expect(ownerProblem(owners, '0.4', 'next-event')).toContain('belongs to finished-event')
  })

  it('refuses a set nobody owns yet', () => {
    expect(ownerProblem(owners, '0.5', 'next-event')).toContain('no owner')
  })
})
