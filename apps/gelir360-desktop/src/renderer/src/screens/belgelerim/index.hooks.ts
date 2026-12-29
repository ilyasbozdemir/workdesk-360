import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { dialogs } from '../../components/ui/alertDialogContext'
import { kutuphaneService, KutuphaneBelge, KutuphaneGrup } from './services/kutuphaneService'
import {
  BelgelerimFilterMode,
  BelgelerimGrupSelection,
  SAMPLE_BELGE_HTML,
  extractUniqueBelgeTags,
  filterBelgelerByTag
} from './index.utils'

export interface GrupFormState {
  id?: number
  ad: string
  renk: string
}

export interface UseBelgelerimScreenResult {
  gruplar: KutuphaneGrup[]
  filteredBelgeler: KutuphaneBelge[]
  availableTags: string[]
  loading: boolean
  selectedGrupId: BelgelerimGrupSelection
  setSelectedGrupId: React.Dispatch<React.SetStateAction<BelgelerimGrupSelection>>
  activeFilter: BelgelerimFilterMode
  setActiveFilter: React.Dispatch<React.SetStateAction<BelgelerimFilterMode>>
  selectedTag: string | null
  setSelectedTag: React.Dispatch<React.SetStateAction<string | null>>
  searchQuery: string
  setSearchQuery: React.Dispatch<React.SetStateAction<string>>
  activeBelgeId: number | null
  setActiveBelgeId: React.Dispatch<React.SetStateAction<number | null>>
  isEditorOpen: boolean
  setIsEditorOpen: React.Dispatch<React.SetStateAction<boolean>>
  isPlaceholderModalOpen: boolean
  setIsPlaceholderModalOpen: React.Dispatch<React.SetStateAction<boolean>>
  isImportModalOpen: boolean
  setIsImportModalOpen: React.Dispatch<React.SetStateAction<boolean>>
  showGrupModal: boolean
  setShowGrupModal: React.Dispatch<React.SetStateAction<boolean>>
  grupForm: GrupFormState
  setGrupForm: React.Dispatch<React.SetStateAction<GrupFormState>>
  showNewBelgeModal: boolean
  setShowNewBelgeModal: React.Dispatch<React.SetStateAction<boolean>>
  newBelgeAd: string
  setNewBelgeAd: React.Dispatch<React.SetStateAction<string>>
  newBelgeGrupId: number | null
  setNewBelgeGrupId: React.Dispatch<React.SetStateAction<number | null>>
  isSubmittingBelge: boolean
  loadData: () => Promise<void>
  handleCreateBelge: () => void
  handleConfirmCreateBelge: (e?: React.FormEvent) => Promise<void>
  handleCreateSampleDoc: () => Promise<void>
  handleSaveGrup: (e: React.FormEvent) => Promise<void>
  handleDeleteGrup: (id: number) => Promise<void>
  handleTrashBelge: (id: number) => Promise<void>
  handleRestoreBelge: (id: number) => Promise<void>
  handlePermanentDelete: (id: number) => Promise<void>
  handlePurgeExpired: () => Promise<void>
  handleToggleFavori: (b: KutuphaneBelge) => Promise<void>
  handleToggleArsiv: (b: KutuphaneBelge) => Promise<void>
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

export function useBelgelerimScreen(): UseBelgelerimScreenResult {
  const [gruplar, setGruplar] = useState<KutuphaneGrup[]>([])
  const [belgeler, setBelgeler] = useState<KutuphaneBelge[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedGrupId, setSelectedGrupId] = useState<BelgelerimGrupSelection>('all')
  const [activeFilter, setActiveFilter] = useState<BelgelerimFilterMode>('all')
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const [activeBelgeId, setActiveBelgeId] = useState<number | null>(null)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [isPlaceholderModalOpen, setIsPlaceholderModalOpen] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)

  const [showGrupModal, setShowGrupModal] = useState(false)
  const [grupForm, setGrupForm] = useState<GrupFormState>({
    ad: '',
    renk: 'blue'
  })

  const [showNewBelgeModal, setShowNewBelgeModal] = useState(false)
  const [newBelgeAd, setNewBelgeAd] = useState('Yeni Belge')
  const [newBelgeGrupId, setNewBelgeGrupId] = useState<number | null>(null)
  const [isSubmittingBelge, setIsSubmittingBelge] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const gList = await kutuphaneService.listGruplar()
      setGruplar(gList)

