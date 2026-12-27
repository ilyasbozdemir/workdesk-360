import { formatTRY } from '@renderer/utils/formatters'

export type HarcamaWorkType = 'mal' | 'hizmet' | 'yapim'

export const DEFAULT_SIMULATED_BUDGET = 650000

export function getActiveHarcamaLimit(limitType: string): number {
  return limitType === 'buyuksehir' ? 1021827 : 340391
}

export function formatHarcamaCurrency(val: number): string {
  return formatTRY(val || 0)
}
