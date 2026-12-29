import React from 'react'
import { BirimDetail } from './components/BirimDetail'
import { BirimGrid } from './components/BirimGrid'
import { BirimList } from './components/BirimList'
import { BirimModal } from './components/BirimModal'
import { BirimPersonelModal } from './components/BirimPersonelModal'
import { BirimlerHeader } from './components/BirimlerHeader'
import { BirimlerToolbar } from './components/BirimlerToolbar'
import { BirimlerEmptyState } from './components/BirimlerEmptyState'
import { DetsisSubUnitsModal } from '../../components/ui/DetsisSubUnitsModal'
import { DetsisSearchModal } from '../../components/ui/DetsisSearchModal'
import { useBirimlerScreenState } from './useBirimlerScreenState'

export default function BirimlerScreen({
  isSubComponent = false
}: {
  isSubComponent?: boolean
}): React.ReactNode {
  const state = useBirimlerScreenState(isSubComponent)

  if (state.viewingBirim) {
    const liveViewingBirim =
      state.birimler.find((b) => b.id === state.viewingBirim?.id) || state.viewingBirim
    return (
      <>
        <BirimDetail
          viewingBirim={liveViewingBirim}
          setViewingBirim={state.setViewingBirim}
          personeller={state.personeller}
          onOpenAddPersonel={state.handleOpenAddPersonel}
          onRemovePersonelFromBirim={state.handleRemovePersonelFromBirim}
        />
        <BirimPersonelModal
          isOpen={Boolean(state.personelModalBirim)}
          onClose={() => state.setPersonelModalBirim(null)}
          targetBirim={state.personelModalBirim}
          personeller={state.personeller}
          isSaving={state.isSavingPersonel}
          onCreatePersonel={state.addPersonelToBirim}
          onAssignExisting={state.assignPersonelToBirim}
        />
      </>
    )
  }

  return (
    <div
      className={
        isSubComponent
          ? 'flex flex-col h-full space-y-6 w-full animate-in fade-in duration-200'
          : 'p-8 max-w-[1600px] mx-auto flex flex-col h-full space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 overflow-y-auto max-h-full'
      }
    >
      <BirimlerHeader
        dataViewMode={state.dataViewMode}
        onChangeViewMode={state.setDataViewMode}
        onOpenDetsisImporter={state.handleOpenDetsisImporter}
        onOpenCreateModal={state.openModal}
      />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col flex-1 overflow-hidden min-h-[400px]">
        {state.birimler.length > 0 && (
          <BirimlerToolbar
            searchQuery={state.searchQuery}
            onSearchChange={state.setSearchQuery}
            filterMode={state.filterMode}
            onFilterModeChange={state.setFilterMode}
            totalCount={state.birimler.length}
            filteredCount={state.filteredBirimler.length}
          />
        )}

        <div className="flex-1 overflow-auto">
          {state.isLoadingBirimler ? (
            <div className="text-sm text-slate-450 dark:text-slate-500 py-4 italic text-center w-full">
              Birimler yükleniyor...
            </div>
          ) : state.birimler.length === 0 ? (
            <BirimlerEmptyState
              configuredDetsisNo={state.configuredDetsisNo}
              configuredInstName={state.configuredInstName}
              onOpenCreateModal={state.openModal}
              onOpenDetsisImporter={state.handleOpenDetsisImporter}
            />
          ) : state.filteredBirimler.length === 0 ? (
            <div className="text-center py-12 px-4 text-sm text-slate-500 dark:text-slate-400">
              Arama veya filtre kriterlerine uygun birim bulunamadı.
            </div>
          ) : state.dataViewMode === 'grid' ? (
            <BirimGrid
              birimler={state.filteredBirimler}
              personeller={state.personeller}
              handleViewClick={state.handleViewClick}
              handleAddPersonelClick={state.handleAddPersonelClick}
              handleEditClick={state.handleEditClick}
              handleDeleteBirim={state.handleDeleteBirim}
            />
          ) : (
            <BirimList
              birimler={state.filteredBirimler}
              personeller={state.personeller}
              dataViewMode={state.dataViewMode}
              handleViewClick={state.handleViewClick}
              handleAddPersonelClick={state.handleAddPersonelClick}
              handleEditClick={state.handleEditClick}
              handleDeleteBirim={state.handleDeleteBirim}
            />
          )}
        </div>
      </div>

      <BirimModal
        isOpen={state.isModalOpen}
        onClose={state.closeModal}
        editingBirimId={state.editingBirimId}
        form={state.form}
        handleChange={state.handleChange}
        handleSubmit={state.handleSubmit}
        showExtraFields={state.showExtraFields}
        setShowExtraFields={state.setShowExtraFields}
        isMuhasebe={state.isMuhasebe}
        settings={state.settings}
        ihtiyacYeriList={state.ihtiyacYeriList}
        setIhtiyacYeriList={state.setIhtiyacYeriList}
        personeller={state.personeller}
        isLoadingPersonel={state.isLoadingPersonel}
      />

      <BirimPersonelModal
        isOpen={Boolean(state.personelModalBirim)}
        onClose={() => state.setPersonelModalBirim(null)}
        targetBirim={state.personelModalBirim}
        personeller={state.personeller}
        isSaving={state.isSavingPersonel}
        onCreatePersonel={state.addPersonelToBirim}
        onAssignExisting={state.assignPersonelToBirim}
      />

      {/* DETSİS Kurum Arama Modalı */}
      <DetsisSearchModal
        isOpen={state.isDetsisSearchModalOpen}
        onClose={() => state.setIsDetsisSearchModalOpen(false)}
        onSelect={state.handleSelectInstitutionFromSearch}
        title="DETSİS'te Kurum / Bakanlık Seçin"
      />

      {/* DETSİS Alt Birimlerini Toplu İçe Aktarma Modalı */}
      <DetsisSubUnitsModal
        isOpen={state.isSubUnitsModalOpen}
        onClose={() => state.setIsSubUnitsModalOpen(false)}
        institutionDetsisNo={state.targetInstitution?.detsisNo || state.configuredDetsisNo}
        institutionName={state.targetInstitution?.name || state.configuredInstName}
        existingBirimDetsisNos={state.birimler.map((b) => b.detsis_kodu).filter(Boolean) as string[]}
        existingBirimNames={state.birimler.map((b) => b.birim_adi)}
        onImportUnits={state.handleImportDetsisUnits}
      />
    </div>
  )
}