      const filters: Record<string, unknown> = {}
      if (activeFilter === 'cop') {
        filters.cop_kutusu = true
      } else {
        if (activeFilter === 'favori') filters.favori_mi = true
        if (activeFilter === 'arsiv') filters.arsiv_mi = true
        if (selectedGrupId === 'root') filters.grup_id = null
        else if (typeof selectedGrupId === 'number') filters.grup_id = selectedGrupId
      }

      if (searchQuery.trim()) {
        filters.q = searchQuery.trim()
      }

      const bList = await kutuphaneService.listBelgeler(filters)
      setBelgeler(bList)
    } catch (err) {
      console.error('Veri yükleme hatası:', err)
    } finally {
      setLoading(false)
    }
  }, [selectedGrupId, activeFilter, searchQuery])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const handleCreateBelge = useCallback(() => {
    setNewBelgeAd('Yeni Belge')
    setNewBelgeGrupId(typeof selectedGrupId === 'number' ? selectedGrupId : null)
    setShowNewBelgeModal(true)
  }, [selectedGrupId])

  const handleConfirmCreateBelge = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault()
      if (!newBelgeAd || !newBelgeAd.trim()) return

      try {
        setIsSubmittingBelge(true)
        const res = await kutuphaneService.createBelge({
          ad: newBelgeAd.trim(),
          grup_id: newBelgeGrupId,
          icerik_html:
            '<h1>' + newBelgeAd.trim() + '</h1><p>Belge içeriğini buraya yazabilirsiniz...</p>'
        })
        setShowNewBelgeModal(false)
        await loadData()
        setActiveBelgeId(res.belgeId)
        setIsEditorOpen(true)
      } catch (err) {
        await dialogs.alert({
          title: 'Hata',
          message: 'Belge oluşturulamadı: ' + getErrorMessage(err),
          variant: 'danger'
        })
      } finally {
        setIsSubmittingBelge(false)
      }
    },
    [newBelgeAd, newBelgeGrupId, loadData]
  )

  const handleCreateSampleDoc = useCallback(async () => {
    try {
      const res = await kutuphaneService.createBelge({
        ad: 'Örnek Hizmet Sözleşmesi',
        etiketler: ['örnek', 'sözleşme'],
        icerik_html: SAMPLE_BELGE_HTML
      })
      await loadData()
      setActiveBelgeId(res.belgeId)
      setIsEditorOpen(true)
    } catch (err) {
      await dialogs.alert({
        title: 'Hata',
        message: 'Örnek belge oluşturulamadı: ' + getErrorMessage(err),
        variant: 'danger'
      })
    }
  }, [loadData])

  const handleSaveGrup = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!grupForm.ad.trim()) return

      try {
        await kutuphaneService.saveGrup(grupForm)
        setShowGrupModal(false)
        setGrupForm({ ad: '', renk: 'blue' })
        await loadData()
      } catch (err) {
        await dialogs.alert({
          title: 'Hata',
          message: 'Klasör kaydedilemedi: ' + getErrorMessage(err),
          variant: 'danger'
        })
      }
    },
    [grupForm, loadData]
  )

  const handleDeleteGrup = useCallback(
    async (id: number) => {
      const confirmed = await dialogs.confirm({
        title: 'Klasörü Sil',
        message:
          'Bu klasörü silmek istediğinize emin misiniz? (İçindeki belgeler klasörsüz kalacaktır)',
        confirmText: 'Sil',
        cancelText: 'Vazgeç',
        variant: 'danger'
      })
      if (!confirmed) return
      try {
        await kutuphaneService.deleteGrup(id)
        if (selectedGrupId === id) setSelectedGrupId('all')
        await loadData()
      } catch (err) {
        await dialogs.alert({
          title: 'Hata',
          message: 'Klasör silinemedi: ' + getErrorMessage(err),
          variant: 'danger'
        })
      }
    },
    [selectedGrupId, loadData]
  )

  const handleTrashBelge = useCallback(
    async (id: number) => {
      const confirmed = await dialogs.confirm({
        title: 'Çöp Kutusuna Taşı',
        message: 'Belgeyi çöp kutusuna taşımak istiyor musunuz?',
        confirmText: 'Taşı',
        cancelText: 'Vazgeç',
        variant: 'warning'
      })
      if (!confirmed) return
      try {
        await kutuphaneService.trashBelge(id)
        await loadData()
      } catch (err) {
        await dialogs.alert({
          title: 'Hata',
          message: 'Hata: ' + getErrorMessage(err),
          variant: 'danger'
        })
      }
    },
    [loadData]
  )

  const handleRestoreBelge = useCallback(
    async (id: number) => {
      try {
        await kutuphaneService.restoreBelge(id)
        await loadData()
      } catch (err) {
        await dialogs.alert({
          title: 'Hata',
          message: 'Geri yüklenemedi: ' + getErrorMessage(err),
          variant: 'danger'
        })
      }
    },
    [loadData]
  )

  const handlePermanentDelete = useCallback(
    async (id: number) => {
      const confirmed = await dialogs.confirm({
        title: 'Kalıcı Olarak Sil',
        message: 'Bu belge kalıcı olarak silinecek ve geri alınamayacaktır! Onaylıyor musunuz?',
        confirmText: 'Kalıcı Sil',
        cancelText: 'Vazgeç',
        variant: 'danger'
      })
      if (!confirmed) return
      try {
        await kutuphaneService.permanentDeleteBelge(id)
        await loadData()
      } catch (err) {
        await dialogs.alert({
          title: 'Hata',
          message: 'Silinemedi: ' + getErrorMessage(err),
          variant: 'danger'
        })
      }
    },
    [loadData]
  )

  const handlePurgeExpired = useCallback(async () => {
    const confirmed = await dialogs.confirm({
      title: 'Süresi Dolanları Temizle',
      message:
        '30 günü doldurmuş tüm çöp kutusu kayıtları kalıcı olarak temizlenecektir. Devam edilsin mi?',
      confirmText: 'Temizle',
      cancelText: 'Vazgeç',
      variant: 'danger'
    })
    if (!confirmed) return
    try {
      const count = await kutuphaneService.purgeExpired()
      await dialogs.alert({
        title: 'Temizlendi',
        message: `${count} adet süresi dolan belge temizlendi.`,
        variant: 'success'
      })
      await loadData()
    } catch (err) {
      await dialogs.alert({
        title: 'Hata',
        message: 'Temizleme hatası: ' + getErrorMessage(err),
        variant: 'danger'
      })
    }
  }, [loadData])

  const handleToggleFavori = useCallback(
    async (b: KutuphaneBelge) => {
      try {
        await kutuphaneService.updateMeta({ id: b.id, favori_mi: !b.favori_mi })
        await loadData()
      } catch (err) {
        await dialogs.alert({
          title: 'Hata',
          message: 'Hata: ' + getErrorMessage(err),
          variant: 'danger'
        })
      }
    },
    [loadData]
  )

  const handleToggleArsiv = useCallback(
    async (b: KutuphaneBelge) => {
      try {
        await kutuphaneService.updateMeta({ id: b.id, arsiv_mi: !b.arsiv_mi })
        await loadData()
      } catch (err) {
        await dialogs.alert({
          title: 'Hata',
          message: 'Hata: ' + getErrorMessage(err),
          variant: 'danger'
        })
      }
    },
    [loadData]
  )

  const availableTags = useMemo(() => extractUniqueBelgeTags(belgeler), [belgeler])
  const filteredBelgeler = useMemo(
    () => filterBelgelerByTag(belgeler, selectedTag),
    [belgeler, selectedTag]
  )

  return {
    gruplar,
    filteredBelgeler,
    availableTags,
    loading,
    selectedGrupId,
    setSelectedGrupId,
    activeFilter,
    setActiveFilter,
    selectedTag,
    setSelectedTag,
    searchQuery,
    setSearchQuery,
    activeBelgeId,
    setActiveBelgeId,
    isEditorOpen,
    setIsEditorOpen,
    isPlaceholderModalOpen,
    setIsPlaceholderModalOpen,
    isImportModalOpen,
    setIsImportModalOpen,
    showGrupModal,
    setShowGrupModal,
    grupForm,
    setGrupForm,
    showNewBelgeModal,
    setShowNewBelgeModal,
    newBelgeAd,
    setNewBelgeAd,
    newBelgeGrupId,
    setNewBelgeGrupId,
    isSubmittingBelge,
    loadData,
    handleCreateBelge,
    handleConfirmCreateBelge,
    handleCreateSampleDoc,
    handleSaveGrup,
    handleDeleteGrup,
    handleTrashBelge,
    handleRestoreBelge,
    handlePermanentDelete,
    handlePurgeExpired,
    handleToggleFavori,
    handleToggleArsiv
  }
}
