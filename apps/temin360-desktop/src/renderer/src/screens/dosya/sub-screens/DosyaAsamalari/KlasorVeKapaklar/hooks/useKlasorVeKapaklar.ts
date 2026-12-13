import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArchiveChecklistItem,
  DEFAULT_ARCHIVE_DOCUMENTS,
  DEFAULT_ARCHIVE_LOCATIONS,
  addArchiveChecklistItemIfMissing,
  buildMergedArchiveChecklist,
  isDossierClosedStatus,
  matchesStageCategory,
  moveArchiveChecklistItem,
  parseArchiveLocationsSetting,
  removeArchiveChecklistItem,
  toggleArchiveChecklistItem
} from '@temin360/direct-procurement-core'
import { useWorkspaceStore } from '@renderer/store/workspaceStore'
import { useDosyaAsamasiSablons } from '../../useDosyaAsamasiSablons'
import { KlasorPreviewAttachmentState } from '../components/KlasorPreviewAttachmentModal'

const INITIAL_PREVIEW_STATE: KlasorPreviewAttachmentState = {
  isOpen: false,
  title: '',
  filePath: '',
  loading: false
}

export function useKlasorVeKapaklar() {
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId)
  const sablonsContext = useDosyaAsamasiSablons()
  const { sablons, handleOpenPreviewForSablon } = sablonsContext

  const stageSablons = useMemo(
    () => sablons.filter((s) => matchesStageCategory(s, 5)),
    [sablons]
  )

  const [isDosyaClosed, setIsDosyaClosed] = useState(false)
  const [arsivLokasyon, setArsivLokasyon] = useState('')
  const [klasorNo, setKlasorNo] = useState('')
  const [rafNo, setRafNo] = useState('')
  const [isSavingKonum, setIsSavingKonum] = useState(false)
  const [konumSaveSuccess, setKonumSaveSuccess] = useState(false)

  const [globalArsivLokasyonlari, setGlobalArsivLokasyonlari] = useState<string[]>([
    ...DEFAULT_ARCHIVE_LOCATIONS
  ])
  const [checklist, setChecklist] = useState<ArchiveChecklistItem[]>([])
  const [previewAttachment, setPreviewAttachment] =
    useState<KlasorPreviewAttachmentState>(INITIAL_PREVIEW_STATE)

  const loadArchiveSettings = useCallback(async () => {
    try {
      const settings = (await window.electron.ipcRenderer.invoke(
        'db:get-settings'
      )) as Record<string, any>
      setGlobalArsivLokasyonlari(parseArchiveLocationsSetting(settings?.arsiv_lokasyonlari))
    } catch (err) {
      console.warn('[KlasorVeKapaklar] Arşiv ayarları okunamadı, varsayılanlar yüklendi:', err)
      setGlobalArsivLokasyonlari([...DEFAULT_ARCHIVE_LOCATIONS])
    }
  }, [])

  const handleAddLocationToSettings = async (newLocation: string): Promise<void> => {
    if (!newLocation.trim()) return
    const updated = Array.from(new Set([...globalArsivLokasyonlari, newLocation.trim()]))
    setGlobalArsivLokasyonlari(updated)
    try {
      await window.electron.ipcRenderer.invoke('db:save-settings', {
        arsiv_lokasyonlari: JSON.stringify(updated)
      })
    } catch (err) {
      console.error('[KlasorVeKapaklar] Yeni lokasyon ayarlara kaydedilemedi:', err)
    }
  }

  const loadDosyaArsivData = useCallback(async () => {
    if (!activeDosyaId) return

    try {
      const fileRows = (await window.electron.ipcRenderer.invoke(
        'db:query',
        'SELECT id, arsiv_lokasyon, klasor_no, raf_no, dosya_kapali_mi, durum, klasor_checklist FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
        [activeDosyaId]
      )) as any[]

      const fileData = fileRows?.[0]
      if (fileData) {
        setArsivLokasyon(fileData.arsiv_lokasyon || '')
        setKlasorNo(fileData.klasor_no || '')
        setRafNo(fileData.raf_no || '')
        setIsDosyaClosed(isDossierClosedStatus(fileData))
      }

      const attachmentRows = (await window.electron.ipcRenderer.invoke(
        'db:query',
        `SELECT id, belge_adi, sablon_kodu, dosya_yolu, veri_json, durum, created_at
         FROM DATA_TeminBelge
         WHERE temin_dosya_id = ? AND dosya_yolu IS NOT NULL AND dosya_yolu != ''
         ORDER BY id ASC`,
        [activeDosyaId]
      )) as any[]

      setChecklist(buildMergedArchiveChecklist(fileData?.klasor_checklist, attachmentRows))
    } catch (err) {
      console.error('[KlasorVeKapaklar] Veriler yüklenirken hata:', err)
    }
  }, [activeDosyaId])

  useEffect(() => {
    loadArchiveSettings()
    loadDosyaArsivData()
  }, [loadArchiveSettings, loadDosyaArsivData])

  const saveChecklistToDb = async (updatedList: ArchiveChecklistItem[]): Promise<void> => {
    if (!activeDosyaId) return
    try {
      await window.electron.ipcRenderer.invoke(
        'db:query',
        'UPDATE DATA_TeminDosyasi SET klasor_checklist = ? WHERE id = ?',
        [JSON.stringify(updatedList), activeDosyaId]
      )
    } catch (err) {
      console.error('[KlasorVeKapaklar] Checklist kaydedilemedi:', err)
    }
  }

  const updateAndPersistChecklist = (updated: ArchiveChecklistItem[]): void => {
    setChecklist(updated)
    saveChecklistToDb(updated)
  }

  const handleToggleChecklist = (id: string): void => {
    updateAndPersistChecklist(toggleArchiveChecklistItem(checklist, id))
  }

  const handleRemoveItem = (id: string): void => {
    updateAndPersistChecklist(removeArchiveChecklistItem(checklist, id))
  }

  const handleAddFromGlobal = (globalItem: { id: string; label: string }): void => {
    updateAndPersistChecklist(
      addArchiveChecklistItemIfMissing(checklist, globalItem.label, () => crypto.randomUUID())
    )
  }

  const handleAddCustomItem = (text: string): void => {
    updateAndPersistChecklist(
      addArchiveChecklistItemIfMissing(checklist, text, () => crypto.randomUUID())
    )
  }

  const handleMoveUp = (index: number): void => {
    updateAndPersistChecklist(moveArchiveChecklistItem(checklist, index, 'up'))
  }

  const handleMoveDown = (index: number): void => {
    updateAndPersistChecklist(moveArchiveChecklistItem(checklist, index, 'down'))
  }

  const handleSaveKonum = async (): Promise<void> => {
    if (!activeDosyaId) return
    try {
      setIsSavingKonum(true)
      await window.electron.ipcRenderer.invoke(
        'db:query',
        `UPDATE DATA_TeminDosyasi
         SET arsiv_lokasyon = ?, klasor_no = ?, raf_no = ?
         WHERE id = ?`,
        [arsivLokasyon, klasorNo, rafNo, activeDosyaId]
      )
      setKonumSaveSuccess(true)
      setTimeout(() => setKonumSaveSuccess(false), 3000)
    } catch (err: any) {
      console.error('[KlasorVeKapaklar] Konum kaydedilemedi:', err)
      alert(`Konum kaydedilirken hata oluştu: ${err.message || String(err)}`)
    } finally {
      setIsSavingKonum(false)
    }
  }

  const handleToggleDosyaClosed = async (): Promise<void> => {
    if (!activeDosyaId) return
    const nextState = !isDosyaClosed
    try {
      await window.electron.ipcRenderer.invoke(
        'db:query',
        `UPDATE DATA_TeminDosyasi
         SET dosya_kapali_mi = ?, durum = ?
         WHERE id = ?`,
        [nextState ? 1 : 0, nextState ? 'KAPANDI' : 'devam_ediyor', activeDosyaId]
      )
      setIsDosyaClosed(nextState)
    } catch (err: any) {
      console.error('[KlasorVeKapaklar] Dosya kapanış durumu güncellenemedi:', err)
      alert(`Dosya durumu güncellenemedi: ${err.message || String(err)}`)
    }
  }

  const handlePreviewAttachment = async (filePath: string, title: string): Promise<void> => {
    setPreviewAttachment({
      isOpen: true,
      title,
      filePath,
      loading: true,
      error: undefined
    })

    try {
      const res = await window.electron.ipcRenderer.invoke(
        'workspace:read-attachment-base64',
        filePath
      )

      if (res.success && res.data?.base64) {
        const mime = res.data.mimeType || 'application/pdf'
        setPreviewAttachment({
          isOpen: true,
          title,
          filePath,
          loading: false,
          dataUrl: `data:${mime};base64,${res.data.base64}`
        })
      } else {
        throw new Error(res.error || 'Dosya arşivden okunamadı.')
      }
    } catch (err: any) {
      setPreviewAttachment({
        isOpen: true,
        title,
        filePath,
        loading: false,
        error: `Belge önizlenemedi: ${err.message || String(err)}`
      })
    }
  }

  const handleOpenExternal = async (filePath: string): Promise<void> => {
    try {
      await window.electron.ipcRenderer.invoke('workspace:open-file', filePath)
    } catch (err: any) {
      alert(`Dosya açılamadı: ${err.message || String(err)}`)
    }
  }

  const handleCustomSablonPreview = (sablon: any, title: string): Promise<void> =>
    handleOpenPreviewForSablon(sablon, title, {
      klasorNo: klasorNo || '1',
      arsivLokasyon: arsivLokasyon || '',
      rafNo: rafNo || ''
    })

  return {
    sablonsContext,
    stageSablons,
    isDosyaClosed,
    arsivLokasyon,
    setArsivLokasyon,
    klasorNo,
    setKlasorNo,
    rafNo,
    setRafNo,
    isSavingKonum,
    konumSaveSuccess,
    globalArsivLokasyonlari,
    checklist,
    globalBelgeler: [...DEFAULT_ARCHIVE_DOCUMENTS],
    previewAttachment,
    closeAttachmentPreview: () => setPreviewAttachment(INITIAL_PREVIEW_STATE),
    handleAddLocationToSettings,
    handleToggleChecklist,
    handleRemoveItem,
    handleAddFromGlobal,
    handleAddCustomItem,
    handleMoveUp,
    handleMoveDown,
    handleSaveKonum,
    handleToggleDosyaClosed,
    handlePreviewAttachment,
    handleOpenExternal,
    handleCustomSablonPreview
  }
}
