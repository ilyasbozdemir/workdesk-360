import type { ConditionDefinition, ConditionRule, RenderContext } from './types'

/**
 * Safe rule evaluator without `eval` or `new Function`.
 */
export function evaluateSingleRule(rule: ConditionRule, context: RenderContext): boolean {
  const rawValue = context[rule.kaynak]
  const targetValue = rule.deger

  switch (rule.op) {
    case 'eq':
      if (rawValue === targetValue) return true
      if (rawValue === undefined || rawValue === null)
        return targetValue === '' || targetValue === null || targetValue === undefined
      return String(rawValue).trim().toLowerCase() === String(targetValue).trim().toLowerCase()

    case 'ne':
      if (rawValue === targetValue) return false
      if (rawValue === undefined || rawValue === null)
        return !(targetValue === '' || targetValue === null || targetValue === undefined)
      return String(rawValue).trim().toLowerCase() !== String(targetValue).trim().toLowerCase()

    case 'gt': {
      const numRaw = Number(rawValue)
      const numTarget = Number(targetValue)
      return !isNaN(numRaw) && !isNaN(numTarget) && numRaw > numTarget
    }

    case 'gte': {
      const numRaw = Number(rawValue)
      const numTarget = Number(targetValue)
      return !isNaN(numRaw) && !isNaN(numTarget) && numRaw >= numTarget
    }

    case 'lt': {
      const numRaw = Number(rawValue)
      const numTarget = Number(targetValue)
      return !isNaN(numRaw) && !isNaN(numTarget) && numRaw < numTarget
    }

    case 'lte': {
      const numRaw = Number(rawValue)
      const numTarget = Number(targetValue)
      return !isNaN(numRaw) && !isNaN(numTarget) && numRaw <= numTarget
    }

    case 'dolu':
      if (rawValue === undefined || rawValue === null) return false
      if (Array.isArray(rawValue)) return rawValue.length > 0
      return String(rawValue).trim() !== ''

    case 'bos':
      if (rawValue === undefined || rawValue === null) return true
      if (Array.isArray(rawValue)) return rawValue.length === 0
      return String(rawValue).trim() === ''

    case 'icerir':
      if (rawValue === undefined || rawValue === null) return false
      if (Array.isArray(rawValue)) {
        return rawValue.some((item) => String(item).toLowerCase() === String(targetValue).toLowerCase())
      }
      return String(rawValue).toLowerCase().includes(String(targetValue || '').toLowerCase())

    default:
      return false
  }
}

export function evaluateCondition(condition: ConditionDefinition, context: RenderContext): boolean {
  if ('baglac' in condition && Array.isArray(condition.kurallar)) {
    if (condition.kurallar.length === 0) return true
    return condition.baglac === 'VE'
      ? condition.kurallar.every((k) => evaluateSingleRule(k, context))
      : condition.kurallar.some((k) => evaluateSingleRule(k, context))
  }
  return evaluateSingleRule(condition as ConditionRule, context)
}

export function evaluateAllConditions(
  conditions: ConditionDefinition[],
  context: RenderContext
): Record<string, boolean> {
  const flags: Record<string, boolean> = {}
  for (const cond of conditions) {
    if (!cond.ad || cond.ad.trim() === '') continue
    flags[cond.ad.trim()] = evaluateCondition(cond, context)
  }
  return flags
}
