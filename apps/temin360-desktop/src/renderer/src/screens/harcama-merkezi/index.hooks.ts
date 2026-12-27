import { useState, useCallback } from 'react'
import { useSpendingLimit } from '@temin360/direct-procurement-core/hooks'
import { useSettingsStore } from '../../store/settingsStore'
import { useDosyalarHooks } from '../dosyalar/index.hooks'
import {
  DEFAULT_SIMULATED_BUDGET,
  HarcamaWorkType,
  formatHarcamaCurrency
} from './index.utils'

export function useHarcamaMerkeziScreen() {
  const { institutionName, limitType } = useSettingsStore()
  const { dosyalar } = useDosyalarHooks()

  const [simulatedBudget, setSimulatedBudget] = useState<number>(DEFAULT_SIMULATED_BUDGET)
  const [simulatedWorkType, setSimulatedWorkType] = useState<HarcamaWorkType>('mal')

  const authorityType = limitType === 'buyuksehir' ? 'buyuksehir' : 'diger'
  const { md22dLimitTL: activeLimit } = useSpendingLimit({ authorityType })
  const formatCurrency = useCallback((val: number) => formatHarcamaCurrency(val), [])

  return {
    institutionName,
    dosyalarCount: dosyalar.length,
    activeLimit,
    simulatedBudget,
    setSimulatedBudget,
    simulatedWorkType,
    setSimulatedWorkType,
    formatCurrency
  }
}
