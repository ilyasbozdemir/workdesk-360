import React from 'react'
import { AmbarMetrics } from './components/AmbarMetrics'
import { AmbarTabsHeader } from './components/AmbarTabsHeader'
import { AmbarDepolariTab } from './components/AmbarDepolariTab'
import { AmbarStoklarTab } from './components/AmbarStoklarTab'
import { AmbarHareketlerTab } from './components/AmbarHareketlerTab'
import { AmbarTiflerTab } from './components/AmbarTiflerTab'
import { AmbarDetail } from './components/AmbarDetail'
import { AmbarHeaderCard } from './components/AmbarHeaderCard'
import { AmbarDialogs } from './components/AmbarDialogs'
import { useAmbarScreenState } from './hooks/useAmbarScreenState'

export default function AmbarScreen({
  isSubComponent = false
}: {
  isSubComponent?: boolean
} = {}): React.JSX.Element {
  const state = useAmbarScreenState()

  const dialogs = (
    <AmbarDialogs
      isAmbarModalOpen={state.isAmbarModalOpen}
      onCloseAmbarModal={() => state.setIsAmbarModalOpen(false)}
      editId={state.editId}
      initialForm={state.form}
      onSaveAmbar={state.handleSaveAmbar}
      isHareketModalOpen={state.isHareketModalOpen}
      onCloseHareketModal={state.handleCloseHareketModal}
      selectedStokForHareket={state.selectedStokForHareket}
      defaultHareketType={state.defaultHareketType}
    />
  )

  if (state.viewingAmbar) {
    return (
      <>
        <AmbarDetail
          ambar={state.viewingAmbar}
          stoklar={state.stoklar}
          hareketler={state.hareketler}
          tifler={state.tifler}
          onBack={() => state.setViewingAmbarId(null)}
          onEdit={state.openEditAmbar}
          onDelete={state.handleDeleteAmbar}
          onOpenHareketModal={state.handleOpenHareketModal}
          onOpenNewHareket={state.handleOpenNewHareket}
          onDeleteTif={state.handleDeleteTif}
        />
        {dialogs}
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
      <AmbarHeaderCard
        filteredCount={state.filteredAmbarlar.length}
        totalCount={state.ambarlar.length}
        onOpenNewHareket={state.handleOpenNewHareket}
        onOpenNewAmbar={state.openNewAmbar}
      />

      <AmbarMetrics
        ambarlar={state.ambarlar}
        stoklar={state.stoklar}
        hareketler={state.hareketler}
        tifler={state.tifler}
        activeTab={state.activeTab}
        onSelectTab={state.setActiveTab}
      />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm flex flex-col flex-1 overflow-hidden min-h-[380px]">
        <AmbarTabsHeader
          activeTab={state.activeTab}
          setActiveTab={state.setActiveTab}
          ambarlar={state.ambarlar}
          ambarlarCount={state.filteredAmbarlar.length}
          stoklarCount={state.filteredStoklar.length}
          hareketlerCount={state.filteredHareketler.length}
          tiflerCount={state.filteredTifler.length}
          selectedAmbarFilter={state.selectedAmbarFilter}
          setSelectedAmbarFilter={state.setSelectedAmbarFilter}
          searchTerm={state.searchTerm}
          setSearchTerm={state.setSearchTerm}
          dataViewMode={state.dataViewMode}
          setDataViewMode={state.setDataViewMode}
        />

        <div className="flex-1 overflow-y-auto">
          {state.activeTab === 'ambarlar' && (
            <AmbarDepolariTab
              ambarlar={state.filteredAmbarlar}
              stoklar={state.stoklar}
              hareketler={state.hareketler}
              tifler={state.tifler}
              dataViewMode={state.dataViewMode}
              isLoadingAmbarlar={state.isLoadingAmbarlar}
              onSelectAmbar={(ambar) => state.setViewingAmbarId(ambar.id)}
              onOpenEdit={state.openEditAmbar}
              onDeleteAmbar={state.handleDeleteAmbar}
            />
          )}

          {state.activeTab === 'stoklar' && (
            <AmbarStoklarTab
              filteredStoklar={state.filteredStoklar}
              isLoadingStoklar={state.isLoadingStoklar}
              onOpenHareketModal={state.handleOpenHareketModal}
            />
          )}

          {state.activeTab === 'hareketler' && (
            <AmbarHareketlerTab
              filteredHareketler={state.filteredHareketler}
              isLoadingHareketler={state.isLoadingHareketler}
            />
          )}

          {state.activeTab === 'tifler' && (
            <AmbarTiflerTab
              filteredTifler={state.filteredTifler}
              isLoadingTifler={state.isLoadingTifler}
              onDeleteTif={state.handleDeleteTif}
            />
          )}
        </div>
      </div>

      {dialogs}
    </div>
  )
}
