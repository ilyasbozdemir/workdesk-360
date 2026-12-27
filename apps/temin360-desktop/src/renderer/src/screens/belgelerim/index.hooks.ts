/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { kutuphaneService, KutuphaneBelge, KutuphaneGrup } from './services/kutuphaneService'
import {
  BelgelerimFilterMode,
  BelgelerimGrupSelection,
  SAMPLE_BELGE_HTML,
  extractUniqueBelgeTags,
  filterBelgelerByTag
} from './index.utils'

export function useBelgelerimScreen() {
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
  const [grupForm, setGrupForm] = useState<{ id?: number; ad: string; renk: string }>({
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

      const filters: any = {}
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
      } catch (err: any) {
        alert('Belge oluşturulamadı: ' + err.message)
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
    } catch (err: any) {
      alert('Örnek belge oluşturulamadı: ' + err.message)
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
      } catch (err: any) {
        alert('Klasör kaydedilemedi: ' + err.message)
      }
    },
    [grupForm, loadData]
  )

  const handleDeleteGrup = useCallback(
    async (id: number) => {
      if (
        !confirm(
          'Bu klasörü silmek istediğinize emin misiniz? (İçindeki belgeler klasörsüz kalacaktır)'
        )
      )
        return
      try {
        await kutuphaneService.deleteGrup(id)
        if (selectedGrupId === id) setSelectedGrupId('all')
        await loadData()
      } catch (err: any) {
        alert('Klasör silinemedi: ' + err.message)
      }
    },
    [selectedGrupId, loadData]
  )

  const handleTrashBelge = useCallback(
    async (id: number) => {
      if (!confirm('Belgeyi çöp kutusuna taşımak istiyor musunuz?')) return
      try {
        await kutuphaneService.trashBelge(id)
        await loadData()
      } catch (err: any) {
        alert('Hata: ' + err.message)
      }
    },
    [loadData]
  )

  const handleRestoreBelge = useCallback(
    async (id: number) => {
      try {
        await kutuphaneService.restoreBelge(id)
        await loadData()
      } catch (err: any) {
        alert('Geri yüklenemedi: ' + err.message)
      }
    },
    [loadData]
  )

  const handlePermanentDelete = useCallback(
    async (id: number) => {
      if (!confirm('Bu belge kalıcı olarak silinecek ve geri alınamayacaktır! Onaylıyor musunuz?'))
        return
      try {
        await kutuphaneService.permanentDeleteBelge(id)
        await loadData()
      } catch (err: any) {
        alert('Silinemedi: ' + err.message)
      }
    },
    [loadData]
  )

  const handlePurgeExpired = useCallback(async () => {
    if (
      !confirm(
        '30 günü doldurmuş tüm çöp kutusu kayıtları kalıcı olarak temizlenecektir. Devam edilsin mi?'
      )
    )
      return
    try {
      const count = await kutuphaneService.purgeExpired()
      alert(`${count} adet süresi dolan belge temizlendi.`)
      await loadData()
    } catch (err: any) {
      alert('Temizleme hatası: ' + err.message)
    }
  }, [loadData])

  const handleToggleFavori = useCallback(
    async (b: KutuphaneBelge) => {
      try {
        await kutuphaneService.updateMeta({ id: b.id, favori_mi: !b.favori_mi })
        await loadData()
      } catch (err: any) {
        alert('Hata: ' + err.message)
      }
    },
    [loadData]
  )

  const handleToggleArsiv = useCallback(
    async (b: KutuphaneBelge) => {
      try {
        await kutuphaneService.updateMeta({ id: b.id, arsiv_mi: !b.arsiv_mi })
        await loadData()
      } catch (err: any) {
        alert('Hata: ' + err.message)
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
