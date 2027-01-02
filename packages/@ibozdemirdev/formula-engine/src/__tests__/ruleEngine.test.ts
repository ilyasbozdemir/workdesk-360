import { describe, expect, it } from 'vitest'
import { evaluateRules } from '../index.js'

describe('@ibozdemirdev/formula-engine', () => {
  it('evaluates prioritized rules and propagates assigned values', () => {
    const report = evaluateRules(
      [
        {
          id: 'r1',
          name: 'Assign tier',
          priority: 10,
          outcome: 'ASSIGN',
          targetField: 'tier',
          condition: (ctx) => Number(ctx.amount) > 1000,
          computeValue: () => 'HIGH'
        },
        {
          id: 'r2',
          name: 'Require approval for high tier',
          priority: 5,
          outcome: 'REQUIRE_APPROVAL',
          message: 'High tier requires approval',
          condition: (ctx) => ctx.tier === 'HIGH'
        }
      ],
      { amount: 2500 } as Record<string, string | number | boolean | null | undefined>
    )

    expect(report.triggeredCount).toBe(2)
    expect(report.approvalRequired).toBe(true)
    expect(report.assignedValues.tier).toBe('HIGH')
    expect(report.approvals).toEqual(['High tier requires approval'])
  })
})
