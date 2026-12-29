import type { BudgetCeilingFileSummaryItem } from '@temin360/direct-procurement-core'
import { getProcurementClient } from '../../../services/procurement/procurementClient'

export type { BudgetCeilingFileSummaryItem }

/**
 * %10 bütçe tavanı denetimi için Main süreci üzerinden
 * `@temin360/direct-procurement-core` IPC istemcisiyle dosya özetlerini getirir.
 */
export async function fetchBudgetCeilingSummary(): Promise<BudgetCeilingFileSummaryItem[]> {
  if (typeof window === 'undefined' || !window.electron?.ipcRenderer) {
    return []
  }

  const res = await getProcurementClient().getBudgetCeilingSummary()
  if (!res.success) {
    throw new Error(res.error?.message || 'Bütçe tavanı verileri alınamadı.')
  }

  return Array.isArray(res.data) ? res.data : []
}
