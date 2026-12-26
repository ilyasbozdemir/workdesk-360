import React from 'react'
import { Users } from 'lucide-react'
import { DosyaKomisyonDetayView } from './components/DosyaKomisyonDetayView'
import { HizliKadroGuncelleModal } from './components/HizliKadroGuncelleModal'
import { useKomisyonlarV2 } from './v2/useKomisyonlarV2'
import {
  DosyaKomisyonlariTab,
  KadroKopyalaModal
} from './v2/components'

export default function KomisyonlarV2Screen({
  isSubComponent = false
}: {
  isSubComponent?: boolean
}): React.JSX.Element {
  const {
    activeTab,
    setActiveTab,
    searchTerm,
    setSearchTerm,
    filterMode,
    setFilterMode,
    selectedDosya,
    setSelectedDosya,
    copyTargetDosya,
    setCopyTargetDosya,
    selectedSourceDosyaId,
    setSelectedSourceDosyaId,
    isCopying,
    copyFeedback,
    setCopyFeedback,
    isBulkApplying,
    bulkFeedback,
    editingTemplateKomisyon,
    setEditingTemplateKomisyon,
    templateData,
    refetchTemplate,
    isDosyaLoading,
    isDosyaRefetching,
    refetchDosyaList,
    isGlobalHistoryLoading,
    refetchGlobalHistory,
    handleApplyTemplate,
    handleExecuteCopy,
    handleExecuteCopyToAllDossiers,
    handleBulkApplyToAllDossiers,
    handleRestoreFromHistoryFis,
    filteredDosyaList,
    filteredHistoryList,
    totalFiles,
    customFilesCount,
    templateFilesCount,
    emptyFilesCount,
    availableSourceDosyalar,
    selectedSourceItem,
    activeDosyaId,
    activeDosyaItem,
    showOnlyActive,
    setShowOnlyActive
  } = useKomisyonlarV2()

  // Tam Ekran Dosya Komisyon Detayı Açık İse
  if (selectedDosya) {
    return (
      <DosyaKomisyonDetayView
        dosyaId={selectedDosya.id}
        dosyaNo={selectedDosya.dosya_no}
        isTanimi={selectedDosya.is_tanimi}
        initialTab={selectedDosya.initialTab}
        onBack={() => {
          setSelectedDosya(null)
          refetchDosyaList()
          refetchGlobalHistory()
        }}
        onRefreshList={() => {
          refetchDosyaList()
          refetchGlobalHistory()
        }}
      />
    )
  }

  return (
    <div
      className={
        isSubComponent
          ? 'flex flex-col h-full space-y-4 w-full animate-in fade-in duration-200'
          : 'flex flex-col h-full space-y-4'
      }
    >
      {/* ÜST BAŞLIK */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-9 h-9 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-white tracking-tight">
              Komisyon Yönetimi
            </h1>
            {activeDosyaId && activeDosyaItem && (
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Aktif Dosya: #{activeDosyaItem.dosya_no}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Dosyalara ait piyasa fiyat araştırması görevlilerini ve muayene kabul komisyonunu yönetin.
          </p>
        </div>
      </div>

      {/* DOSYA KOMİSYONLARI (AKTİF DOSYADA DOĞRUDAN SADE KADRO) */}
      {(showOnlyActive && activeDosyaId && activeDosyaItem ? (
          <DosyaKomisyonDetayView
            isEmbedded
            dosyaId={activeDosyaItem.id}
            dosyaNo={activeDosyaItem.dosya_no}
            isTanimi={activeDosyaItem.is_tanimi}
            initialTab="kadro"
            onBack={() => setShowOnlyActive(false)}
            onRefreshList={() => {
              refetchDosyaList()
              refetchGlobalHistory()
            }}
          />
        ) : (
          <DosyaKomisyonlariTab
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            filterMode={filterMode}
            onFilterModeChange={setFilterMode}
            isDosyaLoading={isDosyaLoading}
            isDosyaRefetching={isDosyaRefetching}
            onRefresh={() => {
              refetchDosyaList()
              refetchTemplate()
            }}
            filteredDosyaList={filteredDosyaList}
            totalFiles={totalFiles}
            customFilesCount={customFilesCount}
            templateFilesCount={templateFilesCount}
            emptyFilesCount={emptyFilesCount}
            onApplyTemplate={handleApplyTemplate}
            onBulkApplyToAllDossiers={handleBulkApplyToAllDossiers}
            isBulkApplying={isBulkApplying}
            bulkFeedback={bulkFeedback}
            activeDosyaId={activeDosyaId}
            activeDosyaItem={activeDosyaItem}
            showOnlyActive={showOnlyActive}
            onToggleShowOnlyActive={setShowOnlyActive}
            onOpenCopyModal={(item) => {
              setCopyTargetDosya(item)
              setSelectedSourceDosyaId(null)
              setCopyFeedback(null)
            }}
            onOpenDetail={(item, tab) =>
              setSelectedDosya({
                id: item.id,
                dosya_no: item.dosya_no,
                is_tanimi: item.is_tanimi,
                initialTab: tab
              })
            }
          />
        ))}

      {/* MODAL: BAŞKA DOSYADAN KADRO KOPYALAMA */}
      <KadroKopyalaModal
        targetDosya={copyTargetDosya}
        availableSourceDosyalar={availableSourceDosyalar}
        selectedSourceDosyaId={selectedSourceDosyaId}
        selectedSourceItem={selectedSourceItem}
        isCopying={isCopying}
        copyFeedback={copyFeedback}
        onSelectSourceId={setSelectedSourceDosyaId}
        onExecuteCopy={handleExecuteCopy}
        onExecuteCopyToAllDossiers={handleExecuteCopyToAllDossiers}
        onClose={() => {
          setCopyTargetDosya(null)
          setSelectedSourceDosyaId(null)
          setCopyFeedback(null)
        }}
      />

      {/* MODAL: KURUMSAL ŞABLON KADRO DÜZENLEME */}
      {editingTemplateKomisyon && (
        <HizliKadroGuncelleModal
          isOpen={true}
          onClose={() => {
            setEditingTemplateKomisyon(null)
            refetchTemplate()
            refetchDosyaList()
          }}
          komisyonId={editingTemplateKomisyon.id}
          komisyonAdi={editingTemplateKomisyon.ad}
        />
      )}
    </div>
  )
}
