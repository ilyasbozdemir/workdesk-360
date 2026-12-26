import React, { useMemo, useState } from 'react'
import { Ambar, AmbarInput, AmbarStok, useAmbarHooks } from './ambar.hooks'
import { Button } from '../../components/ui/Button'
import { ExcelActions } from '../../components/ui/ExcelActions'
import { DataViewMode } from '../../components/ui/ViewToggle'
import { StokHareketModal } from './components/StokHareketModal'
import { Boxes, Plus, ShieldCheck } from 'lucide-react'
import { AmbarMetrics } from './components/AmbarMetrics'
import { AmbarTabsHeader, AmbarTabType } from './components/AmbarTabsHeader'
import { AmbarDepolariTab } from './components/AmbarDepolariTab'
import { AmbarStoklarTab } from './components/AmbarStoklarTab'
import { AmbarHareketlerTab } from './components/AmbarHareketlerTab'
import { AmbarTiflerTab } from './components/AmbarTiflerTab'
import { AmbarFormModal, emptyAmbar } from './components/AmbarFormModal'
import { AmbarDetail } from './components/AmbarDetail'

export default function AmbarScreen({
  isSubComponent = false
}: {
  isSubComponent?: boolean
} = {}): React.JSX.Element {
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

  // Stok Hareket Modal
  const [isHareketModalOpen, setIsHareketModalOpen] = useState(false)
  const [selectedStokForHareket, setSelectedStokForHareket] = useState<AmbarStok | null>(null)
  const [defaultHareketType, setDefaultHareketType] = useState<
    'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'
  >('zimmet')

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
    } catch (err: any) {
      if (err.message?.includes('UNIQUE')) {
        alert('Bu ambar adı zaten kayıtlı!')
      } else {
        alert(`Ambar ${id ? 'güncellenirken' : 'eklenirken'} hata oluştu!`)
      }
    }
  }

  const openEdit = (ambar: Ambar): void => {
    setEditId(ambar.id)
    setForm({
      ambar_adi: ambar.ambar_adi || '',
      aciklama: ambar.aciklama || '',
      adres: ambar.adres || '',
      semt: ambar.semt || '',
      posta_kodu: ambar.posta_kodu || '',
      sehir: ambar.sehir || '',
      telefon: ambar.telefon || '',
      faks: ambar.faks || '',
      web_adresi: ambar.web_adresi || '',
      email: ambar.email || '',
      tasinir_kodu: ambar.tasinir_kodu || '',
      tasinir_adi: ambar.tasinir_adi || ''
    })
    setIsAmbarModalOpen(true)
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

  const normalizedQuery = searchTerm.trim().toLowerCase()

  const filteredAmbarlar = ambarlar.filter((a) => {
    if (!normalizedQuery) return true
    return (
      a.ambar_adi?.toLowerCase().includes(normalizedQuery) ||
      a.tasinir_kodu?.toLowerCase().includes(normalizedQuery) ||
      a.tasinir_adi?.toLowerCase().includes(normalizedQuery) ||
      a.sehir?.toLowerCase().includes(normalizedQuery) ||
      a.adres?.toLowerCase().includes(normalizedQuery)
    )
  })

  const filteredStoklar = stoklar.filter((s) => {
    if (!normalizedQuery) return true
    return (
      s.kalem_adi?.toLowerCase().includes(normalizedQuery) ||
      s.tasinir_kodu?.toLowerCase().includes(normalizedQuery) ||
      s.ambar_adi?.toLowerCase().includes(normalizedQuery)
    )
  })

  const filteredHareketler = hareketler.filter((h) => {
    if (!normalizedQuery) return true
    return (
      h.kalem_adi?.toLowerCase().includes(normalizedQuery) ||
      h.kisi_veya_birim?.toLowerCase().includes(normalizedQuery) ||
      h.belge_no?.toLowerCase().includes(normalizedQuery) ||
      h.dosya_no?.toLowerCase().includes(normalizedQuery) ||
      h.ambar_adi?.toLowerCase().includes(normalizedQuery)
    )
  })

  const filteredTifler = tifler.filter((t) => {
    if (!normalizedQuery) return true
    return (
      t.fis_no?.toLowerCase().includes(normalizedQuery) ||
      t.dosya_no?.toLowerCase().includes(normalizedQuery) ||
      t.dosya_adi?.toLowerCase().includes(normalizedQuery) ||
      t.ambar_adi?.toLowerCase().includes(normalizedQuery)
    )
  })

  // AMBAR DETAY GÖRÜNÜMÜ
  if (viewingAmbar) {
    return (
      <>
        <AmbarDetail
          ambar={viewingAmbar}
          stoklar={stoklar}
          hareketler={hareketler}
          tifler={tifler}
          onBack={() => setViewingAmbarId(null)}
          onEdit={openEdit}
          onDelete={handleDeleteAmbar}
          onOpenHareketModal={handleOpenHareketModal}
          onOpenNewHareket={() => {
            setSelectedStokForHareket(null)
            setDefaultHareketType('zimmet')
            setIsHareketModalOpen(true)
          }}
          onDeleteTif={handleDeleteTif}
        />

        <AmbarFormModal
          isOpen={isAmbarModalOpen}
          onClose={() => setIsAmbarModalOpen(false)}
          editId={editId}
          initialForm={form}
          onSave={handleSaveAmbar}
        />

        <StokHareketModal
          isOpen={isHareketModalOpen}
          onClose={() => {
            setIsHareketModalOpen(false)
            setSelectedStokForHareket(null)
          }}
          initialStok={selectedStokForHareket}
          defaultHareketTuru={defaultHareketType}
        />
      </>
    )
  }

  return (
    <div
      className={
        isSubComponent
          ? 'flex flex-col gap-4 w-full animate-in fade-in duration-200'
          : 'p-4 sm:p-6 flex flex-col gap-4 w-full h-full animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-y-auto max-h-full'
      }
    >
      {/* COMPACT STICKY HEADER CARD */}
      <div className="sticky top-0 z-20 flex flex-col xl:flex-row xl:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Ambar &amp; Stok Yönetimi (TİF)
                </h1>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                  {filteredAmbarlar.length} / {ambarlar.length} Depo
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Depolar, anlık stok durumu, taşınır işlem fişleri (TİF) ve zimmet kayıtlarını tek
                merkezden yönetin
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 justify-end shrink-0">
          <ExcelActions tableName="TANIM_Ambar" title="Ambarlar" uniqueCol="id" />
          <Button
            onClick={() => {
              setSelectedStokForHareket(null)
              setDefaultHareketType('zimmet')
              setIsHareketModalOpen(true)
            }}
            variant="outline"
            className="h-8 gap-1.5 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/20 px-3 text-xs font-semibold rounded-xl"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" /> Stok Hareketi / Zimmet
          </Button>
          <Button
            onClick={() => {
              setEditId(null)
              setForm({ ...emptyAmbar })
              setIsAmbarModalOpen(true)
            }}
            className="h-8 gap-1.5 bg-blue-600 hover:bg-blue-700 text-white shadow-xs px-3 text-xs font-semibold rounded-xl"
          >
            <Plus className="w-3.5 h-3.5" /> Yeni Ambar Deposu
          </Button>
        </div>
      </div>

      {/* COMPACT INTERACTIVE METRIC CARDS */}
      <AmbarMetrics
        ambarlar={ambarlar}
        stoklar={stoklar}
        hareketler={hareketler}
        tifler={tifler}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      {/* MAIN CONTAINER */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col flex-1 overflow-hidden min-h-[380px]">
        <AmbarTabsHeader
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          ambarlar={ambarlar}
          ambarlarCount={filteredAmbarlar.length}
          stoklarCount={filteredStoklar.length}
          hareketlerCount={filteredHareketler.length}
          tiflerCount={filteredTifler.length}
          selectedAmbarFilter={selectedAmbarFilter}
          setSelectedAmbarFilter={setSelectedAmbarFilter}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          dataViewMode={dataViewMode}
          setDataViewMode={setDataViewMode}
        />

        <div className="flex-1 overflow-y-auto">
          {activeTab === 'ambarlar' && (
            <AmbarDepolariTab
              ambarlar={filteredAmbarlar}
              stoklar={stoklar}
              hareketler={hareketler}
              tifler={tifler}
              dataViewMode={dataViewMode}
              isLoadingAmbarlar={isLoadingAmbarlar}
              onSelectAmbar={(ambar) => setViewingAmbarId(ambar.id)}
              onOpenEdit={openEdit}
              onDeleteAmbar={handleDeleteAmbar}
            />
          )}

          {activeTab === 'stoklar' && (
            <AmbarStoklarTab
              filteredStoklar={filteredStoklar}
              isLoadingStoklar={isLoadingStoklar}
              onOpenHareketModal={handleOpenHareketModal}
            />
          )}

          {activeTab === 'hareketler' && (
            <AmbarHareketlerTab
              filteredHareketler={filteredHareketler}
              isLoadingHareketler={isLoadingHareketler}
            />
          )}

          {activeTab === 'tifler' && (
            <AmbarTiflerTab
              filteredTifler={filteredTifler}
              isLoadingTifler={isLoadingTifler}
              onDeleteTif={handleDeleteTif}
            />
          )}
        </div>
      </div>

      {/* AMBAR TANIMLAMA / DÜZENLEME MODAL */}
      <AmbarFormModal
        isOpen={isAmbarModalOpen}
        onClose={() => setIsAmbarModalOpen(false)}
        editId={editId}
        initialForm={form}
        onSave={handleSaveAmbar}
      />

      {/* STOK HAREKET / ZİMMET MODAL */}
      <StokHareketModal
        isOpen={isHareketModalOpen}
        onClose={() => {
          setIsHareketModalOpen(false)
          setSelectedStokForHareket(null)
        }}
        initialStok={selectedStokForHareket}
        defaultHareketTuru={defaultHareketType}
      />
    </div>
  )
}
