/* eslint-disable */
import React from "react";
import { useNavigate } from "@tanstack/react-router";
import { APP_ROUTES } from "../../../constants/routeConstants";
import { useTabStore } from "../../../store/tabStore";
import type { TeminDosyasi } from "../../dosyalar/dosyalar.hooks";

import { useTakip } from "./components/useTakip";
import { useTakipScreenActions } from "./components/useTakipScreenActions";
import { TakipHeader, type TakipViewMode } from "./components/TakipHeader";
import { TakipGenelMetrikView } from "./components/TakipGenelMetrikView";
import { TakipKanbanBoard } from "./components/TakipKanbanBoard";
import { TakipGridView } from "./components/TakipGridView";
import { TakipListView } from "./components/TakipListView";
import { TakipScreenModals } from "./components/TakipScreenModals";
import DosyaDetayScreen from "../../dosya/dosyaDetay/DosyaDetayScreen";

export function TakipScreen(): React.JSX.Element {
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const takip = useTakip();
  const {
    activeDosyaId,
    setActiveDosyaId,
    activeDosya,
    dosyalar,
    dbBelgeler,
    allBelgeler,
    kalemler,
    firmalar,
    komisyonlar,
    stages,
    dbAsamalar,
    STAGE_ROUTES,
    formatCurrency,
    handleEditDosya,
  } = takip;

  const actions = useTakipScreenActions({
    activeDosyaId,
    setActiveDosyaId,
    activeDosya,
    dosyalar,
  });

  const openSurec = (d: TeminDosyasi) => {
    setActiveDosyaId(d.id);
    const route = STAGE_ROUTES[d.durum_asama_id || 1] ||
      "/dosya/hazirlik-ve-ihtiyac";
    navigate({ to: route });
  };

  const openEdit = (dosyaId: number) => {
    navigate({ to: `${APP_ROUTES.YENI_DOSYA}?id=${dosyaId}` });
  };

  const openWizard = (targetStage = 1) => {
    navigate({
      to: APP_ROUTES.YENI_DOSYA,
      search: { initialStage: targetStage },
    });
  };

  const sharedBoardActions = {
    activeDosyaId,
    setActiveDosyaId: (id: number | null) => setActiveDosyaId(id),
    formatCurrency,
    onOpenDetail: actions.handleOpenDetailModal,
    onOpenSurec: openSurec,
    onEdit: openEdit,
    searchQuery: actions.searchQuery,
    setSearchQuery: actions.setSearchQuery,
    selectedYil: actions.selectedYil,
    setSelectedYil: actions.setSelectedYil,
    selectedTur: actions.selectedTur,
    setSelectedTur: actions.setSelectedTur,
    openMenuId: actions.openMenuId,
    setOpenMenuId: actions.setOpenMenuId,
    handleOpenInNewWindow: actions.handleOpenInNewWindowCustom,
    handleUpdateStatus: actions.handleUpdateStatus,
    handleEkapGonder: actions.handleEkapGonder,
    handleKilidiAc: actions.handleKilidiAc,
    handleOpenAI: actions.handleOpenAI,
    handleDelete: actions.handleDeleteDosyaItem,
    handleHardDelete: actions.handleHardDelete,
    handleOpenMaliyetAyarlari: actions.handleOpenMaliyetAyarlari,
  };

  const openDosyaDetayRoute = (dosyaId?: number) => {
    if (dosyaId) setActiveDosyaId(dosyaId);
    addTab(APP_ROUTES.DOSYA_DETAY);
    navigate({ to: APP_ROUTES.DOSYA_DETAY });
  };

  const handleSetViewMode = (mode: TakipViewMode) => {
    if (mode === "detay") {
      openDosyaDetayRoute();
      return;
    }
    actions.setViewMode(mode);
  };

  const isKanban = actions.viewMode === "kanban";

  return (
    <div
      className={`flex flex-col gap-3.5 w-full max-w-[1600px] mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500 ${
        isKanban ? "h-[calc(100vh-7rem)] min-h-0" : "pb-6"
      }`}
    >
      <div className="shrink-0">
        <TakipHeader
          activeDosya={activeDosya}
          onEditClick={handleEditDosya}
          activeView={actions.viewMode}
          setActiveView={handleSetViewMode}
          onOpenAI={() => actions.handleOpenAI()}
          onGoToDetayTab={() => openDosyaDetayRoute()}
          onOpenWizard={() => openWizard(1)}
        />
      </div>

      {actions.viewMode === "kanban" && (
        <div className="flex flex-col flex-1 min-h-0">
          <TakipKanbanBoard
            dosyalar={dosyalar}
            onOpenWizard={(targetStage) => openWizard(targetStage || 1)}
            {...sharedBoardActions}
          />
        </div>
      )}

      {actions.viewMode === "grid" && (
        <TakipGridView
          dosyalar={actions.filteredDosyalar}
          uniqueYillar={actions.uniqueYillar}
          totalCount={dosyalar.length}
          onOpenWizard={() => openWizard(1)}
          {...sharedBoardActions}
        />
      )}

      {actions.viewMode === "list" && (
        <TakipListView
          dosyalar={actions.filteredDosyalar}
          uniqueYillar={actions.uniqueYillar}
          totalCount={dosyalar.length}
          onOpenWizard={() => openWizard(1)}
          {...sharedBoardActions}
        />
      )}

      {actions.viewMode === "detay" && <DosyaDetayScreen />}

      {actions.viewMode === "metrik" && (
        <TakipGenelMetrikView
          activeDosya={activeDosya}
          dosyalar={dosyalar}
          allBelgeler={allBelgeler}
          kalemler={kalemler}
          firmalar={firmalar}
          dbBelgeler={dbBelgeler}
          komisyonlar={komisyonlar}
          stages={stages}
          dbAsamalar={dbAsamalar}
          formatCurrency={formatCurrency}
          onGoToDetail={() => openDosyaDetayRoute()}
          onOpenKanban={() => actions.setViewMode("kanban")}
          setActiveDosyaId={(id) => {
            openDosyaDetayRoute(id);
          }}
        />
      )}

      <TakipScreenModals
        isDetailModalOpen={actions.isDetailModalOpen}
        onCloseDetailModal={actions.handleCloseDetailModal}
        selectedDetailDosya={actions.selectedDetailDosya}
        formatCurrency={formatCurrency}
        onEditDosya={(dosyaId) => {
          actions.handleCloseDetailModal();
          openEdit(dosyaId);
        }}
        onOpenSurec={(d) => {
          actions.handleCloseDetailModal();
          openSurec(d);
        }}
        onDosyaUpdated={actions.handleDosyaUpdatedInModal}
        onGoToDetailTab={(d) => {
          actions.handleCloseDetailModal();
          openDosyaDetayRoute(d.id);
        }}
        handleOpenInNewWindow={actions.handleOpenInNewWindowCustom}
        handleOpenMaliyetAyarlari={actions.handleOpenMaliyetAyarlari}
        handleOpenAI={actions.handleOpenAI}
        handleUpdateStatus={actions.handleUpdateStatus}
        handleEkapGonder={actions.handleEkapGonder}
        handleKilidiAc={actions.handleKilidiAc}
        handleDelete={actions.handleDeleteDosyaItem}
        handleHardDelete={actions.handleHardDelete}
        showAIModal={actions.showAIModal}
        selectedFileForAI={actions.selectedFileForAI}
        institutionName={actions.activeMeta?.institution}
        onCloseAI={() => {
          actions.setShowAIModal(false);
          actions.setSelectedFileForAI(null);
        }}
        ekapModalOpen={actions.ekapModalOpen}
        ekapInputVal={actions.ekapInputVal}
        setEkapInputVal={actions.setEkapInputVal}
        onCloseEkap={() => actions.setEkapModalOpen(false)}
        onSubmitEkap={actions.handleEkapGonderSubmit}
        selectedDosyaForMaliyet={actions.selectedDosyaForMaliyet}
        setSelectedDosyaForMaliyet={actions.setSelectedDosyaForMaliyet}
        onSaveMaliyetAyarlari={actions.handleSaveMaliyetAyarlari}
      />
    </div>
  );
}

export default TakipScreen;
