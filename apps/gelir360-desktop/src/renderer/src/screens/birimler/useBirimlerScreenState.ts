import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import {
  useBirimlerHooks,
  useBirimPersonelMutations,
  usePersonelList,
  type Birim,
  type BirimInput,
  type BirimPersonelItem
} from './index.hooks'
import { useAyarlarHooks } from '../ayarlar/index.hooks'
import { useKurumHooks } from '../kurum/index.hooks'
import type { DataViewMode } from '../../components/ui/ViewToggle'
import type { DetsisSubUnitItem } from '../../components/ui/DetsisSubUnitsModal'
import type { DetsisVerificationState } from '../../components/ui/DetsisBadge'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

export type BirimFilterMode = 'all' | 'with_personel' | 'with_detsis'

export const EMPTY_BIRIM: BirimInput = {
  birim_adi: '',
  antet_ek_satir: '',
  ihtiyac_yeri_eki: '',
  sunum_makami: '',
  e_butce: '',
  say2000i: '',
  dtvt_kodu: '',
  detsis_kodu: '',
  muhasebe_kodu: '',
  muhasebe_adi: '',
  harcama_kodu: '',
  harcama_adi: '',
  ayrintili_bilgi_personel: '',
  ilgili_personel_id: null
}

function parseIhtiyacYeriList(raw: string | undefined | null): string[] {
  if (!raw || raw === '[]' || raw === '[""]') return ['']
  try {
    if (raw.startsWith('[')) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    } else {
      const lines = raw.split('\n')
      if (lines.length > 0) return lines
    }
  } catch {
    return [raw]
  }
  return ['']
}

