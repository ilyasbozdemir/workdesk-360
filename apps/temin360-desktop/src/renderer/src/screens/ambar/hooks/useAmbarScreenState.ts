import { useMemo, useState } from 'react'
import type { DataViewMode } from '../../../components/ui/ViewToggle'
import type { AmbarTabType } from '../components/AmbarTabsHeader'
import { emptyAmbar } from '../components/AmbarFormModal'
import type { Ambar, AmbarInput, AmbarStok } from '../types/ambar.types'
import { useAmbarHooks } from './useAmbarHooks'
import {
  filterAmbarlar,
  filterHareketler,
  filterStoklar,
  filterTifler,
  toAmbarInput
} from '../utils/ambarFilters'

export function useAmbarScreenState() {
  const [activeTab, setActiveTab] = useState<AmbarTabType>('ambarlar')
  const [dataViewMode, setDataViewMode] = useState<DataViewMode>('grid')
  const [selectedAmbarFilter, setSelectedAmbarFilter] = useState<number | ''>('')
  const [viewingAmbarId, setViewingAmbarId] = useState<number | null>(null)
  const [searchTerm, setSearchTerm] = useState('')

  const effectiveAmbarFilter =
    viewingAmbarId !== null
      ? viewingAmbarId
      : selectedAmbarFilter
        ? Number(selectedAmbarFilter)
        : undefined

  const {
    ambarlar,
    isLoadingAmbarlar,
    stoklar,
    isLoadingStoklar,
    hareketler,
    isLoadingHareketler,
    tifler,
    isLoadingTifler,
    addAmbar,
    updateAmbar,
    deleteAmbar,
    deleteTif
  } = useAmbarHooks(effectiveAmbarFilter)

  const viewingAmbar = useMemo(
    () => (viewingAmbarId !== null ? ambarlar.find((a) => a.id === viewingAmbarId) ?? null : null),
    [ambarlar, viewingAmbarId]
  )

  const [form, setForm] = useState<AmbarInput>({ ...emptyAmbar })
  const [isAmbarModalOpen, setIsAmbarModalOpen] = useState(false)
  const [editId, setEditId] = useState<number | null>(null)

  const [isHareketModalOpen, setIsHareketModalOpen] = useState(false)
  const [selectedStokForHareket, setSelectedStokForHareket] = useState<AmbarStok | null>(null)
  const [defaultHareketType, setDefaultHareketType] = useState<
    'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'
  >('zimmet')

  const openNewAmbar = (): void => {
    setEditId(null)
    setForm({ ...emptyAmbar })
    setIsAmbarModalOpen(true)
  }

  const openEditAmbar = (ambar: Ambar): void => {
    setEditId(ambar.id)
    setForm(toAmbarInput(ambar))
    setIsAmbarModalOpen(true)
  }

  const handleSaveAmbar = async (formData: AmbarInput, id: number | null): Promise<void> => {
    try {
      if (id) {
        await updateAmbar({ id, data: formData })
      } else {
        await addAmbar(formData)
      }
      setForm({ ...emptyAmbar })
      setEditId(null)
      setIsAmbarModalOpen(false)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : ''
      if (msg.includes('UNIQUE')) {
        alert('Bu ambar adı zaten kayıtlı!')
      } else {
        alert(`Ambar ${id ? 'güncellenirken' : 'eklenirken'} hata oluştu!`)
      }
    }
  }

  const handleDeleteAmbar = async (id: number): Promise<void> => {
    if (confirm('Bu ambar kaydını silmek istediğinize emin misiniz?')) {
      try {
        await deleteAmbar(id)
        if (viewingAmbarId === id) {
          setViewingAmbarId(null)
        }
      } catch {
        alert('Silme sırasında hata oluştu!')
      }
    }
  }

  const handleDeleteTif = async (id: number): Promise<void> => {
    if (confirm('Bu TİF kaydını silmek istediğinize emin misiniz? (Stok hareketleri etkilenmez)')) {
      try {
        await deleteTif(id)
      } catch {
        alert('TİF silinirken hata oluştu!')
      }
    }
  }

  const handleOpenHareketModal = (stok: AmbarStok, type: 'zimmet' | 'cikis'): void => {
    setSelectedStokForHareket(stok)
    setDefaultHareketType(type)
    setIsHareketModalOpen(true)
  }

  const handleOpenNewHareket = (): void => {
    setSelectedStokForHareket(null)
    setDefaultHareketType('zimmet')
    setIsHareketModalOpen(true)
  }

  const handleCloseHareketModal = (): void => {
    setIsHareketModalOpen(false)
    setSelectedStokForHareket(null)
  }

  const normalizedQuery = searchTerm.trim().toLowerCase()

  const filteredAmbarlar = useMemo(
    () => filterAmbarlar(ambarlar, normalizedQuery),
    [ambarlar, normalizedQuery]
  )
  const filteredStoklar = useMemo(
    () => filterStoklar(stoklar, normalizedQuery),
    [stoklar, normalizedQuery]
  )
  const filteredHareketler = useMemo(
    () => filterHareketler(hareketler, normalizedQuery),
    [hareketler, normalizedQuery]
  )
  const filteredTifler = useMemo(
    () => filterTifler(tifler, normalizedQuery),
    [tifler, normalizedQuery]
  )

  return {
    activeTab,
    setActiveTab,
    dataViewMode,
    setDataViewMode,
    selectedAmbarFilter,
    setSelectedAmbarFilter,
    viewingAmbar,
    setViewingAmbarId,
    searchTerm,
    setSearchTerm,
    ambarlar,
    isLoadingAmbarlar,
    stoklar,
    isLoadingStoklar,
    hareketler,
    isLoadingHareketler,
    tifler,
    isLoadingTifler,
    filteredAmbarlar,
    filteredStoklar,
    filteredHareketler,
    filteredTifler,
    form,
    editId,
    isAmbarModalOpen,
    setIsAmbarModalOpen,
    isHareketModalOpen,
    selectedStokForHareket,
    defaultHareketType,
    openNewAmbar,
    openEditAmbar,
    handleSaveAmbar,
    handleDeleteAmbar,
    handleDeleteTif,
    handleOpenHareketModal,
    handleOpenNewHareket,
    handleCloseHareketModal
  }
}
