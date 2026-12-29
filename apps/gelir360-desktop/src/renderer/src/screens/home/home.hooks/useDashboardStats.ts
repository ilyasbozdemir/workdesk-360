/* eslint-disable */
import { useState, useEffect, useCallback } from 'react'
import { useAppEventListener } from '../../../utils/appEvents'
import { useSettingsStore } from '../../../store/settingsStore'
import { getProcurementClient } from '../../../services/procurement/procurementClient'
import type { DashboardStats } from './types'

const DEFAULT_STATS: DashboardStats = {
  ihaleDosyaSayisi: 0,
  kayitliFirmaSayisi: 0,
  kayitliPersonelSayisi: 0,
  toplamYaklasikMaliyet: 0,
  malYaklasikMaliyet: 0,
  hizmetYaklasikMaliyet: 0,
  yapimYaklasikMaliyet: 0,
  danismanlikYaklasikMaliyet: 0,
  aylikHarcamalar: [],
  ihalelereSecilenFirmaSayisi: 0,
  ihalelereKatilanFirmaSayisi: 0,
  ihaleEdilenMalzemeSayisi: 0,
  kayitliBirimSayisi: 0,
  kayitliAmbarSayisi: 0,
  aktifDosyaSayisi: 0,
  tamamlananDosyaSayisi: 0,
  malDosyaSayisi: 0,
  hizmetDosyaSayisi: 0,
  yapimDosyaSayisi: 0,
  danismanlikDosyaSayisi: 0,
  enCokSecilenFirma: null,
  enCokHarcamaYapanBirim: null,
  dogrudanTeminSayisi: 0,
  dogrudanTeminMaliyet: 0,
  acikIhaleSayisi: 0,
  acikIhaleMaliyet: 0,
  pazarlikSayisi: 0,
  pazarlikMaliyet: 0,
  hakediseSayisi: 0,
  hakediseMaliyet: 0,
  birimHarcamalari: [],
  kikLimitStat: null
}

export function useDashboardStats(
  filterMode: 'dogrudan_temin' | 'ihale' | 'devlet_ihale_2886' | 'all' = 'all'
) {
  const [stats, setStats] = useState<DashboardStats>(DEFAULT_STATS)
  const [isLoading, setIsLoading] = useState(true)

  const loadStats = useCallback(async () => {
    setIsLoading(true)
    try {
      const { limitType } = useSettingsStore.getState()
      const res = await getProcurementClient().getHomeDashboardStats({
        filterMode,
        limitType: limitType || 'buyuksehir'
      })
      if (res.success && res.data) {
        setStats(res.data)
      }
    } catch (error) {
      console.error('Failed to load dashboard stats:', error)
    } finally {
      setIsLoading(false)
    }
  }, [filterMode])

  useAppEventListener(
    [
      'dossier:created',
      'dossier:updated',
      'dossier:deleted',
      'items:changed',
      'bids:changed',
      'status:changed',
      'workspace:refreshed'
    ],
    () => {
      loadStats()
    }
  )

  useEffect(() => {
    loadStats()
  }, [loadStats])

  return { stats, isLoading, refetch: loadStats }
}
