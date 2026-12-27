import { useState, useMemo, useCallback } from 'react'
import { useSettingsStore } from '../../store/settingsStore'
import { useDosyalarHooks } from '../dosyalar/index.hooks'
import {
  DEFAULT_SIMULATED_BUDGET,
  HarcamaWorkType,
  formatHarcamaCurrency,
  getActiveHarcamaLimit
} from './index.utils'

export function useHarcamaMerkeziScreen() {
  const { institutionName, limitType } = useSettingsStore()
  const { dosyalar } = useDosyalarHooks()

  const [simulatedBudget, setSimulatedBudget] = useState<number>(DEFAULT_SIMULATED_BUDGET)
  const [simulatedWorkType, setSimulatedWorkType] = useState<HarcamaWorkType>('mal')

  const activeLimit = useMemo(() => getActiveHarcamaLimit(limitType), [limitType])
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
