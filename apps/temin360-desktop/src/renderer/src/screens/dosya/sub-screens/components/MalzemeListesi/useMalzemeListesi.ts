import React, { useState, useEffect, useRef } from 'react'
import { dialogs } from '@renderer/components/ui/alertDialogContext'
import { emitAppEvent, useAppEventListener } from '../../../../../utils/appEvents'
import { useSettingsStore } from '../../../../../store/settingsStore'
import { recalculateDossierTotals } from '../../../../../services/dossier/dossierPriceSyncService'
import {
  batchInsertDossierItems,
  deleteDossierItem,
  fetchMalzemeListesiBundle,
  insertDossierItem,
  reorderDossierItems,
  syncAllDossierItemsToLibrary,
  updateDossierItem
} from '../../../../../services/dossier/malzemeListesiRepository'
import {
  buildDossierDocumentStatuses,
  describeEditedFields,
  evaluateItemChangeImpact,
  type DossierDocumentSnapshotStatus,
  type ItemChangeImpactResult,
  type RecentChangeNotice
} from './utils/itemChangeGuard'

export function isValidDosyaId(id: unknown): id is number {
  return typeof id === 'number' && !isNaN(id) && id > 0
}

export interface UseMalzemeListesiReturn {
  items: any[]
  units: any[]
  libraryItems: any[]
  loading: boolean
  kalemAdi: string
  setKalemAdi: React.Dispatch<React.SetStateAction<string>>
  tasinirKodu: string
  setTasinirKodu: React.Dispatch<React.SetStateAction<string>>
  okasKodu: string
  setOkasKodu: React.Dispatch<React.SetStateAction<string>>
  tipi: string
  setTipi: React.Dispatch<React.SetStateAction<string>>
  birim: string
  setBirim: React.Dispatch<React.SetStateAction<string>>
  miktar: number
  setMiktar: React.Dispatch<React.SetStateAction<number>>
  kdvOrani: number
  setKdvOrani: React.Dispatch<React.SetStateAction<number>>
  aciklama: string
  setAciklama: React.Dispatch<React.SetStateAction<string>>
  searchQuery: string
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>
  showSuggestions: boolean
  setShowSuggestions: React.Dispatch<React.SetStateAction<boolean>>
  aiLoading: boolean
  isAddModalOpen: boolean
  setIsAddModalOpen: React.Dispatch<React.SetStateAction<boolean>>
  activeTab: 'library' | 'new' | 'batch'
  setActiveTab: React.Dispatch<React.SetStateAction<'library' | 'new' | 'batch'>>
  selectedItemIds: Set<number>
  setSelectedItemIds: React.Dispatch<React.SetStateAction<Set<number>>>
  itemMiktarlar: Record<number, number>
  setItemMiktarlar: React.Dispatch<React.SetStateAction<Record<number, number>>>
  libSearchQuery: string
  setLibSearchQuery: React.Dispatch<React.SetStateAction<string>>
  editingId: number | null
  setEditingId: React.Dispatch<React.SetStateAction<number | null>>
  editKalemAdi: string
  setEditKalemAdi: React.Dispatch<React.SetStateAction<string>>
  editAciklama: string
  setEditAciklama: React.Dispatch<React.SetStateAction<string>>
  editMiktar: number
  setEditMiktar: React.Dispatch<React.SetStateAction<number>>
  editBirim: string
  setEditBirim: React.Dispatch<React.SetStateAction<string>>
  editKdv: number
  setEditKdv: React.Dispatch<React.SetStateAction<number>>
  isExcelMode: boolean
  setIsExcelMode: React.Dispatch<React.SetStateAction<boolean>>
  hasSnapshots: boolean
  snapshotCount: number
  snapshotDocuments: DossierDocumentSnapshotStatus[]
  activeQuoteCount: number
  recentChangeNotice: RecentChangeNotice | null
  dismissChangeNotice: () => void
  notifyAfterImpactedChange: (operationLabel: string, impact: ItemChangeImpactResult) => void
  handleMoveItem: (fromIndex: number, toIndex: number) => Promise<void>
  handleReorderItems: (newItems: any[]) => Promise<void>
  handleSyncItemFromLibrary: (item: any) => Promise<boolean>
  handleSaveAllExcelRows: (updatedRows: any[]) => Promise<boolean>
  handleAiAçiklama: () => Promise<void>
  handleSelectSuggestion: (item: any) => void
  handleAddItem: (e: React.FormEvent) => Promise<void>
  handleDeleteItem: (id: number) => Promise<void>
  handleStartEdit: (item: any) => void
  handleSaveEdit: (id: number) => Promise<void>
  handleAddSelected: () => Promise<void>
  handleBatchInsertItems: (
    commonData: {
      tipi: string
      okas_kodu?: string
      tasinir_kodu_prefix?: string
      kdv_orani: number
      birim: string
    },
    rows: Array<{
      id: string
      kalem_adi: string
      miktar: number
      birim?: string
      tasinir_kodu?: string
      okas_kodu?: string
      kdv_orani?: number
      aciklama?: string
    }>
  ) => Promise<boolean>
  handleCheckKatalogDiffs: (targetItem?: any) => Promise<any[]>
  handleApplyKatalogUpdates: (selectedDiffs: any[]) => Promise<void>
  filteredSuggestions: any[]
  loadData: () => Promise<void>
}

