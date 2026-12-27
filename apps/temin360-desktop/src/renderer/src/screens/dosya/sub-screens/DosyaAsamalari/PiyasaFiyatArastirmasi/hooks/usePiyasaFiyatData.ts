import { type Dispatch, type SetStateAction, useState, useCallback, useEffect, useRef } from 'react'
import { dialogs } from '@renderer/components/ui/alertDialogContext'
import { BiddingFirm, PoolFirm, BiddingKalem } from './types'
import { emitAppEvent, useAppEventListener } from '../../../../../../utils/appEvents'
import {
  upsertKalemBidPrice,
  clearDossierBidPrices,
  normalizeHesaplamaEsasi
} from '../../../../../../services/dossier/dossierPriceSyncService'
import {
  recordDiagnosticEvent,
  runDossierSelfHeal
} from '../../../../../../services/dossier/dossierDiagnosticsService'
import { documentPreloadService } from '../../../../../../services/documentPreloadService'
import { getProcurementClient } from '../../../../../../services/procurement/procurementClient'

export interface UsePiyasaFiyatDataReturn {
  invitedFirms: BiddingFirm[]
  setInvitedFirms: Dispatch<SetStateAction<BiddingFirm[]>>
  allPoolFirms: PoolFirm[]
  setAllPoolFirms: Dispatch<SetStateAction<PoolFirm[]>>
  items: BiddingKalem[]
  setItems: Dispatch<SetStateAction<BiddingKalem[]>>
  bids: Record<string, number>
  setBids: Dispatch<SetStateAction<Record<string, number>>>
  loading: boolean
  savedDocuments: any[]
  setSavedDocuments: Dispatch<SetStateAction<any[]>>
  hesaplamaEsasi: string
  setHesaplamaEsasiState: Dispatch<SetStateAction<string>>
  komisyonTakdiri: string
  setKomisyonTakdiri: Dispatch<SetStateAction<string>>
  isEditingFirms: boolean
  setIsEditingFirms: Dispatch<SetStateAction<boolean>>
  maliyetCetveliTarihi: string
  setMaliyetCetveliTarihi: (newDate: string) => Promise<void>
  tutanakTarihi: string
  setTutanakTarihi: Dispatch<SetStateAction<string>>
  dosyaDefaultDate: string
  manualWinnerFirmaId: number | null
  setManualWinnerFirmaId: Dispatch<SetStateAction<number | null>>
  setLowestFirmAsWinner: boolean
  setSetLowestFirmAsWinner: Dispatch<SetStateAction<boolean>>
  isFirmModalOpen: boolean
  setIsFirmModalOpen: Dispatch<SetStateAction<boolean>>
  selectedFirmIds: number[]
  setSelectedFirmIds: Dispatch<SetStateAction<number[]>>
  modalSearchQuery: string
  setModalSearchQuery: Dispatch<SetStateAction<string>>
  piyasaFiyatOnayDurumu: 'taslak' | 'onaylandi'
  setPiyasaFiyatOnayDurumu: Dispatch<SetStateAction<'taslak' | 'onaylandi'>>
  piyasaFiyatOnayTarihi: string | null
  togglePiyasaFiyatOnay: () => Promise<'taslak' | 'onaylandi' | undefined>
  loadData: (silent?: boolean) => Promise<void>
  handleBulkAddFirms: () => Promise<void>
  handleCreateNewFirm: (firmaData: {
    unvan: string
    vergi_no?: string
    telefon?: string
    email?: string
    sehir?: string
  }) => Promise<void>
  handleAddSingleFirm: (poolFirm: PoolFirm) => Promise<void>
  handleRemoveFirm: (teminFirmaId: number) => Promise<void>
  handlePriceChange: (kalemId: number, teminFirmaId: number, priceStr: string) => Promise<void>
  handleClearBids: (teminFirmaId?: number) => Promise<void>
}

