import { useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import type { DataViewMode } from '../../../components/ui/ViewToggle'
import { useAlert, useConfirm } from '../../../components/ui/alertDialogContext'
import type { AmbarTabType } from '../components/AmbarTabsHeader'
import { emptyAmbar } from '../components/AmbarFormModal'
import type { Ambar, AmbarHareket, AmbarInput, AmbarStok, TifKayit } from '../types/ambar.types'
import { useAmbarHooks } from './useAmbarHooks'
import {
  filterAmbarlar,
  filterHareketler,
  filterStoklar,
  filterTifler,
  toAmbarInput
} from '../utils/ambarFilters'

export type HareketType = 'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'

export interface AmbarScreenState {
  activeTab: AmbarTabType
  setActiveTab: Dispatch<SetStateAction<AmbarTabType>>
  dataViewMode: DataViewMode
  setDataViewMode: Dispatch<SetStateAction<DataViewMode>>
  selectedAmbarFilter: number | ''
  setSelectedAmbarFilter: Dispatch<SetStateAction<number | ''>>
  viewingAmbar: Ambar | null
  setViewingAmbarId: Dispatch<SetStateAction<number | null>>
  searchTerm: string
  setSearchTerm: Dispatch<SetStateAction<string>>
  ambarlar: Ambar[]
  isLoadingAmbarlar: boolean
  stoklar: AmbarStok[]
  isLoadingStoklar: boolean
  hareketler: AmbarHareket[]
  isLoadingHareketler: boolean
  tifler: TifKayit[]
  isLoadingTifler: boolean
  filteredAmbarlar: Ambar[]
  filteredStoklar: AmbarStok[]
  filteredHareketler: AmbarHareket[]
  filteredTifler: TifKayit[]
  form: AmbarInput
  editId: number | null
  isAmbarModalOpen: boolean
  setIsAmbarModalOpen: Dispatch<SetStateAction<boolean>>
  isHareketModalOpen: boolean
  selectedStokForHareket: AmbarStok | null
  defaultHareketType: HareketType
  openNewAmbar: () => void
  openEditAmbar: (ambar: Ambar) => void
  handleSaveAmbar: (formData: AmbarInput, id: number | null) => Promise<void>
  handleDeleteAmbar: (id: number) => Promise<void>
  handleDeleteTif: (id: number) => Promise<void>
  handleOpenHareketModal: (stok: AmbarStok, type: 'zimmet' | 'cikis') => void
  handleOpenNewHareket: () => void
  handleCloseHareketModal: () => void
}

export function useAmbarScreenState(): AmbarScreenState {
  const confirmDialog = useConfirm()
  const alertDialog = useAlert()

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
  const [defaultHareketType, setDefaultHareketType] = useState<HareketType>('zimmet')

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
        await alertDialog({
          title: 'Kayıt Hatası',
          message: 'Bu ambar adı zaten kayıtlı!',
          variant: 'warning'
        })
      } else {
        await alertDialog({
          title: 'Hata',
          message: `Ambar ${id ? 'güncellenirken' : 'eklenirken'} hata oluştu!`,
          variant: 'danger'
        })
      }
    }
  }

  const handleDeleteAmbar = async (id: number): Promise<void> => {
    const confirmed = await confirmDialog({
      title: 'Ambarı Sil',
      message: 'Bu ambar kaydını silmek istediğinize emin misiniz?',
      confirmText: 'Sil',
      cancelText: 'İptal',
      variant: 'danger'
    })
    if (confirmed) {
      try {
        await deleteAmbar(id)
        if (viewingAmbarId === id) {
          setViewingAmbarId(null)
        }
      } catch {
        await alertDialog({
          title: 'Silme Hatası',
          message: 'Silme sırasında hata oluştu!',
          variant: 'danger'
        })
      }
    }
  }

  const handleDeleteTif = async (id: number): Promise<void> => {
    const confirmed = await confirmDialog({
      title: 'TİF Kaydını Sil',
      message: 'Bu TİF kaydını silmek istediğinize emin misiniz? (Stok hareketleri etkilenmez)',
      confirmText: 'Sil',
      cancelText: 'İptal',
      variant: 'danger'
    })
    if (confirmed) {
      try {
        await deleteTif(id)
      } catch {
        await alertDialog({
          title: 'Silme Hatası',
          message: 'TİF silinirken hata oluştu!',
          variant: 'danger'
        })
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

  const normalizedQuery = searchTerm.trim()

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