export function useMalzemeListesi(
  activeDosyaId: number | null,
  activeDosya?: any
): UseMalzemeListesiReturn {
  const isYapim =
    activeDosya?.tur === 'yapim_isi' ||
    activeDosya?.tur === 'yapim' ||
    activeDosya?.ihale_tipi === 'Hakediş'
  const isHizmet = activeDosya?.tur === 'hizmet'
  const defaultTipi = isYapim ? 'Yapım' : isHizmet ? 'Hizmet' : 'Mal'

  const [items, setItems] = useState<any[]>([])
  const [units, setUnits] = useState<any[]>([])
  const [libraryItems, setLibraryItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // Form states
  const [kalemAdi, setKalemAdi] = useState('')
  const [tasinirKodu, setTasinirKodu] = useState('')
  const [okasKodu, setOkasKodu] = useState('')
  const [tipi, setTipi] = useState(defaultTipi)
  const [birim, setBirim] = useState(isYapim ? 'm²' : 'Adet')
  const [miktar, setMiktar] = useState(1)
  const [kdvOrani, setKdvOrani] = useState(20)
  const [aciklama, setAciklama] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'library' | 'new' | 'batch'>('library')
  const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(new Set())
  const [itemMiktarlar, setItemMiktarlar] = useState<Record<number, number>>({})
  const [libSearchQuery, setLibSearchQuery] = useState('')

  // Edit states
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editKalemAdi, setEditKalemAdi] = useState('')
  const [editAciklama, setEditAciklama] = useState('')
  const [editMiktar, setEditMiktar] = useState(1)
  const [editBirim, setEditBirim] = useState('')
  const [editKdv, setEditKdv] = useState(20)

  // Excel / Hızlı Düzenleme Modu & Belge Snapshot Durumu
  const [isExcelMode, setIsExcelMode] = useState(false)
  const [hasSnapshots, setHasSnapshots] = useState(false)
  const [snapshotCount, setSnapshotCount] = useState(0)
  const [snapshotDocuments, setSnapshotDocuments] = useState<DossierDocumentSnapshotStatus[]>(() =>
    buildDossierDocumentStatuses([])
  )
  const [activeQuoteCount, setActiveQuoteCount] = useState(0)
  const [recentChangeNotice, setRecentChangeNotice] = useState<RecentChangeNotice | null>(null)

  const dismissChangeNotice = (): void => setRecentChangeNotice(null)

  const notifyAfterImpactedChange = (
    operationLabel: string,
    impact: ItemChangeImpactResult
  ): void => {
    if (!impact.shouldWarn) return
    setRecentChangeNotice({
      operationLabel,
      detail: impact.noticeSummary,
      affectedDocuments: impact.affectedDocuments,
      affectsQuotes: impact.affectsQuotes,
      quoteCount: impact.quoteCount,
      timestamp: Date.now()
    })
  }

  // Dosya türü değiştiğinde tipi ve birim varsayılanlarını güncelle
  useEffect(() => {
    setTipi(defaultTipi)
    if (isYapim) {
      setBirim('m²')
    } else {
      setBirim('Adet')
    }
  }, [activeDosyaId, activeDosya?.tur])

  const activeDosyaIdRef = useRef<number | null>(activeDosyaId)
  activeDosyaIdRef.current = activeDosyaId

  const loadData = async (): Promise<void> => {
    if (!isValidDosyaId(activeDosyaId)) {
      setItems([])
      setHasSnapshots(false)
      setSnapshotCount(0)
      setSnapshotDocuments(buildDossierDocumentStatuses([]))
      setActiveQuoteCount(0)
      setRecentChangeNotice(null)
      setLoading(false)
      return
    }

    const currentTargetId = activeDosyaId
    setLoading(true)
    try {
      if (useSettingsStore.getState().autoAddItemsToLibrary) {
        syncAllDossierItemsToLibrary(false).catch(() => 0)
      }
      const { items: loadedItems, units: loadedUnits, libraryItems: loadedLib, snapRows, quoteCount } =
        await fetchMalzemeListesiBundle(currentTargetId)

      const builtDocs = buildDossierDocumentStatuses(snapRows)
      const snapCnt = snapRows.length

      // Yarış durumu koruması: Asenkron sorgu tamamlandığında dosya değiştiyse önceki dosyanın verisiyle state'i ezme
      if (activeDosyaIdRef.current !== currentTargetId) {
        return
      }

      setHasSnapshots(snapCnt > 0)
      setSnapshotCount(snapCnt)
      setSnapshotDocuments(builtDocs)
      setActiveQuoteCount(quoteCount)

      setItems(loadedItems)
      setUnits(loadedUnits)
      setLibraryItems(loadedLib)
    } catch (err) {
      console.error('Malzeme listesi yüklenirken hata:', err)
      if (activeDosyaIdRef.current === currentTargetId) {
        setItems([])
        setHasSnapshots(false)
        setSnapshotCount(0)
        setSnapshotDocuments(buildDossierDocumentStatuses([]))
        setActiveQuoteCount(0)
      }
    } finally {
      if (activeDosyaIdRef.current === currentTargetId) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    activeDosyaIdRef.current = activeDosyaId
    setRecentChangeNotice(null)
    if (!isValidDosyaId(activeDosyaId)) {
      setItems([])
      setHasSnapshots(false)
      setSnapshotCount(0)
      setSnapshotDocuments(buildDossierDocumentStatuses([]))
      setActiveQuoteCount(0)
      setLoading(false)
      return
    }
    loadData()
  }, [activeDosyaId])

  useAppEventListener(['items:changed', 'dossier:updated', 'documents:changed', 'bids:changed'], (e) => {
    if (!isValidDosyaId(activeDosyaId)) return
    const eventDosyaId = e.payload?.dosyaId
    if (eventDosyaId == null || eventDosyaId === activeDosyaId) {
      loadData()
    }
  })

  const handleAiAçiklama = async (): Promise<void> => {
    const name = kalemAdi.trim() || searchQuery.trim()
    if (!name) return
    setAiLoading(true)
    try {
      let prompt = ''
      if (isYapim) {
        prompt = `Kamu İhale Kanunu ve Çevre, Şehircilik ve İklim Değişikliği Bakanlığı standartlarına uygun bir Yapım / Küçük Onarım İşi için "${name}" imalat/poz kalemi tanımlanmaktadır. Bu imalat için resmi poz tarifi, kullanılacak malzeme standartları (TSE/CE), uygulama ve montaj esaslarını içeren kısa, net ve profesyonel bir teknik şartname/imalat tarifi metni yazar mısın? Sadece metni döndür.`
      } else if (isHizmet) {
        prompt = `Kamu İhale Kanunu ve Hizmet İşleri Genel Şartnamesi uyarınca bir kamu kurumunda "${name}" hizmeti alımı yapılacaktır. Bu hizmetin kapsamını, periyodik çalışma şartlarını, personel/araç yeterliliklerini ve teslimat esaslarını belirten kısa ve öz profesyonel bir teknik şartname metni yazar mısın? Sadece metni ver.`
      } else {
        prompt = `Bir kamu ihalesinde "${name}" malzemesi/ürünü alınacaktır. Bu alım için teknik şartnameye yazılabilecek, genel teknik standartları belirten, ürünün özelliklerini açıklayan kısa ve öz profesyonel bir metin yazar mısın? Sadece metni ver, başına sonuna bir şey ekleme.`
      }

      const res = await (window as any).electron.ipcRenderer.invoke('ai:generate', {
        prompt
      })
      if (res.success && res.data) {
        setAciklama(res.data)
      } else {
        await dialogs.alert({
          message: 'AI hatası: ' + (res.error || 'Bilinmeyen hata'),
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({ message: 'AI Hatası: ' + err.message, variant: 'danger' })
    } finally {
      setAiLoading(false)
    }
  }

  const handleSelectSuggestion = (item: any): void => {
    setKalemAdi(item.kalem_adi)
    setTasinirKodu(item.tasinir_kodu || '')
    setOkasKodu(item.okas_kodu || '')
    setTipi(item.tipi || 'Mal')
    setBirim(item.birim || 'Adet')
    setKdvOrani(item.kdv_orani || 20)
    setSearchQuery(item.kalem_adi)
    setShowSuggestions(false)
  }

  const handleAddItem = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!isValidDosyaId(activeDosyaId)) {
      await dialogs.alert({
        message: 'Hata: Kalem eklemek için geçerli bir dosya seçilmiş veya kaydedilmiş olmalıdır.',
        variant: 'danger'
      })
      return
    }

    const nameToUse = kalemAdi.trim() || searchQuery.trim()
    if (!nameToUse) return

    try {
      const { autoAddItemsToLibrary } = useSettingsStore.getState()
      const ok = await insertDossierItem({
        dosyaId: activeDosyaId,
        kalemAdi: nameToUse,
        tipi,
        birim,
        miktar,
        kdvOrani,
        tasinirKodu,
        okasKodu,
        aciklama,
        autoAddToLibrary: autoAddItemsToLibrary
      })
      if (ok) {
        setKalemAdi('')
        setSearchQuery('')
        setTasinirKodu('')
        setOkasKodu('')
        setTipi('Mal')
        setBirim('Adet')
        setMiktar(1)
        setKdvOrani(20)
        setAciklama('')
        setIsAddModalOpen(false)
        await loadData()
        emitAppEvent('items:changed', { dosyaId: activeDosyaId })
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      } else {
        await dialogs.alert({
          message: 'Kalem eklenirken veritabanı hatası oluştu.',
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Kalem eklenirken hata: ' + err.message,
        variant: 'danger'
      })
    }
  }

  const handleDeleteItem = async (id: number): Promise<void> => {
    if (!isValidDosyaId(activeDosyaId)) {
      await dialogs.alert({
        message: 'Hata: Kalem silmek için geçerli bir dosya seçilmiş olmalıdır.',
        variant: 'danger'
      })
      return
    }
    const targetItem = items.find((it) => it.id === id)
    const impact = evaluateItemChangeImpact({
      operation: 'delete',
      changeSummary: targetItem?.kalem_adi
        ? `"${targetItem.kalem_adi}" kalemi silinecek`
        : 'Seçili ihtiyaç kalemi silinecek',
      snapshotDocuments,
      activeQuoteCount,
      settings: useSettingsStore.getState().itemChangeAlertSettings
    })

    if (impact.shouldWarn) {
      if (!(await dialogs.confirm({ message: impact.confirmMessage, variant: 'danger' }))) return
    } else if (
      !(await dialogs.confirm({
        message: 'Bu kalemi silmek istediğinize emin misiniz?',
        variant: 'danger'
      }))
    ) {
      return
    }

    try {
      // İlgili kalem ve teklifleri Main DI + IPC üzerinden atomik olarak silinir
      const ok = await deleteDossierItem(activeDosyaId, id)
      if (ok) {
        notifyAfterImpactedChange('Kalem Silme', impact)
        await loadData()
        emitAppEvent('items:changed', { dosyaId: activeDosyaId })
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      }
    } catch (err: any) {
      await dialogs.alert({ message: err.message, variant: 'danger' })
    }
  }

  const handleStartEdit = (item: any): void => {
    setEditingId(item.id)
    setEditKalemAdi(item.kalem_adi || '')
    setEditAciklama(item.aciklama || '')
    setEditMiktar(item.miktar || 1)
    setEditBirim(item.birim || 'Adet')
    setEditKdv(item.kdv_orani ?? 20)
  }

  const handleSaveEdit = async (id: number): Promise<void> => {
    if (!isValidDosyaId(activeDosyaId)) {
      await dialogs.alert({
        message: 'Hata: Kalem düzenlemek için geçerli bir dosya seçilmiş olmalıdır.',
        variant: 'danger'
      })
      return
    }

    const trimmedName = editKalemAdi.trim()
    if (!trimmedName) {
      await dialogs.alert({
        message: 'Malzeme / Kalem adı boş bırakılamaz.',
        variant: 'warning'
      })
      return
    }

    const currentItem = items.find((it) => it.id === id)
    const editedFieldLabels = describeEditedFields(currentItem, {
      kalem_adi: trimmedName,
      aciklama: editAciklama.trim() || null,
      miktar: editMiktar,
      birim: editBirim,
      kdv_orani: editKdv
    })

    const impact =
      editedFieldLabels.length > 0
        ? evaluateItemChangeImpact({
            operation: 'edit',
            changeSummary: editedFieldLabels.join(', '),
            snapshotDocuments,
            activeQuoteCount,
            settings: useSettingsStore.getState().itemChangeAlertSettings
          })
        : {
            shouldWarn: false,
            severity: 'none' as const,
            affectedDocuments: [],
            affectsQuotes: false,
            quoteCount: 0,
            confirmMessage: '',
            noticeSummary: ''
          }

    if (impact.shouldWarn) {
      const confirmed = await dialogs.confirm({
        message: impact.confirmMessage,
        variant: 'warning'
      })
      if (!confirmed) return
    }

    try {
      const ok = await updateDossierItem(activeDosyaId, id, {
        kalem_adi: trimmedName,
        aciklama: editAciklama.trim() || null,
        miktar: editMiktar,
        birim: editBirim,
        kdv_orani: editKdv
      })
      if (ok) {
        setEditingId(null)
        await recalculateDossierTotals({ dosyaId: activeDosyaId })
        notifyAfterImpactedChange('Kalem Düzenleme', impact)
        await loadData()
        emitAppEvent('items:changed', { dosyaId: activeDosyaId })
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      } else {
        await dialogs.alert({
          message: 'Kalem kaydedilirken hata: Güncellenecek kayıt bulunamadı.',
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Kalem kaydedilirken hata: ' + (err?.message || 'Bilinmeyen hata'),
        variant: 'danger'
      })
    }
  }

  const handleMoveItem = async (fromIndex: number, toIndex: number): Promise<void> => {
    if (!isValidDosyaId(activeDosyaId)) return
    if (fromIndex < 0 || fromIndex >= items.length || toIndex < 0 || toIndex >= items.length) return
    if (fromIndex === toIndex) return

    const reordered = [...items]
    const [moved] = reordered.splice(fromIndex, 1)
    reordered.splice(toIndex, 0, moved)
    await handleReorderItems(reordered)
  }

  const handleReorderItems = async (newItems: any[]): Promise<void> => {
    if (!isValidDosyaId(activeDosyaId)) return
    setItems(newItems)
    try {
      const orderedIds = newItems.map((item) => Number(item.id)).filter((id) => Number.isFinite(id) && id > 0)
      await reorderDossierItems(activeDosyaId, orderedIds)
      emitAppEvent('items:changed', { dosyaId: activeDosyaId })
    } catch (err) {
      console.error('Sıralama güncellenirken hata:', err)
      await loadData()
    }
  }

  const handleSyncItemFromLibrary = async (item: any): Promise<boolean> => {
    if (!isValidDosyaId(activeDosyaId)) return false
    try {
      let targetLibItem: any = null
      if (item.tasinir_kodu) {
        targetLibItem = libraryItems.find(
          (lib) => lib.tasinir_kodu && lib.tasinir_kodu.trim() === item.tasinir_kodu.trim()
        )
      }
      if (!targetLibItem && item.kalem_adi) {
        targetLibItem = libraryItems.find(
          (lib) =>
            lib.kalem_adi &&
            lib.kalem_adi.trim().toLowerCase() === item.kalem_adi.trim().toLowerCase()
        )
      }

      if (!targetLibItem) {
        await dialogs.alert({
          message: 'Kütüphanede (TANIM_Kalem) bu kaleme karşılık gelen kayıt bulunamadı.',
          variant: 'warning'
        })
        return false
      }

      const impact = evaluateItemChangeImpact({
        operation: 'catalog-sync',
        changeSummary: `"${item.kalem_adi}" → "${targetLibItem.kalem_adi}" kütüphane verisi ile güncellenecek`,
        snapshotDocuments,
        activeQuoteCount,
        settings: useSettingsStore.getState().itemChangeAlertSettings
      })

      const syncPrompt =
        `Kütüphaneden Senkronizasyon:\n\n` +
        `Kütüphane Adı: ${targetLibItem.kalem_adi}\n` +
        `Birim: ${targetLibItem.birim || item.birim}\n` +
        `Taşınır Kodu: ${targetLibItem.tasinir_kodu || item.tasinir_kodu || '-'}\n` +
        `OKAS: ${targetLibItem.okas_kodu || item.okas_kodu || '-'}\n\n` +
        (impact.shouldWarn
          ? `${impact.confirmMessage}`
          : `Bu dosyadaki kalemi kütüphanedeki standart bilgilerle güncellemek istiyor musunuz?`)

      const confirmed = await dialogs.confirm({ message: syncPrompt, variant: 'warning' })
      if (!confirmed) return false

      await updateDossierItem(activeDosyaId, item.id, {
        kalem_adi: targetLibItem.kalem_adi,
        tasinir_kodu: targetLibItem.tasinir_kodu || item.tasinir_kodu || null,
        okas_kodu: targetLibItem.okas_kodu || item.okas_kodu || null,
        birim: targetLibItem.birim || item.birim,
        tipi: targetLibItem.tipi || item.tipi,
        kdv_orani: targetLibItem.kdv_orani ?? item.kdv_orani
      })

      notifyAfterImpactedChange('Katalog Senkronizasyonu', impact)
      await loadData()
      emitAppEvent('items:changed', { dosyaId: activeDosyaId })
      emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      return true
    } catch (err: any) {
      await dialogs.alert({
        message: 'Kütüphane senkronizasyon hatası: ' + err.message,
        variant: 'danger'
      })
      return false
    }
  }

  const handleSaveAllExcelRows = async (updatedRows: any[]): Promise<boolean> => {
    if (!isValidDosyaId(activeDosyaId)) return false
    try {
      const changedCount = updatedRows.filter((row, idx) => {
        const prev = items.find((it) => it.id === row.id)
        if (!prev) return true
        return (
          Number(prev.sira_no ?? idx + 1) !== idx + 1 ||
          String(prev.kalem_adi || '').trim() !== String(row.kalem_adi || '').trim() ||
          String(prev.aciklama || '').trim() !== String(row.aciklama || '').trim() ||
          Number(prev.miktar ?? 0) !== (Number(row.miktar) > 0 ? Number(row.miktar) : 1) ||
          String(prev.birim || '') !== String(row.birim || 'Adet') ||
          Number(prev.kdv_orani ?? 20) !== (row.kdv_orani !== undefined ? Number(row.kdv_orani) : 20) ||
          String(prev.tasinir_kodu || '').trim() !== String(row.tasinir_kodu || '').trim() ||
          String(prev.okas_kodu || '').trim() !== String(row.okas_kodu || '').trim()
        )
      }).length

      const impact =
        changedCount > 0
          ? evaluateItemChangeImpact({
              operation: 'excel-save',
              changeSummary: `Hızlı tablo düzenlemesiyle ${changedCount} kalem güncellenecek`,
              snapshotDocuments,
              activeQuoteCount,
              settings: useSettingsStore.getState().itemChangeAlertSettings
            })
          : {
              shouldWarn: false,
              severity: 'none' as const,
              affectedDocuments: [],
              affectsQuotes: false,
              quoteCount: 0,
              confirmMessage: '',
              noticeSummary: ''
            }

      if (
        impact.shouldWarn &&
        !(await dialogs.confirm({ message: impact.confirmMessage, variant: 'warning' }))
      ) {
        return false
      }

      const queries = updatedRows.map((row, idx) => ({
        sql: `UPDATE DATA_TeminKalem SET 
          sira_no = ?, 
          kalem_adi = ?, 
          aciklama = ?, 
          miktar = ?, 
          birim = ?, 
          kdv_orani = ?, 
          tasinir_kodu = ?, 
          okas_kodu = ?, 
          tipi = ?,
          updated_at = CURRENT_TIMESTAMP 
        WHERE id = ? AND temin_dosya_id = ?`,
        params: [
          idx + 1,
          row.kalem_adi?.trim() || 'İsimsiz Kalem',
          row.aciklama?.trim() || null,
          Number(row.miktar) > 0 ? Number(row.miktar) : 1,
          row.birim || 'Adet',
          row.kdv_orani !== undefined ? Number(row.kdv_orani) : 20,
          row.tasinir_kodu?.trim() || null,
          row.okas_kodu?.trim() || null,
          row.tipi || 'Mal',
          row.id,
          activeDosyaId
        ]
      }))
      const res = await (window as any).electron.ipcRenderer.invoke('db:transaction', queries)
      if (res?.success) {
        await recalculateDossierTotals({ dosyaId: activeDosyaId })
        notifyAfterImpactedChange('Hızlı Tablo Düzenleme', impact)
        await loadData()
        emitAppEvent('items:changed', { dosyaId: activeDosyaId })
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
        return true
      } else {
        await dialogs.alert({
          message: 'Kaydetme hatası: ' + (res?.error || 'Bilinmeyen hata'),
          variant: 'danger'
        })
        return false
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Toplu kaydetme hatası: ' + err.message,
        variant: 'danger'
      })
      return false
    }
  }

  const handleAddSelected = async (): Promise<void> => {
    if (!isValidDosyaId(activeDosyaId)) {
      await dialogs.alert({
        message: 'Hata: Kalem eklemek için geçerli bir dosya seçilmiş veya kaydedilmiş olmalıdır.',
        variant: 'danger'
      })
      return
    }
    const ids = Array.from(selectedItemIds)
    if (ids.length === 0) return
    try {
      const queries: { sql: string; params: any[] }[] = []
      for (const id of ids) {
        const libItem = libraryItems.find((l) => l.id === id)
        if (!libItem) continue
        const mkt = itemMiktarlar[id] ?? 1
        queries.push({
          sql: `INSERT INTO DATA_TeminKalem
           (temin_dosya_id, tasinir_kodu, okas_kodu, kalem_adi, tipi, birim, miktar, kdv_orani)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          params: [
            activeDosyaId,
            libItem.tasinir_kodu || null,
            libItem.okas_kodu || null,
            libItem.kalem_adi,
            libItem.tipi,
            libItem.birim,
            mkt,
            libItem.kdv_orani
          ]
        })
      }

      if (queries.length === 0) return

      const txRes = await (window as any).electron.ipcRenderer.invoke('db:transaction', queries)
      if (!txRes?.success) {
        await dialogs.alert({
          message:
            'Kalemler eklenirken veritabanı hatası oluştu: ' + (txRes?.error || 'Bilinmeyen hata'),
          variant: 'danger'
        })
        return
      }

      setSelectedItemIds(new Set())
      setItemMiktarlar({})
      setLibSearchQuery('')
      setIsAddModalOpen(false)
      await loadData()
      emitAppEvent('items:changed', { dosyaId: activeDosyaId })
      emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
    } catch (err: any) {
      await dialogs.alert({ message: 'Eklenirken hata: ' + err.message, variant: 'danger' })
    }
  }

  const handleBatchInsertItems = async (
    commonData: {
      tipi: string
      okas_kodu?: string
      tasinir_kodu_prefix?: string
      kdv_orani: number
      birim: string
    },
    rows: Array<{
      id: string
      kalem_adi: string
      miktar: number
      birim?: string
      tasinir_kodu?: string
      okas_kodu?: string
      kdv_orani?: number
      aciklama?: string
    }>
  ): Promise<boolean> => {
    if (!isValidDosyaId(activeDosyaId)) {
      await dialogs.alert({
        message: 'Hata: Kalem eklemek için geçerli bir dosya seçilmiş veya kaydedilmiş olmalıdır.',
        variant: 'danger'
      })
      return false
    }

    const validRows = rows.filter((r) => r.kalem_adi && r.kalem_adi.trim().length > 0)
    if (validRows.length === 0) return false

    try {
      const { autoAddItemsToLibrary } = useSettingsStore.getState()
      const ok = await batchInsertDossierItems(
        validRows,
        commonData,
        activeDosyaId,
        autoAddItemsToLibrary
      )
      if (!ok) {
        await dialogs.alert({
          message: 'Toplu ekleme sırasında veritabanı hatası oluştu.',
          variant: 'danger'
        })
        return false
      }

      await loadData()
      if (activeDosyaId) {
        emitAppEvent('items:changed', { dosyaId: activeDosyaId })
        emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      }
      setIsAddModalOpen(false)
      return true
    } catch (err: any) {
      console.error('Batch insert error:', err)
      await dialogs.alert({
        message: 'Toplu ekleme sırasında hata oluştu: ' + err.message,
        variant: 'danger'
      })
      return false
    }
  }

  // Kütüphane / Katalog ile dosya kalemlerini karşılaştırıp Diff çıkaran fonksiyon
  const handleCheckKatalogDiffs = async (targetItem?: any): Promise<any[]> => {
    if (!activeDosyaId) return []
    try {
      // 1. Kütüphanedeki tüm TANIM_Kalem kayıtlarını çek
      const resLib = await (window as any).electron.ipcRenderer.invoke(
        'db:query',
        'SELECT * FROM TANIM_Kalem WHERE aktif_mi = 1'
      )
      const libData: any[] = resLib.success ? resLib.data || [] : []

      // 2. Varsa TANIM_Poz kayıtlarını da çek (özellikle Yapım işleri için)
      let pozData: any[] = []
      try {
        const resPoz = await (window as any).electron.ipcRenderer.invoke(
          'db:query',
          'SELECT * FROM TANIM_Poz WHERE aktif_mi = 1'
        )
        if (resPoz.success) pozData = resPoz.data || []
      } catch {
        // TANIM_Poz tablosu yoksa devam et
      }

      // 3. Karşılaştırılacak kalemler (tekil veya tüm liste)
      const targetItems = targetItem ? [targetItem] : items
      const diffResults: any[] = []

      for (const dosyaKalem of targetItems) {
        // Eşleşen kütüphane kaydı ara:
        // 1. barkod_id üzerinden
        let matchedLib = libData.find(
          (l) => l.barkod_id && dosyaKalem.barkod_id && l.barkod_id === dosyaKalem.barkod_id
        )

        // 2. poz_no üzerinden (yapım işi ise)
        if (!matchedLib && dosyaKalem.poz_no) {
          matchedLib =
            libData.find((l) => l.poz_no && l.poz_no.trim() === dosyaKalem.poz_no.trim()) ||
            pozData.find(
              (p) => (p.poz_no || p.kod) && (p.poz_no || p.kod).trim() === dosyaKalem.poz_no.trim()
            )
        }

        // 3. tasinir_kodu + kalem_adi üzerinden
        if (!matchedLib && dosyaKalem.tasinir_kodu) {
          matchedLib = libData.find(
            (l) =>
              l.tasinir_kodu &&
              l.tasinir_kodu.trim() === dosyaKalem.tasinir_kodu.trim() &&
              l.kalem_adi?.trim().toLowerCase() === dosyaKalem.kalem_adi?.trim().toLowerCase()
          )
        }

        // 4. Sadece kalem_adi üzerinden tam eşleşme
        if (!matchedLib && dosyaKalem.kalem_adi) {
          matchedLib = libData.find(
            (l) => l.kalem_adi?.trim().toLowerCase() === dosyaKalem.kalem_adi?.trim().toLowerCase()
          )
        }

        // 5. Sadece tasinir_kodu üzerinden eşleşme (eğer varsa)
        if (!matchedLib && dosyaKalem.tasinir_kodu && dosyaKalem.tasinir_kodu.length > 5) {
          matchedLib = libData.find(
            (l) => l.tasinir_kodu && l.tasinir_kodu.trim() === dosyaKalem.tasinir_kodu.trim()
          )
        }

        // Eğer eşleşen bir kütüphane kaydı bulunduysa alanları karşılaştır
        if (matchedLib) {
          const newName =
            matchedLib.kalem_adi || matchedLib.ad || matchedLib.tanim || dosyaKalem.kalem_adi
          const newBirim = matchedLib.birim || matchedLib.olcu_birimi || dosyaKalem.birim
          const newTasinir = matchedLib.tasinir_kodu || dosyaKalem.tasinir_kodu || ''
          const newOkas = matchedLib.okas_kodu || dosyaKalem.okas_kodu || ''
          const newKdv =
            matchedLib.kdv_orani !== undefined && matchedLib.kdv_orani !== null
              ? Number(matchedLib.kdv_orani)
              : dosyaKalem.kdv_orani
          const newTipi = matchedLib.tipi || dosyaKalem.tipi || 'Mal'
          const newAciklama =
            matchedLib.ozelligi ||
            matchedLib.aciklama ||
            matchedLib.notlar ||
            matchedLib.poz_tanimi ||
            dosyaKalem.aciklama ||
            ''
          const newPozNo = matchedLib.poz_no || matchedLib.kod || dosyaKalem.poz_no || ''
          const newPozTanimi =
            matchedLib.poz_tanimi || matchedLib.tanim || dosyaKalem.poz_tanimi || ''

          const fields = [
            {
              fieldName: 'kalem_adi',
              fieldLabel: 'Kalem / İş Adı',
              oldValue: dosyaKalem.kalem_adi || '',
              newValue: newName || '',
              isChanged: (dosyaKalem.kalem_adi || '').trim() !== (newName || '').trim()
            },
            {
              fieldName: 'birim',
              fieldLabel: 'Ölçü Birimi',
              oldValue: dosyaKalem.birim || '',
              newValue: newBirim || '',
              isChanged:
                (dosyaKalem.birim || '').trim().toLowerCase() !==
                (newBirim || '').trim().toLowerCase()
            },
            {
              fieldName: 'tasinir_kodu',
              fieldLabel: 'Taşınır Kodu',
              oldValue: dosyaKalem.tasinir_kodu || '',
              newValue: newTasinir || '',
              isChanged: (dosyaKalem.tasinir_kodu || '').trim() !== (newTasinir || '').trim()
            },
            {
              fieldName: 'okas_kodu',
              fieldLabel: 'OKAS Kodu',
              oldValue: dosyaKalem.okas_kodu || '',
              newValue: newOkas || '',
              isChanged: (dosyaKalem.okas_kodu || '').trim() !== (newOkas || '').trim()
            },
            {
              fieldName: 'kdv_orani',
              fieldLabel: 'KDV Oranı (%)',
              oldValue: dosyaKalem.kdv_orani !== undefined ? `%${dosyaKalem.kdv_orani}` : '',
              newValue: newKdv !== undefined ? `%${newKdv}` : '',
              isChanged: Number(dosyaKalem.kdv_orani) !== Number(newKdv)
            },
            {
              fieldName: 'tipi',
              fieldLabel: 'Alım Türü',
              oldValue: dosyaKalem.tipi || '',
              newValue: newTipi || '',
              isChanged:
                (dosyaKalem.tipi || '').trim().toLowerCase() !==
                (newTipi || '').trim().toLowerCase()
            },
            {
              fieldName: 'aciklama',
              fieldLabel: 'Teknik Açıklama / Özellik',
              oldValue: dosyaKalem.aciklama || '',
              newValue: newAciklama || '',
              isChanged:
                Boolean(newAciklama) &&
                (dosyaKalem.aciklama || '').trim() !== (newAciklama || '').trim()
            },
            {
              fieldName: 'poz_no',
              fieldLabel: 'Poz No',
              oldValue: dosyaKalem.poz_no || '',
              newValue: newPozNo || '',
              isChanged:
                Boolean(newPozNo) && (dosyaKalem.poz_no || '').trim() !== (newPozNo || '').trim()
            }
          ]

          const hasChanges = fields.some((f) => f.isChanged)

          diffResults.push({
            teminKalemId: dosyaKalem.id,
            katalogId: matchedLib.id,
            kalemAdi: dosyaKalem.kalem_adi,
            eskiKalem: dosyaKalem,
            yeniKatalogVerisi: {
              ...matchedLib,
              kalem_adi: newName,
              birim: newBirim,
              tasinir_kodu: newTasinir,
              okas_kodu: newOkas,
              kdv_orani: newKdv,
              tipi: newTipi,
              aciklama: newAciklama,
              poz_no: newPozNo,
              poz_tanimi: newPozTanimi
            },
            fields,
            hasChanges
          })
        }
      }

      return diffResults
    } catch (err: any) {
      console.error('Katalog diff hatası:', err)
      await dialogs.alert({
        message: 'Katalog karşılaştırması sırasında hata oluştu: ' + err.message,
        variant: 'danger'
      })
      return []
    }
  }

  // Seçilen güncellemeleri dosyadaki DATA_TeminKalem kayıtlarına uygula
  const handleApplyKatalogUpdates = async (selectedDiffs: any[]): Promise<void> => {
    if (!activeDosyaId || selectedDiffs.length === 0) return
    const impact = evaluateItemChangeImpact({
      operation: 'catalog-sync',
      changeSummary: `${selectedDiffs.length} adet kalem katalog verisiyle güncellenecek`,
      snapshotDocuments,
      activeQuoteCount,
      settings: useSettingsStore.getState().itemChangeAlertSettings
    })
    if (
      impact.shouldWarn &&
      !(await dialogs.confirm({ message: impact.confirmMessage, variant: 'warning' }))
    )
      return
    try {
      for (const diff of selectedDiffs) {
        const yeni = diff.yeniKatalogVerisi
        if (!yeni) continue

        await (window as any).electron.ipcRenderer.invoke(
          'db:run',
          `UPDATE DATA_TeminKalem SET
            kalem_adi = COALESCE(?, kalem_adi),
            birim = COALESCE(?, birim),
            tasinir_kodu = ?,
            okas_kodu = ?,
            kdv_orani = COALESCE(?, kdv_orani),
            tipi = COALESCE(?, tipi),
            aciklama = COALESCE(?, aciklama),
            poz_no = COALESCE(?, poz_no),
            poz_tanimi = COALESCE(?, poz_tanimi),
            updated_at = CURRENT_TIMESTAMP
           WHERE id = ? AND temin_dosya_id = ?`,
          [
            yeni.kalem_adi,
            yeni.birim,
            yeni.tasinir_kodu || null,
            yeni.okas_kodu || null,
            yeni.kdv_orani,
            yeni.tipi,
            yeni.aciklama || null,
            yeni.poz_no || null,
            yeni.poz_tanimi || null,
            diff.teminKalemId,
            activeDosyaId
          ]
        )
      }

      notifyAfterImpactedChange('Katalog Senkronizasyonu', impact)
      await loadData()
      emitAppEvent('items:changed', { dosyaId: activeDosyaId })
      emitAppEvent('dossier:updated', { dosyaId: activeDosyaId })
      await dialogs.alert({
        message: `Seçilen ${selectedDiffs.length} adet kalem kütüphanedeki güncel verilerle başarıyla eşitlendi.`,
        variant: 'success'
      })
    } catch (err: any) {
      console.error('Katalog güncelleme hatası:', err)
      throw err
    }
  }

  const filteredSuggestions = searchQuery.trim()
    ? libraryItems
        .filter((item) => item.kalem_adi.toLowerCase().includes(searchQuery.toLowerCase()))
        .slice(0, 5)
    : []

  return {
    items,
    units,
    libraryItems,
    loading,
    kalemAdi,
    setKalemAdi,
    tasinirKodu,
    setTasinirKodu,
    okasKodu,
    setOkasKodu,
    tipi,
    setTipi,
    birim,
    setBirim,
    miktar,
    setMiktar,
    kdvOrani,
    setKdvOrani,
    aciklama,
    setAciklama,
    searchQuery,
    setSearchQuery,
    showSuggestions,
    setShowSuggestions,
    aiLoading,
    isAddModalOpen,
    setIsAddModalOpen,
    activeTab,
    setActiveTab,
    selectedItemIds,
    setSelectedItemIds,
    itemMiktarlar,
    setItemMiktarlar,
    libSearchQuery,
    setLibSearchQuery,
    editingId,
    setEditingId,
    editKalemAdi,
    setEditKalemAdi,
    editAciklama,
    setEditAciklama,
    editMiktar,
    setEditMiktar,
    editBirim,
    setEditBirim,
    editKdv,
    setEditKdv,
    isExcelMode,
    setIsExcelMode,
    hasSnapshots,
    snapshotCount,
    snapshotDocuments,
    activeQuoteCount,
    recentChangeNotice,
    dismissChangeNotice,
    notifyAfterImpactedChange,
    handleMoveItem,
    handleReorderItems,
    handleSyncItemFromLibrary,
    handleSaveAllExcelRows,
    handleAiAçiklama,
    handleSelectSuggestion,
    handleAddItem,
    handleDeleteItem,
    handleStartEdit,
    handleSaveEdit,
    handleAddSelected,
    handleBatchInsertItems,
    handleCheckKatalogDiffs,
    handleApplyKatalogUpdates,
    filteredSuggestions,
    loadData
  }
}
