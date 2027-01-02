export type RuleValueType = string | number | boolean | null | undefined

export type RuleOutcomeType =
  | 'WARN'
  | 'BLOCK'
  | 'REQUIRE_APPROVAL'
  | 'ASSIGN'
  | 'TRIGGER_ACTION'
  | 'UYARI'
  | 'ENGELLE'
  | 'ONAY_GEREKTIR'
  | 'DEGER_ATA'
  | 'AKSIYON_TETIKLE'

export interface RuleAction {
  type: string
  params: Record<string, unknown>
}

export interface RuleDefinition<TContext = Record<string, RuleValueType>> {
  id: string
  name: string
  description?: string
  condition: (ctx: TContext) => boolean
  outcome: RuleOutcomeType
  message?: string
  targetField?: string
  computeValue?: (ctx: TContext) => RuleValueType
  action?: RuleAction
  active?: boolean
  priority?: number
}

export interface TriggeredRule<TContext = Record<string, RuleValueType>> {
  rule: RuleDefinition<TContext>
  outcome: RuleOutcomeType
  message: string
  assignedValue?: { field: string; value: RuleValueType }
  action?: RuleAction
}

export interface RuleEvaluationReport<TContext = Record<string, RuleValueType>> {
  totalRules: number
  triggeredCount: number
  blocked: boolean
  approvalRequired: boolean
  warnings: string[]
  blocks: string[]
  approvals: string[]
  assignedValues: Record<string, RuleValueType>
  triggeredRules: TriggeredRule<TContext>[]
}

/**
 * Domain-agnostic rule evaluation engine.
 * Domain packages supply their own typed rules and context without leaking business rules here.
 */
export function evaluateRules<TContext extends Record<string, RuleValueType>>(
  rules: RuleDefinition<TContext>[],
  context: TContext
): RuleEvaluationReport<TContext> {
  const activeRules = rules
    .filter((r) => r.active !== false)
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))

  const warnings: string[] = []
  const blocks: string[] = []
  const approvals: string[] = []
  const assignedValues: Record<string, RuleValueType> = {}
  const triggeredRules: TriggeredRule<TContext>[] = []

  let blocked = false
  let approvalRequired = false

  for (const rule of activeRules) {
    const mergedCtx = { ...context, ...assignedValues } as TContext
    if (!rule.condition(mergedCtx)) continue

    const message = rule.message ?? rule.name
    let assignedValue: { field: string; value: RuleValueType } | undefined

    if (rule.outcome === 'BLOCK' || rule.outcome === 'ENGELLE') {
      blocked = true
      blocks.push(message)
    } else if (rule.outcome === 'WARN' || rule.outcome === 'UYARI') {
      warnings.push(message)
    } else if (rule.outcome === 'REQUIRE_APPROVAL' || rule.outcome === 'ONAY_GEREKTIR') {
      approvalRequired = true
      approvals.push(message)
    } else if (
      (rule.outcome === 'ASSIGN' || rule.outcome === 'DEGER_ATA') &&
      rule.targetField &&
      rule.computeValue
    ) {
      const value = rule.computeValue(mergedCtx)
      assignedValues[rule.targetField] = value
      assignedValue = { field: rule.targetField, value }
    }

    triggeredRules.push({
      rule,
      outcome: rule.outcome,
      message,
      assignedValue,
      action: rule.action
    })
  }

  return {
    totalRules: activeRules.length,
    triggeredCount: triggeredRules.length,
    blocked,
    approvalRequired,
    warnings,
    blocks,
    approvals,
    assignedValues,
    triggeredRules
  }
}
