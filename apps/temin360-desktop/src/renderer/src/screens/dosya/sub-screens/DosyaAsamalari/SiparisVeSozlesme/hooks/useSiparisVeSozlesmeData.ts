import {
  DEFAULT_RESULT_APPROVAL_ATTACHMENTS,
  computeDeliveryDateFromDays
} from '@temin360/direct-procurement-core'
import { useEffect, useState } from 'react'
import { useWorkspaceStore } from '@renderer/store/workspaceStore'
import { documentPreloadService } from '@renderer/services/documentPreloadService'
import { FirmaStats, IslemlerData } from '../components/types'
import { fetchSiparisVeSozlesmeData, ResolvedSiparisData } from './siparisDataFetcher'
import { formatCurrency } from '@renderer/utils/formatters'
import { getProcurementClient } from '@renderer/services/procurement/procurementClient'

const siparisDataCache = new Map<number, ResolvedSiparisData>()

export function useSiparisVeSozlesmeData() {
  const { activeDosyaId } = useWorkspaceStore()
  const cached = activeDosyaId ? siparisDataCache.get(activeDosyaId) : undefined

  const [kazananFirmaId, setKazananFirmaId] = useState<number | null | undefined>(
    cached?.kazananFirmaId ?? undefined
  )
  const [kazananFirmaUnvan, setKazananFirmaUnvan] = useState<string>(
    cached?.kazananFirmaUnvan || ''
  )

  const [firmaStats, setFirmaStats] = useState<FirmaStats>(
    cached?.firmaStats || {
      teklifToplami: null,
      yaklasikMaliyet: null,
      teslimTarihi: null,
      yasaklilikDurumu: null,
      vergiNo: null,
      teklifSozlesmeTuru: null,
      sozlesmeYapilacakMi: 0,
      istekliFirmaSayisi: 0
    }
  )

  const [islemlerData, setIslemlerData] = useState<IslemlerData>(
    cached?.islemlerData || {
      sozlesmeYapilacakMi: false,
      siparisFormuGerekli: true,
      teslimGunu: 10,
      teslimTarihi: '',
      teklifSozlesmeTuru: 'Mal Alımı'
    }
  )

  const [sonucOnayEkler, setSonucOnayEkler] = useState<string[]>(
    cached?.sonucOnayEkler || [...DEFAULT_RESULT_APPROVAL_ATTACHMENTS]
  )

  const [savedFeedback, setSavedFeedback] = useState(false)

  useEffect(() => {
    if (!activeDosyaId) return

    const loadData = async (): Promise<void> => {
      try {
        const resolved = await fetchSiparisVeSozlesmeData(activeDosyaId)
        if (resolved) {
          setKazananFirmaId(resolved.kazananFirmaId)
          setKazananFirmaUnvan(resolved.kazananFirmaUnvan)
          setFirmaStats(resolved.firmaStats)
          setIslemlerData(resolved.islemlerData)
          setSonucOnayEkler(resolved.sonucOnayEkler)
          siparisDataCache.set(activeDosyaId, resolved)
        } else {
          setKazananFirmaId(null)
          setKazananFirmaUnvan('')
          siparisDataCache.delete(activeDosyaId)
        }
      } catch (err) {
        console.error('Error loading siparis ve sozlesme data:', err)
        setKazananFirmaId(null)
        setKazananFirmaUnvan('')
      }
    }

    loadData()

    const handleDossierUpdated = () => {
      siparisDataCache.delete(activeDosyaId)
      loadData()
    }

    window.addEventListener('dossier:updated', handleDossierUpdated)
    window.addEventListener('bids:changed', handleDossierUpdated)

    return () => {
      window.removeEventListener('dossier:updated', handleDossierUpdated)
      window.removeEventListener('bids:changed', handleDossierUpdated)
    }
  }, [activeDosyaId])

  const handleUpdateTeslimGunu = async (gun: number): Promise<void> => {
    if (!activeDosyaId) return
    const dateStr = computeDeliveryDateFromDays(gun)

    setIslemlerData((prev) => ({
      ...prev,
      teslimGunu: gun,
      teslimTarihi: dateStr
    }))
    setFirmaStats((prev) => ({ ...prev, teslimTarihi: dateStr }))

    try {
      const res = await getProcurementClient().updateFile(activeDosyaId, {
        deliveryDays: gun,
        deliveryDate: dateStr || null
      })
      if (!res.success) {
        console.error('Teslim süresi güncellenemedi:', res.error)
      }
      documentPreloadService.invalidateCache(activeDosyaId)
      window.dispatchEvent(
        new CustomEvent('dossier:updated', {
          detail: { dosyaId: activeDosyaId }
        })
      )
      setSavedFeedback(true)
      setTimeout(() => setSavedFeedback(false), 2000)
    } catch (err) {
      console.error('Teslim süresi güncellenirken hata:', err)
    }
  }

  const handleUpdateTeslimTarihi = async (dateStr: string): Promise<void> => {
    if (!activeDosyaId) return
    let gun = islemlerData.teslimGunu
    if (dateStr) {
      const tDate = new Date(dateStr)
      const today = new Date()
      const diffTime = tDate.getTime() - today.getTime()
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
      if (diffDays > 0) gun = diffDays
    }

    setIslemlerData((prev) => ({
      ...prev,
      teslimGunu: gun,
      teslimTarihi: dateStr
    }))
    setFirmaStats((prev) => ({ ...prev, teslimTarihi: dateStr }))

    try {
      const res = await getProcurementClient().updateFile(activeDosyaId, {
        deliveryDate: dateStr || null,
        deliveryDays: gun
      })
      if (!res.success) {
        console.error('Teslim tarihi kaydedilemedi:', res.error)
      }
      documentPreloadService.invalidateCache(activeDosyaId)
      window.dispatchEvent(
        new CustomEvent('dossier:updated', {
          detail: { dosyaId: activeDosyaId }
        })
      )
      setSavedFeedback(true)
      setTimeout(() => setSavedFeedback(false), 2000)
    } catch (err) {
      console.error('Teslim tarihi kaydedilirken hata:', err)
    }
  }

  const handleToggleSozlesme = async (): Promise<void> => {
    if (!activeDosyaId) return
    const newStatus = firmaStats.sozlesmeYapilacakMi ? 0 : 1
    setFirmaStats((prev) => ({ ...prev, sozlesmeYapilacakMi: newStatus }))
    setIslemlerData((prev) => ({
      ...prev,
      sozlesmeYapilacakMi: newStatus === 1
    }))

    try {
      const res = await getProcurementClient().updateFile(activeDosyaId, {
        requiresContract: newStatus === 1
      })
      if (!res.success) {
        console.error('Sözleşme durumu güncellenemedi:', res.error)
      }
      documentPreloadService.invalidateCache(activeDosyaId)
      window.dispatchEvent(
        new CustomEvent('dossier:updated', {
          detail: { dosyaId: activeDosyaId }
        })
      )
      setSavedFeedback(true)
      setTimeout(() => setSavedFeedback(false), 2000)
    } catch (err) {
      console.error('Sözleşme durumu güncellenirken hata:', err)
    }
  }

  const handleUpdateEkler = async (newEkler: string[]): Promise<void> => {
    setSonucOnayEkler(newEkler)
    if (!activeDosyaId) return
    try {
      const res = await getProcurementClient().updateFile(activeDosyaId, {
        templatePreferencesPatch: { sonucOnayEkler: newEkler }
      })
      if (!res.success) {
        console.error('Ekler kaydedilemedi:', res.error)
      }
    } catch (err) {
      console.error('Ekler kaydedilirken hata:', err)
    }
  }

  return {
    activeDosyaId,
    kazananFirmaId,
    kazananFirmaUnvan,
    firmaStats,
    islemlerData,
    sonucOnayEkler,
    savedFeedback,
    formatCurrency,
    handleUpdateTeslimGunu,
    handleUpdateTeslimTarihi,
    handleToggleSozlesme,
    handleUpdateEkler
  }
}