export function usePiyasaFiyatData(
  activeDosyaId: number | null,
  activeTabPath: string
): UsePiyasaFiyatDataReturn {
  const [invitedFirms, setInvitedFirms] = useState<BiddingFirm[]>([])
  const [allPoolFirms, setAllPoolFirms] = useState<PoolFirm[]>([])
  const [items, setItems] = useState<BiddingKalem[]>([])
  const [bids, setBids] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)

  const [savedDocuments, setSavedDocuments] = useState<any[]>([])
  const [hesaplamaEsasi, setHesaplamaEsasiState] = useState<string>('Ortalama fiyat esasına göre')
  const [komisyonTakdiri, setKomisyonTakdiri] = useState<string>(
    'Sadece araştırma fiyatları dikkate alınacak'
  )
  const [isEditingFirms, setIsEditingFirms] = useState<boolean>(false)
  const [maliyetCetveliTarihi, setMaliyetCetveliTarihi] = useState<string>('')
  const [tutanakTarihi, setTutanakTarihi] = useState<string>('')
  const [dosyaDefaultDate, setDosyaDefaultDate] = useState<string>('')
  const [manualWinnerFirmaId, setManualWinnerFirmaId] = useState<number | null>(null)
  const [setLowestFirmAsWinner, setSetLowestFirmAsWinner] = useState<boolean>(true)

  const [isFirmModalOpen, setIsFirmModalOpen] = useState(false)
  const [selectedFirmIds, setSelectedFirmIds] = useState<number[]>([])
  const [modalSearchQuery, setModalSearchQuery] = useState('')
  const [piyasaFiyatOnayDurumu, setPiyasaFiyatOnayDurumu] = useState<'taslak' | 'onaylandi'>('taslak')
  const [piyasaFiyatOnayTarihi, setPiyasaFiyatOnayTarihi] = useState<string | null>(null)
  const loadSeqRef = useRef(0)
  // Kaydedilmekte olan hücreler: loadData bu anahtarlar için iyimser (optimistic)
  // değeri korur; arka planda çalışan bir yeniden yükleme girilen fiyatı ezemez.
  const pendingPriceKeysRef = useRef<Set<string>>(new Set())
  const priceVersionRef = useRef<Record<string, number>>({})
  const bidsRef = useRef<Record<string, number>>(bids)
  bidsRef.current = bids

  const loadData = useCallback(async (silent = false): Promise<void> => {
    if (!activeDosyaId) return
    const reqSeq = ++loadSeqRef.current
    if (!silent) setLoading(true)
    try {
      const procurementClient = getProcurementClient()
      const [resInvited, resPool] = await Promise.all([
        procurementClient.listDossierFirms(activeDosyaId),
        procurementClient.listPoolFirms()
      ])

      const resItems = await window.electron.ipcRenderer.invoke(
        'db:query',
        'SELECT id, sira_no, kalem_adi, miktar, birim FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY COALESCE(sira_no, id) ASC, id ASC',
        [activeDosyaId]
      )

      const resBids = await window.electron.ipcRenderer.invoke(
        'db:query',
        'SELECT id, temin_kalem_id, temin_firma_id, birim_fiyat FROM DATA_TeminKalemTeklif WHERE (temin_dosya_id = ? OR dosya_id = ?) ORDER BY id ASC',
        [activeDosyaId, activeDosyaId]
      )

      const resDosya = await window.electron.ipcRenderer.invoke(
        'db:query',
        'SELECT dosya_acilis_tarihi, temin_no, evrak_sayisi, hesaplama_esasi, yaklasik_maliyet_hesaplamasi, komisyon_takdiri, temin_tarihi, firma_id, piyasa_fiyat_onay_durumu, piyasa_fiyat_onay_tarihi, maliyet_cetveli_tarihi FROM DATA_TeminDosyasi WHERE id = ?',
        [activeDosyaId]
      )

      if (reqSeq !== loadSeqRef.current) return

      if (resInvited.success) {
        setInvitedFirms((resInvited.data || []) as unknown as BiddingFirm[])
      }
      if (resPool.success) {
        setAllPoolFirms((resPool.data || []) as unknown as PoolFirm[])
      }
      if (resItems.success) setItems(resItems.data || [])
      let defaultDate = ''
      if (resDosya.success && resDosya.data && resDosya.data.length > 0) {
        const rawDate =
          resDosya.data[0].dosya_acilis_tarihi ||
          resDosya.data[0].temin_tarihi ||
          resDosya.data[0].tarih ||
          ''
        if (rawDate) {
          const cleanStr = String(rawDate).trim()
          if (/^\d{4}-\d{2}-\d{2}/.test(cleanStr)) {
            defaultDate = cleanStr.split(' ')[0]
          } else if (/^\d{2}\.\d{2}\.\d{4}/.test(cleanStr)) {
            const [d, m, y] = cleanStr.split('.')
            defaultDate = `${y}-${m}-${d}`
          } else {
            defaultDate = cleanStr
          }
        }
        setDosyaDefaultDate(defaultDate)

        // Maliyet Cetveli Tarihi: Varsa veritabanındaki özel kolondan, yoksa varsayılan tarihten al
        const rawMaliyetTarihi = resDosya.data[0].maliyet_cetveli_tarihi
        if (rawMaliyetTarihi) {
          const cleanMaliyet = String(rawMaliyetTarihi).trim()
          if (/^\d{4}-\d{2}-\d{2}/.test(cleanMaliyet)) {
            setMaliyetCetveliTarihi(cleanMaliyet.split(' ')[0])
          } else if (/^\d{2}\.\d{2}\.\d{4}/.test(cleanMaliyet)) {
            const [d, m, y] = cleanMaliyet.split('.')
            setMaliyetCetveliTarihi(`${y}-${m}-${d}`)
          } else {
            setMaliyetCetveliTarihi(cleanMaliyet)
          }
        } else if (defaultDate) {
          setMaliyetCetveliTarihi(defaultDate)
        }

        const canonicalEsas = normalizeHesaplamaEsasi(
          resDosya.data[0].hesaplama_esasi ||
          resDosya.data[0].yaklasik_maliyet_hesaplamasi
        )
        setHesaplamaEsasiState(canonicalEsas)
        setKomisyonTakdiri(
          resDosya.data[0].komisyon_takdiri || 'Sadece araştırma fiyatları dikkate alınacak'
        )
        if (resDosya.data[0].firma_id) {
          setManualWinnerFirmaId(resDosya.data[0].firma_id)
        } else {
          setManualWinnerFirmaId(null)
        }
        setPiyasaFiyatOnayDurumu(
          resDosya.data[0].piyasa_fiyat_onay_durumu === 'onaylandi' ? 'onaylandi' : 'taslak'
        )
        setPiyasaFiyatOnayTarihi(resDosya.data[0].piyasa_fiyat_onay_tarihi || null)
      }

      const resBelgeler = await window.electron.ipcRenderer.invoke(
        'db:query',
        "SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ? AND belge_adi IN ('Yaklaşık Maliyet Cetveli', 'Piyasa Fiyat Araştırma Tutanağı')",
        [activeDosyaId]
      )

      let mDate = ''
      let tDate = ''
      if (resBelgeler.success && resBelgeler.data) {
        setSavedDocuments(resBelgeler.data)
        const maliyetDoc = resBelgeler.data.find(
          (b: any) => b.belge_adi === 'Yaklaşık Maliyet Cetveli'
        )
        const tutanakDoc = resBelgeler.data.find(
          (b: any) => b.belge_adi === 'Piyasa Fiyat Araştırma Tutanağı'
        )
        mDate = maliyetDoc?.belge_tarihi || ''
        tDate = tutanakDoc?.belge_tarihi || ''
      }
      setMaliyetCetveliTarihi(mDate || defaultDate || new Date().toISOString().split('T')[0])
      setTutanakTarihi(tDate || defaultDate || new Date().toISOString().split('T')[0])

      if (resBids.success && resBids.data) {
        const bidsMap: Record<string, number> = {}
        resBids.data.forEach((row: any) => {
          bidsMap[`${row.temin_kalem_id}_${row.temin_firma_id}`] = row.birim_fiyat || 0
        })
        // Kaydetme tamamlanmadan gelen yeniden yükleme, kullanıcının az önce
        // girdiği fiyatı ezmemelidir. Bekleyen anahtarlarda iyimser değeri koru.
        setBids((prev) => {
          const next: Record<string, number> = { ...bidsMap }
          for (const key of pendingPriceKeysRef.current) {
            if (Object.prototype.hasOwnProperty.call(prev, key)) {
              next[key] = prev[key]
            } else {
              delete next[key]
            }
          }
          return next
        })
        setIsEditingFirms(resBids.data.length === 0)
      }
      void runDossierSelfHeal(activeDosyaId)
    } catch (err) {
      console.error('Error loading bidding data:', err)
    } finally {
      setLoading(false)
    }
  }, [activeDosyaId])

  const prevDosyaIdRef = useRef<number | null | undefined>(activeDosyaId)

  useEffect(() => {
    if (prevDosyaIdRef.current !== activeDosyaId) {
      prevDosyaIdRef.current = activeDosyaId
      pendingPriceKeysRef.current.clear()
      priceVersionRef.current = {}
      setBids({})
      setItems([])
      setInvitedFirms([])
      setManualWinnerFirmaId(null)
    }
    if (activeDosyaId) {
      loadData()
    } else {
      setLoading(false)
    }
  }, [activeDosyaId, activeTabPath, loadData])

  useAppEventListener(['items:changed', 'dossier:updated', 'workspace:refreshed'], (payload: any) => {
    if (payload?.dosyaId && activeDosyaId && payload.dosyaId !== activeDosyaId) return
    loadData(true)
  })

  const handleBulkAddFirms = async (): Promise<void> => {
    const targetDosyaId = activeDosyaId || Number(sessionStorage.getItem('workspace_dosya_id') || 0)
    if (!targetDosyaId || selectedFirmIds.length === 0) {
      if (!targetDosyaId)
        await dialogs.alert({
          message: 'Aktif dosya kimliği (ID) bulunamadı.',
          variant: 'warning'
        })
      return
    }
    try {
      const procurementClient = getProcurementClient()
      const res = await procurementClient.inviteFirms(targetDosyaId, selectedFirmIds)
      if (!res.success) {
        await dialogs.alert({ message: 'Hata: ' + res.error.message, variant: 'danger' })
        return
      }
      setSelectedFirmIds([])
      setIsFirmModalOpen(false)
      await loadData()
      emitAppEvent('bids:changed', { dosyaId: targetDosyaId })
      emitAppEvent('dossier:updated', { dosyaId: targetDosyaId })
    } catch (err: any) {
      await dialogs.alert({ message: 'Hata: ' + err.message, variant: 'danger' })
    }
  }

  const handleCreateNewFirm = async (firmaData: {
    unvan: string
    vergi_no?: string
    telefon?: string
    email?: string
    sehir?: string
  }): Promise<void> => {
    const targetDosyaId = activeDosyaId || Number(sessionStorage.getItem('workspace_dosya_id') || 0)
    if (!firmaData.unvan?.trim()) {
      await dialogs.alert({ message: 'Firma unvanı zorunludur.', variant: 'warning' })
      return
    }
    try {
      const procurementClient = getProcurementClient()
      const res = await procurementClient.createAndInviteFirm(
        targetDosyaId || null,
        firmaData
      )
      if (!res.success) {
        await dialogs.alert({
          message: 'Firma eklenirken hata oluştu: ' + res.error.message,
          variant: 'danger'
        })
        return
      }

      await loadData()
      emitAppEvent('bids:changed', { dosyaId: targetDosyaId })
      emitAppEvent('dossier:updated', { dosyaId: targetDosyaId })
    } catch (err: any) {
      await dialogs.alert({
        message: 'Firma eklenirken hata oluştu: ' + (err.message || err),
        variant: 'danger'
      })
    }
  }

  const handleAddSingleFirm = async (poolFirm: PoolFirm): Promise<void> => {
    const targetDosyaId = activeDosyaId || Number(sessionStorage.getItem('workspace_dosya_id') || 0)
    if (!targetDosyaId) {
      await dialogs.alert({
        message: 'Aktif dosya kimliği (ID) bulunamadı.',
        variant: 'warning'
      })
      return
    }
    try {
      const procurementClient = getProcurementClient()
      const res = await procurementClient.inviteFirms(targetDosyaId, [poolFirm.id])
      if (!res.success) {
        await dialogs.alert({ message: 'Hata: ' + res.error.message, variant: 'danger' })
        return
      }
      await loadData()
      emitAppEvent('bids:changed', { dosyaId: targetDosyaId })
      emitAppEvent('dossier:updated', { dosyaId: targetDosyaId })
    } catch (err: any) {
      await dialogs.alert({ message: 'Hata: ' + err.message, variant: 'danger' })
    }
  }

  const handleRemoveFirm = async (teminFirmaId: number): Promise<void> => {
    if (!activeDosyaId) return
    if (
      !(await dialogs.confirm({
        message: 'Bu firmayı dosyadan ve ilişkili tekliflerden kaldırmak istediğinize emin misiniz?',
        variant: 'danger'
      }))
    ) {
      return
    }
    try {
      const procurementClient = getProcurementClient()
      const res = await procurementClient.removeDossierFirm(activeDosyaId, teminFirmaId)
      if (res.success) {
        await loadData()
        emitAppEvent('bids:changed', { dosyaId: activeDosyaId })
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      } else {
        await dialogs.alert({ message: 'Hata: ' + res.error.message, variant: 'danger' })
      }
    } catch (err: any) {
      await dialogs.alert({ message: 'Hata: ' + err.message, variant: 'danger' })
    }
  }

  const handlePriceChange = async (
    kalemId: number,
    teminFirmaId: number,
    priceStr: string
  ): Promise<void> => {
    if (!activeDosyaId || piyasaFiyatOnayDurumu === 'onaylandi') return
    const price = parseFloat(priceStr)
    // Boş veya 0 girişi mevcut geçerli fiyatı otomatik silmez.
    // Fiyat silme yalnızca açık "temizle" akışıyla yapılır.
    if (!Number.isFinite(price) || price <= 0) return
    loadSeqRef.current += 1
    const key = `${kalemId}_${teminFirmaId}`
    const currentBids = bidsRef.current
    const hadPrevious = Object.prototype.hasOwnProperty.call(currentBids, key)
    const previousPrice = currentBids[key]
    const version = (priceVersionRef.current[key] || 0) + 1
    priceVersionRef.current[key] = version
    pendingPriceKeysRef.current.add(key)

    const isLatest = () => priceVersionRef.current[key] === version

    const revertBid = () => {
      if (!isLatest()) return
      setBids((prev) => {
        const next = { ...prev }
        if (hadPrevious) {
          next[key] = previousPrice
        } else {
          delete next[key]
        }
        return next
      })
    }

    setBids((prev) => ({
      ...prev,
      [key]: price
    }))

    try {
      const upsertRes = await upsertKalemBidPrice({
        dosyaId: activeDosyaId,
        kalemId,
        teminFirmaId,
        birimFiyat: price
      })
      // Bu hücre için daha yeni bir düzenleme yapıldıysa eski sonucu yok say.
      if (!isLatest()) return
      if (!upsertRes.success) {
        // Yazma tamamlandı: yazma süresince başlamış olabilecek bayat loadData çağrılarını geçersiz kıl
      loadSeqRef.current += 1
      pendingPriceKeysRef.current.delete(key)
        revertBid()
        console.error('Error saving bid:', upsertRes.error)
        recordDiagnosticEvent({
          dosyaId: activeDosyaId,
          ekran: 'piyasa',
          seviye: 'HATA',
          baslik: 'Fiyat kaydedilemedi',
          detay: upsertRes.error || 'Bilinmeyen veritabanı hatası'
        })
        await dialogs.alert({
          message: 'Fiyat veritabanına kaydedilemedi: ' + (upsertRes.error || 'Bilinmeyen hata'),
          variant: 'danger'
        })
        return
      }

      // Yazma tamamlandı: yazma süresince başlamış olabilecek bayat loadData çağrılarını geçersiz kıl
      loadSeqRef.current += 1
      pendingPriceKeysRef.current.delete(key)

      const procurementClient = getProcurementClient()
      const resInvited = await procurementClient.listDossierFirms(activeDosyaId)
      if (resInvited.success) {
        setInvitedFirms((resInvited.data || []) as unknown as BiddingFirm[])
      }

      documentPreloadService.invalidateCache(activeDosyaId)
      emitAppEvent('bids:changed', { dosyaId: activeDosyaId })
    } catch (err: any) {
      if (!isLatest()) return
      // Yazma tamamlandı: yazma süresince başlamış olabilecek bayat loadData çağrılarını geçersiz kıl
      loadSeqRef.current += 1
      pendingPriceKeysRef.current.delete(key)
      revertBid()
      console.error('Error saving bid:', err)
      recordDiagnosticEvent({
        dosyaId: activeDosyaId,
        ekran: 'piyasa',
        seviye: 'HATA',
        baslik: 'Fiyat kaydedilemedi',
        detay: err?.message || String(err)
      })
      await dialogs.alert({
        message: 'Fiyat veritabanına kaydedilemedi: ' + (err?.message || String(err)),
        variant: 'danger'
      })
    }
  }

  const handleClearBids = async (teminFirmaId?: number): Promise<void> => {
    if (!activeDosyaId || piyasaFiyatOnayDurumu === 'onaylandi') return
    loadSeqRef.current += 1
    try {
      const res = await clearDossierBidPrices({ dosyaId: activeDosyaId, teminFirmaId })
      if (!res.success) {
        console.error('Error clearing bids:', res.error)
        return
      }
      if (teminFirmaId !== undefined) {
        setBids((prev) => {
          const next = { ...prev }
          Object.keys(next).forEach((k) => {
            if (k.endsWith(`_${teminFirmaId}`)) {
              delete next[k]
            }
          })
          return next
        })
      } else {
        setBids({})
      }
      const procurementClient = getProcurementClient()
      const resInvited = await procurementClient.listDossierFirms(activeDosyaId)
      if (resInvited.success) {
        setInvitedFirms((resInvited.data || []) as unknown as BiddingFirm[])
      }
      documentPreloadService.invalidateCache(activeDosyaId)
      emitAppEvent('bids:changed', { dosyaId: activeDosyaId })
    } catch (err) {
      console.error('Error clearing bids:', err)
    }
  }

  const updateMaliyetCetveliTarihi = useCallback(
    async (newVal: string): Promise<void> => {
      setMaliyetCetveliTarihi(newVal)
      if (activeDosyaId) {
        try {
          const res = await getProcurementClient().updateFile(activeDosyaId, {
            estimatedCostDate: newVal || null
          })
          if (!res.success) {
            console.error('Failed to update maliyet_cetveli_tarihi via IPC:', res.error)
          }
        } catch (err) {
          console.error('Failed to update maliyet_cetveli_tarihi in DB:', err)
        }
      }
    },
    [activeDosyaId]
  )

  const togglePiyasaFiyatOnay = useCallback(async (): Promise<'taslak' | 'onaylandi'> => {
    if (!activeDosyaId) return 'taslak'
    const nextDurum = piyasaFiyatOnayDurumu === 'onaylandi' ? 'taslak' : 'onaylandi'
    const nextTarih = nextDurum === 'onaylandi' ? new Date().toISOString() : null

    const res = await getProcurementClient().updateFile(activeDosyaId, {
      priceResearchApprovalStatus: nextDurum,
      priceResearchApprovalDate: nextTarih
    })
    if (!res.success) {
      throw new Error(res.error?.message || 'Piyasa fiyat onay durumu kaydedilemedi.')
    }
    setPiyasaFiyatOnayDurumu(nextDurum)
    setPiyasaFiyatOnayTarihi(nextTarih)
    return nextDurum
  }, [activeDosyaId, piyasaFiyatOnayDurumu])

  return {
    invitedFirms,
    setInvitedFirms,
    allPoolFirms,
    setAllPoolFirms,
    items,
    setItems,
    bids,
    setBids,
    loading,
    savedDocuments,
    setSavedDocuments,
    hesaplamaEsasi,
    setHesaplamaEsasiState,
    komisyonTakdiri,
    setKomisyonTakdiri,
    isEditingFirms,
    setIsEditingFirms,
    maliyetCetveliTarihi,
    setMaliyetCetveliTarihi: updateMaliyetCetveliTarihi,
    tutanakTarihi,
    setTutanakTarihi,
    dosyaDefaultDate,
    manualWinnerFirmaId,
    setManualWinnerFirmaId,
    setLowestFirmAsWinner,
    setSetLowestFirmAsWinner,
    isFirmModalOpen,
    setIsFirmModalOpen,
    selectedFirmIds,
    setSelectedFirmIds,
    modalSearchQuery,
    setModalSearchQuery,
    piyasaFiyatOnayDurumu,
    setPiyasaFiyatOnayDurumu,
    piyasaFiyatOnayTarihi,
    togglePiyasaFiyatOnay,
    loadData,
    handleBulkAddFirms,
    handleCreateNewFirm,
    handleAddSingleFirm,
    handleRemoveFirm,
    handlePriceChange,
    handleClearBids
  }
}
