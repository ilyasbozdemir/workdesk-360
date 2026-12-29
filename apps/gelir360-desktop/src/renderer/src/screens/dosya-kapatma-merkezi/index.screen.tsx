import React, { useMemo } from "react";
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
    printMap,
    stats,
    sortedItems,
    filterTabs,
    loadDossiers,
    handleNormalizeTeminNos,
    handleOpenDossier,
    handleOpenPrintCenter,
    handleToggleLock,
    handleCloseAndLock,
    handleBulkCloseAndLock,
    handleBulkUnlock,
    openEkapEditor,
    closeEkapEditor,
    saveEkapInfo,
    toggleSelect,
    toggleSelectAll,
    clearSelection,
  } = useDosyaKapatmaMerkeziScreen();

  const selectableIds = useMemo(
    () => sortedItems.map((item) => item.id),
    [sortedItems],
  );

  const selectedOpenCount = useMemo(
    () =>
      sortedItems.filter((item) => selectedIds.includes(item.id) && !item.isLocked)
        .length,
    [sortedItems, selectedIds],
  );

  const selectedLockedCount = useMemo(
    () =>
      sortedItems.filter((item) => selectedIds.includes(item.id) && item.isLocked)
        .length,
    [sortedItems, selectedIds],
  );

  const selectedInViewCount = useMemo(
    () => selectableIds.filter((id) => selectedIds.includes(id)).length,
    [selectableIds, selectedIds],
  );

  const allSelectedInView =
    selectableIds.length > 0 && selectedInViewCount === selectableIds.length;
  const someSelectedInView =
    selectedInViewCount > 0 && selectedInViewCount < selectableIds.length;

  const hasActiveFilter = activeTab !== "all" || searchTerm.trim().length > 0;

  const viewProps = {
    items: sortedItems,
    printMap,
    selectedIds,
    selectableIds,
    allSelectedInView,
    someSelectedInView,
    busyId,
    sortKey,
    sortDir,
    onSortChange: handleSortChange,
    onToggleSelect: toggleSelect,
    onToggleSelectAll: toggleSelectAll,
    onOpenDossier: handleOpenDossier,
    onOpenPrintCenter: handleOpenPrintCenter,
    onEditEkap: openEkapEditor,
    onToggleLock: (item: Parameters<typeof handleToggleLock>[0]) =>
      void handleToggleLock(item),
    onCloseAndLock: (item: Parameters<typeof handleCloseAndLock>[0]) =>
      void handleCloseAndLock(item),
  };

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
        {loading ? (
          <ClosingLoadingState viewMode={viewMode} />
        ) : sortedItems.length === 0 ? (
          <ClosingEmptyState
            hasActiveFilter={hasActiveFilter}
            onClearFilters={() => {
              setActiveTab("all");
              setSearchTerm("");
            }}
          />
        ) : (
          <ClosingViewProvider viewMode={viewMode} viewProps={viewProps} />
        )}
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