export function useBirimlerScreenState(isSubComponent: boolean) {
  const { birimler, isLoadingBirimler, addBirim, updateBirim, deleteBirim } = useBirimlerHooks()
  const { personeller, isLoading: isLoadingPersonel } = usePersonelList()
  const {
    addPersonelToBirim,
    assignPersonelToBirim,
    removePersonelFromBirim,
    isSavingPersonel
  } = useBirimPersonelMutations()
  const { kurumData, fetchKurum } = useKurumHooks()
  const { settings } = useAyarlarHooks() as {
    settings: Record<string, string>
  }

  useEffect(() => {
    if (!isSubComponent) {
      fetchKurum()
    }
  }, [fetchKurum, isSubComponent])

  const [form, setForm] = useState<BirimInput>({ ...EMPTY_BIRIM })
  const [showExtraFields, setShowExtraFields] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingBirimId, setEditingBirimId] = useState<number | null>(null)
  const [dataViewMode, setDataViewMode] = useState<DataViewMode>('grid')
  const [viewingBirim, setViewingBirim] = useState<Birim | null>(null)
  const [personelModalBirim, setPersonelModalBirim] = useState<Birim | null>(null)
  const [ihtiyacYeriList, setIhtiyacYeriList] = useState<string[]>([''])

  // Arama & Filtre State
  const [searchQuery, setSearchQuery] = useState('')
  const [filterMode, setFilterMode] = useState<BirimFilterMode>('all')

  // DETSİS State
  const [isSubUnitsModalOpen, setIsSubUnitsModalOpen] = useState(false)
  const [isDetsisSearchModalOpen, setIsDetsisSearchModalOpen] = useState(false)
  const [targetInstitution, setTargetInstitution] = useState<{
    detsisNo: string
    name: string
  } | null>(null)

  const configuredDetsisNo =
    kurumData?.detsis_kodu ||
    kurumData?.dtvt_kodu ||
    settings?.detsis_kodu ||
    settings?.detsisKodu ||
    settings?.dtvt_kodu ||
    ''
  const configuredInstName =
    kurumData?.kurum_adi || settings?.kurum_adi || settings?.kurumAdi || 'Kurumunuz'

  const filteredBirimler = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('tr-TR')
    return birimler.filter((birim) => {
      if (filterMode === 'with_personel' && !(Number(birim.personel_sayisi) > 0)) {
        return false
      }
      if (filterMode === 'with_detsis' && !(birim.detsis_kodu || birim.dtvt_kodu)) {
        return false
      }
      if (!query) return true
      const haystacks = [
        birim.birim_adi,
        birim.e_butce,
        birim.say2000i,
        birim.detsis_kodu,
        birim.dtvt_kodu,
        birim.muhasebe_kodu,
        birim.muhasebe_adi,
        birim.harcama_kodu,
        birim.harcama_adi,
        birim.sunum_makami,
        birim.ayrintili_bilgi_personel
      ]
      return haystacks.some((val) => (val || '').toLocaleLowerCase('tr-TR').includes(query))
    })
  }, [birimler, searchQuery, filterMode])

  const isMuhasebe =
    form.birim_adi.toLowerCase().includes('muhasebe') ||
    form.birim_adi.toLowerCase().includes('mali') ||
    form.birim_adi.toLowerCase().includes('harcama')

  const handleOpenDetsisImporter = (): void => {
    if (configuredDetsisNo) {
      setTargetInstitution({
        detsisNo: configuredDetsisNo,
        name: configuredInstName
      })
      setIsSubUnitsModalOpen(true)
    } else {
      setIsDetsisSearchModalOpen(true)
    }
  }

  const handleSelectInstitutionFromSearch = (selected: DetsisVerificationState): void => {
    setIsDetsisSearchModalOpen(false)
    if (selected && selected.detsisNo) {
      setTargetInstitution({
        detsisNo: selected.detsisNo,
        name: selected.birimAdi || 'Seçilen Kurum'
      })
      setIsSubUnitsModalOpen(true)
    }
  }

  const handleImportDetsisUnits = async (units: DetsisSubUnitItem[]): Promise<void> => {
    let addedCount = 0
    let updatedCount = 0
    for (const u of units) {
      const existing = birimler.find(
        (b) =>
          (b.detsis_kodu && String(b.detsis_kodu) === String(u.detsisNo)) ||
          b.birim_adi.toLowerCase().trim() === u.birimAdi.toLowerCase().trim()
      )
      if (!existing) {
        try {
          await addBirim({
            ...EMPTY_BIRIM,
            birim_adi: u.birimAdi,
            detsis_kodu: u.detsisNo,
            dtvt_kodu: u.detsisNo,
            antet_ek_satir: u.birimAdi || ''
          })
          addedCount++
        } catch (e) {
          console.error(`Birim eklenirken hata: ${u.birimAdi}`, e)
        }
      } else {
        try {
          await updateBirim({
            id: existing.id,
            data: {
              detsis_kodu: u.detsisNo,
              dtvt_kodu: u.detsisNo,
              antet_ek_satir: u.birimAdi || existing.antet_ek_satir || ''
            }
          })
          updatedCount++
        } catch (e) {
          console.error(`Birim güncellenirken hata: ${u.birimAdi}`, e)
        }
      }
    }
    await dialogs.alert({
      message:
        addedCount > 0 || updatedCount > 0
          ? `${addedCount} yeni birim eklendi, ${updatedCount} mevcut birim DETSİS bilgileriyle senkronize edildi!`
          : 'Herhangi bir birim aktarılmadı.',
      variant: addedCount > 0 || updatedCount > 0 ? 'success' : 'info'
    })
  }

  const handleChange = (key: keyof BirimInput, value: string | number | null): void => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const openModal = (): void => {
    setForm({ ...EMPTY_BIRIM })
    setIhtiyacYeriList([''])
    setEditingBirimId(null)
    setShowExtraFields(false)
    setIsModalOpen(true)
  }

  const closeModal = (): void => {
    setIsModalOpen(false)
    setEditingBirimId(null)
    setIhtiyacYeriList([''])
  }

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    if (!form.birim_adi.trim()) return

    const validItems = ihtiyacYeriList.filter((v) => v && v.trim() !== '')
    const finalIhtiyacYeri = validItems.length > 0 ? JSON.stringify(validItems) : ''
    const submitData: BirimInput = { ...form, ihtiyac_yeri_eki: finalIhtiyacYeri }

    try {
      if (editingBirimId) {
        await updateBirim({ id: editingBirimId, data: submitData })
      } else {
        await addBirim(submitData)
      }
      closeModal()
    } catch (err: any) {
      if (err?.message?.includes('UNIQUE')) {
        await dialogs.alert({ message: 'Bu birim zaten ekli!', variant: 'warning' })
      } else {
        console.error(err)
        await dialogs.alert({ message: 'Birim kaydedilirken hata oluştu!', variant: 'danger' })
      }
    }
  }

  const handleEditClick = (e: MouseEvent, birim: Birim): void => {
    e.stopPropagation()
    setForm({
      birim_adi: birim.birim_adi || '',
      antet_ek_satir: birim.antet_ek_satir || '',
      ihtiyac_yeri_eki: birim.ihtiyac_yeri_eki || '',
      sunum_makami: birim.sunum_makami || '',
      e_butce: birim.e_butce || '',
      say2000i: birim.say2000i || '',
      dtvt_kodu: birim.dtvt_kodu || '',
      detsis_kodu: birim.detsis_kodu || '',
      muhasebe_kodu: birim.muhasebe_kodu || '',
      muhasebe_adi: birim.muhasebe_adi || '',
      harcama_kodu: birim.harcama_kodu || '',
      harcama_adi: birim.harcama_adi || '',
      ayrintili_bilgi_personel: birim.ayrintili_bilgi_personel || '',
      ilgili_personel_id: birim.ilgili_personel_id || null
    })
    setIhtiyacYeriList(parseIhtiyacYeriList(birim.ihtiyac_yeri_eki))
    setEditingBirimId(birim.id)
    setShowExtraFields(true)
    setIsModalOpen(true)
  }

  const handleViewClick = (birim: Birim): void => {
    setViewingBirim(birim)
  }

  const handleOpenAddPersonel = (birim: Birim): void => {
    setPersonelModalBirim(birim)
  }

  const handleAddPersonelClick = (e: MouseEvent, birim: Birim): void => {
    e.stopPropagation()
    setPersonelModalBirim(birim)
  }

  const handleRemovePersonelFromBirim = async (
    personel: BirimPersonelItem,
    birim: Birim
  ): Promise<void> => {
    if (
      !(await dialogs.confirm({
        message: `"${personel.ad_soyad}" personelini "${birim.birim_adi}" biriminden çıkarmak istiyor musunuz?\n(Personel kaydı silinmez, yalnızca birim bağlantısı kaldırılır.)`,
        variant: 'warning'
      }))
    ) {
      return
    }
    try {
      await removePersonelFromBirim({ personelId: personel.id, birimId: birim.id })
    } catch (err: any) {
      await dialogs.alert({
        message: err?.message || 'Personel birimden çıkarılamadı.',
        variant: 'danger'
      })
    }
  }

  const handleDeleteBirim = async (e: MouseEvent, id: number): Promise<void> => {
    e.stopPropagation()
    const targetBirim = birimler.find((b) => b.id === id)
    const birimAdi = targetBirim?.birim_adi || 'Bu birimi'

    if (
      await dialogs.confirm({
        message: `"${birimAdi}" birimini silmek istediğinize emin misiniz?`,
        variant: 'danger'
      })
    ) {
      try {
        await deleteBirim(id)
      } catch (err: any) {
        console.error('Birim silme hatası:', err)
        await dialogs.alert({
          message: 'Birim silinemedi: ' + (err?.message || 'Bilinmeyen hata'),
          variant: 'danger'
        })
      }
    }
  }

  return {
    // Data
    birimler,
    filteredBirimler,
    personeller,
    settings,
    isLoadingBirimler,
    isLoadingPersonel,
    isSavingPersonel,
    configuredDetsisNo,
    configuredInstName,
    isMuhasebe,
    // View & Filter state
    dataViewMode,
    setDataViewMode,
    searchQuery,
    setSearchQuery,
    filterMode,
    setFilterMode,
    // Detail & Personel modal state
    viewingBirim,
    setViewingBirim,
    personelModalBirim,
    setPersonelModalBirim,
    // Form & Birim modal state
    form,
    showExtraFields,
    setShowExtraFields,
    isModalOpen,
    editingBirimId,
    ihtiyacYeriList,
    setIhtiyacYeriList,
    // DETSİS modal state
    isSubUnitsModalOpen,
    setIsSubUnitsModalOpen,
    isDetsisSearchModalOpen,
    setIsDetsisSearchModalOpen,
    targetInstitution,
    // Handlers
    handleOpenDetsisImporter,
    handleSelectInstitutionFromSearch,
    handleImportDetsisUnits,
    handleChange,
    handleSubmit,
    openModal,
    closeModal,
    handleEditClick,
    handleViewClick,
    handleOpenAddPersonel,
    handleAddPersonelClick,
    handleRemovePersonelFromBirim,
    handleDeleteBirim,
    addPersonelToBirim,
    assignPersonelToBirim
  }
}
