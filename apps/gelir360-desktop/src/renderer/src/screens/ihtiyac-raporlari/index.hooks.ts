import { useEffect, useState, useMemo, useCallback } from 'react'
import { DataViewMode } from '../../components/ui/ViewToggle'
import { IhtiyacRaporu, ihtiyacRaporuService } from '../../services/ihtiyacRaporuService'
import { dbClient } from '../../services/db/dbClient'
import { useTabStore } from '../../store/tabStore'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { dialogs } from '@renderer/components/ui/alertDialogContext'
import {
  ActiveDosyaInfo,
  IhtiyacRaporlariBaglantiFilter,
  IhtiyacRaporlariScreenView,
  IhtiyacRaporlariStatusTab,
  computeIhtiyacRaporlariStats,
  parseIhtiyacRaporlariUrlParams
} from './index.utils'

export function useIhtiyacRaporlariScreen() {
  const { activeDosyaId } = useWorkspaceStore()
  const [raporlar, setRaporlar] = useState<IhtiyacRaporu[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState<IhtiyacRaporlariStatusTab>('all')
  const [baglantiFilter, setBaglantiFilter] = useState<IhtiyacRaporlariBaglantiFilter>('all')
  const [viewMode, setViewMode] = useState<DataViewMode>('list')
  const [showGuide, setShowGuide] = useState(false)

  const [filterDosyaId, setFilterDosyaId] = useState<number | null>(null)
  const [activeDosyaInfo, setActiveDosyaInfo] = useState<ActiveDosyaInfo | null>(null)

  const [currentView, setCurrentView] = useState<IhtiyacRaporlariScreenView>('list')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [selectedDetailId, setSelectedDetailId] = useState<number | null>(null)

  const [linkModalOpen, setLinkModalOpen] = useState(false)
  const [linkingRapor, setLinkingRapor] = useState<IhtiyacRaporu | null>(null)

  useEffect(() => {
    const targetId = filterDosyaId || activeDosyaId
    if (!targetId) return
    let isCurrent = true
    dbClient
      .queryFirst<ActiveDosyaInfo>(
        `SELECT id, COALESCE(temin_no, dosya_no, 'Dosya #' || id) AS dosya_no, konu, tur FROM DATA_TeminDosyasi WHERE id = ?`,
        [targetId]
      )
      .then((res) => {
        if (isCurrent) setActiveDosyaInfo(res)
      })
      .catch(() => {
        if (isCurrent) setActiveDosyaInfo(null)
      })
    return () => {
      isCurrent = false
    }
  }, [filterDosyaId, activeDosyaId])

  useEffect(() => {
    const activeTabPath = useTabStore.getState().activeTabPath
    if (!activeTabPath) return

    if (currentView === 'editor') {
      const label = editingId ? 'İhtiyaç Raporu Düzenle' : 'Yeni İhtiyaç Raporu'
      useTabStore.getState().updateTabLabel(activeTabPath, label)
    } else if (currentView === 'detail') {
      const rapor = raporlar.find((r) => r.id === selectedDetailId)
      const label = rapor ? `Rapor: ${rapor.rapor_no}` : 'İhtiyaç Raporu Detayı'
      useTabStore.getState().updateTabLabel(activeTabPath, label)
    } else if (filterDosyaId) {
      useTabStore
        .getState()
        .updateTabLabel(activeTabPath, `İhtiyaç Raporları (Dosya #${filterDosyaId})`)
    } else {
      useTabStore.getState().updateTabLabel(activeTabPath, 'İhtiyaç Raporları (Havuz)')
    }
  }, [currentView, editingId, selectedDetailId, raporlar, filterDosyaId])

  useEffect(() => {
    const applyUrlParams = () => {
      const { action, id, dosyaId } = parseIhtiyacRaporlariUrlParams()
      if (dosyaId) setFilterDosyaId(dosyaId)
      if (action === 'yeni') {
        setCurrentView('editor')
        setEditingId(null)
      } else if (action === 'duzenle' && id) {
        setCurrentView('editor')
        setEditingId(id)
      } else if (action === 'detay' && id) {
        setCurrentView('detail')
        setSelectedDetailId(id)
      }
    }

    applyUrlParams()
    window.addEventListener('hashchange', applyUrlParams)
    window.addEventListener('popstate', applyUrlParams)
    return () => {
      window.removeEventListener('hashchange', applyUrlParams)
      window.removeEventListener('popstate', applyUrlParams)
    }
  }, [])

  const loadRaporlar = useCallback(async () => {
    try {
      setLoading(true)
      const list = await ihtiyacRaporuService.getRaporlar({
        search,
        durum: activeTab === 'all' ? undefined : activeTab,
        baglantiDurumu: baglantiFilter,
        temin_dosya_id: filterDosyaId != null ? filterDosyaId : undefined
      })
      setRaporlar(list)
    } catch (err) {
      console.error('İhtiyaç raporları yüklenirken hata:', err)
    } finally {
      setLoading(false)
    }
  }, [search, activeTab, baglantiFilter, filterDosyaId])

  useEffect(() => {
    let ignore = false
    ihtiyacRaporuService
      .getRaporlar({
        search,
        durum: activeTab === 'all' ? undefined : activeTab,
        baglantiDurumu: baglantiFilter,
        temin_dosya_id: filterDosyaId != null ? filterDosyaId : undefined
      })
      .then((list) => {
        if (!ignore) {
          setRaporlar(list)
          setLoading(false)
        }
      })
      .catch((err) => {
        console.error('İhtiyaç raporları yüklenirken hata:', err)
        if (!ignore) setLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [search, activeTab, baglantiFilter, filterDosyaId])

  const stats = useMemo(() => computeIhtiyacRaporlariStats(raporlar), [raporlar])

  const handleOpenNew = useCallback(() => {
    setEditingId(null)
    setCurrentView('editor')
  }, [])

  const handleEdit = useCallback((id: number) => {
    setEditingId(id)
    setCurrentView('editor')
  }, [])

  const handleSelectDetail = useCallback((id: number) => {
    setSelectedDetailId(id)
    setCurrentView('detail')
  }, [])

  const handleDuplicate = useCallback(
    async (id: number) => {
      try {
        const newId = await ihtiyacRaporuService.duplicateRapor(id)
        await loadRaporlar()
        setSelectedDetailId(newId)
        setCurrentView('detail')
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        await dialogs.alert({
          message: 'Rapor kopyalanırken hata: ' + message,
          variant: 'danger'
        })
      }
    },
    [loadRaporlar]
  )

  const handleDelete = useCallback(
    async (id: number, no: string) => {
      if (
        !(await dialogs.confirm({
          message: `"${no}" numaralı ihtiyaç raporunu silmek istediğinize emin misiniz?`,
          variant: 'danger'
        }))
      ) {
        return
      }
      try {
        await ihtiyacRaporuService.deleteRapor(id)
        await loadRaporlar()
        if (selectedDetailId === id) {
          setSelectedDetailId(null)
          setCurrentView('list')
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err)
        await dialogs.alert({
          message: 'Rapor silinirken hata: ' + message,
          variant: 'danger'
        })
      }
    },
    [loadRaporlar, selectedDetailId]
  )

  const handleOpenLinkModal = useCallback((rapor: IhtiyacRaporu) => {
    setLinkingRapor(rapor)
    setLinkModalOpen(true)
  }, [])

  const handleClearFilters = useCallback(() => {
    setSearch('')
    setActiveTab('all')
    setBaglantiFilter('all')
  }, [])

  return {
    activeDosyaId,
    raporlar,
    loading,
    search,
    setSearch,
    activeTab,
    setActiveTab,
    baglantiFilter,
    setBaglantiFilter,
    viewMode,
    setViewMode,
    showGuide,
    setShowGuide,
    filterDosyaId,
    setFilterDosyaId,
    activeDosyaInfo,
    currentView,
    setCurrentView,
    editingId,
    setEditingId,
    selectedDetailId,
    setSelectedDetailId,
    linkModalOpen,
    setLinkModalOpen,
    linkingRapor,
    stats,
    loadRaporlar,
    handleOpenNew,
    handleEdit,
    handleSelectDetail,
    handleDuplicate,
    handleDelete,
    handleOpenLinkModal,
    handleClearFilters
  }
}
