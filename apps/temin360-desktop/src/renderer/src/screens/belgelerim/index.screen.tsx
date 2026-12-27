import React from 'react'
import { BelgeEditorModal } from './components/BelgeEditorModal'
import { BelgelerimGrid } from './components/BelgelerimGrid'
import { GrupFormDialog, NewBelgeDialog } from './components/BelgelerimModals'
import { BelgelerimSidebar } from './components/BelgelerimSidebar'
import { BelgelerimToolbar } from './components/BelgelerimToolbar'
import { PaketIceAktarModal } from './components/PaketIceAktarModal'
import { YerTutucuYonetimiModal } from './components/YerTutucuYonetimiModal'
import { useBelgelerimScreen } from './index.hooks'

export default function BelgelerimScreen(): React.JSX.Element {
  const {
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
  } = useBelgelerimScreen()

  return (
    <div className="flex h-screen w-full bg-slate-100 dark:bg-slate-950 overflow-hidden font-sans">
      <BelgelerimSidebar
        gruplar={gruplar}
        availableTags={availableTags}
        selectedGrupId={selectedGrupId}
        activeFilter={activeFilter}
        selectedTag={selectedTag}
        onSelectFilter={(filter, grupId) => {
          setActiveFilter(filter)
          if (grupId !== undefined) setSelectedGrupId(grupId)
        }}
        onSelectGrup={setSelectedGrupId}
        onSelectTag={setSelectedTag}
        onNewGrup={() => {
          setGrupForm({ ad: '', renk: 'blue' })
          setShowGrupModal(true)
        }}
        onEditGrup={(g) => {
          setGrupForm({ id: g.id, ad: g.ad, renk: g.renk })
          setShowGrupModal(true)
        }}
        onDeleteGrup={(id) => void handleDeleteGrup(id)}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        <BelgelerimToolbar
          activeFilter={activeFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onPurgeExpired={() => void handlePurgeExpired()}
          onOpenPlaceholders={() => setIsPlaceholderModalOpen(true)}
          onOpenImport={() => setIsImportModalOpen(true)}
          onCreateBelge={handleCreateBelge}
        />

        <BelgelerimGrid
          loading={loading}
          belgeler={filteredBelgeler}
          activeFilter={activeFilter}
          onOpenBelge={(id) => {
            setActiveBelgeId(id)
            setIsEditorOpen(true)
          }}
          onCreateBelge={handleCreateBelge}
          onCreateSampleDoc={() => void handleCreateSampleDoc()}
          onToggleFavori={(b) => void handleToggleFavori(b)}
          onToggleArsiv={(b) => void handleToggleArsiv(b)}
          onTrashBelge={(id) => void handleTrashBelge(id)}
          onRestoreBelge={(id) => void handleRestoreBelge(id)}
          onPermanentDelete={(id) => void handlePermanentDelete(id)}
        />
      </div>

      {isEditorOpen && activeBelgeId && (
        <BelgeEditorModal
          isOpen={isEditorOpen}
          onClose={() => {
            setIsEditorOpen(false)
            setActiveBelgeId(null)
          }}
          belgeId={activeBelgeId}
          gruplar={gruplar}
          onSaved={() => void loadData()}
        />
      )}

      <YerTutucuYonetimiModal
        isOpen={isPlaceholderModalOpen}
        onClose={() => setIsPlaceholderModalOpen(false)}
      />

      <PaketIceAktarModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => void loadData()}
      />

      <NewBelgeDialog
        isOpen={showNewBelgeModal}
        gruplar={gruplar}
        ad={newBelgeAd}
        grupId={newBelgeGrupId}
        isSubmitting={isSubmittingBelge}
        onAdChange={setNewBelgeAd}
        onGrupChange={setNewBelgeGrupId}
        onClose={() => setShowNewBelgeModal(false)}
        onSubmit={(e) => void handleConfirmCreateBelge(e)}
      />

      <GrupFormDialog
        isOpen={showGrupModal}
        grupForm={grupForm}
        onChange={setGrupForm}
        onClose={() => setShowGrupModal(false)}
        onSubmit={(e) => void handleSaveGrup(e)}
      />
    </div>
  )
}
