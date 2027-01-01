import React from "react";
import { useDosyaKapatmaMerkeziScreen } from "./index.hooks";
import { ClosingHeaderCard } from "./components/ClosingHeaderCard";
import { ClosingStatusBanner } from "./components/ClosingStatusBanner";
import { ClosingKpiCards } from "./components/ClosingKpiCards";
import { ClosingToolbar } from "./components/ClosingToolbar";
import { ClosingBulkBar } from "./components/ClosingBulkBar";
import {
  ClosingEmptyState,
  ClosingLoadingState,
} from "./components/ClosingEmptyAndLoading";
import { ClosingViewProvider } from "./components/ClosingViewProvider";
import { EkapEditorModal } from "./components/EkapEditorModal";

export default function DosyaKapatmaMerkeziScreen(): React.JSX.Element {
  const {
    loading,
    busyId,
    normalizingTeminNos,
    bareTeminNoCount,
    error,
    setError,
    statusMessage,
    setStatusMessage,
    activeTab,
    setActiveTab,
    searchTerm,
    setSearchTerm,
    selectedIds,
    viewMode,
    setViewMode,
    sortKey,
    sortDir,
    handleSortChange,
    toggleSortDirection,
    ekapEditing,
    ekapNoInput,
    setEkapNoInput,
    ekapSentInput,
    setEkapSentInput,
    closingInfo,
    timingBadge,
    stats,
    sortedItems,
    filterTabs,
    selectableIds,
    selectedOpenCount,
    selectedLockedCount,
    allSelectedInView,
    hasActiveFilter,
    viewProps,
    loadDossiers,
    handleNormalizeTeminNos,
    handleBulkCloseAndLock,
    handleBulkUnlock,
    closeEkapEditor,
    saveEkapInfo,
    toggleSelectAll,
    clearSelection,
  } = useDosyaKapatmaMerkeziScreen();

  return (
    <div className="flex flex-col gap-4 w-full max-w-412.5 mx-auto pb-12 text-slate-800 dark:text-slate-100">
      <ClosingHeaderCard
        closingInfo={closingInfo}
        timingBadge={timingBadge}
        stats={stats}
        loading={loading}
        selectedCount={selectedIds.length}
        bareTeminNoCount={bareTeminNoCount}
        normalizingTeminNos={normalizingTeminNos}
        onNormalizeTeminNos={() => void handleNormalizeTeminNos()}
        onRefresh={() => void loadDossiers()}
        onBulkCloseAndLock={() => void handleBulkCloseAndLock()}
      />

      <ClosingStatusBanner
        error={error}
        statusMessage={statusMessage}
        onDismissError={() => setError(null)}
        onDismissStatus={() => setStatusMessage(null)}
      />

      <ClosingKpiCards
        stats={stats}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      <ClosingToolbar
        filterTabs={filterTabs}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        sortKey={sortKey}
        sortDir={sortDir}
        onSortChange={handleSortChange}
        onToggleSortDirection={toggleSortDirection}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        totalCount={sortedItems.length}
        loading={loading}
      />

      <ClosingBulkBar
        selectedCount={selectedIds.length}
        selectedOpenCount={selectedOpenCount}
        selectedLockedCount={selectedLockedCount}
        allSelectedInView={allSelectedInView}
        selectableCount={selectableIds.length}
        onToggleSelectAll={() => toggleSelectAll(selectableIds)}
        onClearSelection={clearSelection}
        onBulkCloseAndLock={() => void handleBulkCloseAndLock()}
        onBulkUnlock={() => void handleBulkUnlock()}
      />

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        {loading
          ? <ClosingLoadingState viewMode={viewMode} />
          : sortedItems.length === 0
          ? (
            <ClosingEmptyState
              hasActiveFilter={hasActiveFilter}
              onClearFilters={() => {
                setActiveTab("all");
                setSearchTerm("");
              }}
            />
          )
          : <ClosingViewProvider viewMode={viewMode} viewProps={viewProps} />}
      </div>

      <EkapEditorModal
        item={ekapEditing}
        ekapNoInput={ekapNoInput}
        setEkapNoInput={setEkapNoInput}
        ekapSentInput={ekapSentInput}
        setEkapSentInput={setEkapSentInput}
        isSaving={ekapEditing !== null && busyId === ekapEditing.id}
        onClose={closeEkapEditor}
        onSave={() => void saveEkapInfo()}
      />
    </div>
  );
}
