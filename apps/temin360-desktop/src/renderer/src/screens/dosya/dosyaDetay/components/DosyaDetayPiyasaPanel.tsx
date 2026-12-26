import React from "react";
import { DossierDiagnosticsBanner } from "../../sub-screens/DosyaAsamalari/components/DossierDiagnosticsBanner";
import { FirmaSecmeModali } from "../../sub-screens/DosyaAsamalari/components/FirmaSecmeModali";
import {
  PiyasaControlHeader,
  PiyasaWarningModals,
  PiyasaWorkArea,
} from "../../sub-screens/DosyaAsamalari/PiyasaFiyatArastirmasi/components";
import {
  usePiyasaFiyatArastirmasiLogic,
  usePiyasaFiyatArastirmasiScreen,
} from "../../sub-screens/DosyaAsamalari/PiyasaFiyatArastirmasi/hooks";

export interface DosyaDetayPiyasaPanelProps {
  initialSection?: "firms" | "matrix";
  hideSectionTabs?: boolean;
}

/**
 * 2. Adım (Piyasa Fiyat Araştırması) İstekli Firmalar ve Fiyat Matrisi
 * yönetim panelini Dosya Detayı V2 içinde doğrudan kullanır.
 */
export function DosyaDetayPiyasaPanel({
  initialSection = "firms",
  hideSectionTabs = false,
}: DosyaDetayPiyasaPanelProps): React.JSX.Element {
  const logic = usePiyasaFiyatArastirmasiLogic();
  const screen = usePiyasaFiyatArastirmasiScreen(logic, { initialSection });

  const {
    invitedFirms,
    allPoolFirms,
    items,
    bids,
    hesaplamaEsasi,
    setHesaplamaEsasi,
    isFirmModalOpen,
    setIsFirmModalOpen,
    selectedFirmIds,
    setSelectedFirmIds,
    modalSearchQuery,
    setModalSearchQuery,
    handleBulkAddFirms,
    handleAddSingleFirm,
    handleCreateNewFirm,
    handleRemoveFirm,
    handlePriceChange,
    handleClearBids,
    getLowestBidInfo,
    getAverageBid,
    getEstimatedCostTotal,
    handleSaveToDosya,
    manualWinnerFirmaId,
    handleSetWinnerFirma,
    piyasaFiyatOnayTarihi,
    togglePiyasaFiyatOnay,
  } = logic;

  return (
    <div className="flex flex-col gap-3">
      <DossierDiagnosticsBanner ekran="piyasa" />

      <PiyasaControlHeader
        activeWinnerFirma={screen.activeWinnerFirma}
        lowestBidFirm={screen.lowestBidFirm}
        isApproved={screen.isApproved}
        piyasaFiyatOnayTarihi={piyasaFiyatOnayTarihi}
        isLowestBasis={screen.isLowestBasis}
        isLowestAlreadyWinner={screen.isLowestAlreadyWinner}
        handleSetWinnerFirma={handleSetWinnerFirma}
        onOpenResetConfirm={(): void => screen.setIsResetConfirmOpen(true)}
        handleOpenSablonByDosyaAdi={screen.handleOpenSablonByDosyaAdi}
        handleOpenEkapSorgu={screen.handleOpenEkapSorgu}
        disableDocumentGuidance={screen.disableDocumentGuidance}
        activeSection={screen.activeSection}
        setActiveSection={screen.setActiveSection}
        itemsCount={items.length}
        invitedFirmsCount={invitedFirms.length}
        handleProtectedAction={screen.handleProtectedAction}
        showEditableMatrix={screen.showEditableMatrix}
        hasPricesEntered={screen.hasPricesEntered}
        setIsEditingPrices={screen.setIsEditingPrices}
        handleSaveToDosya={handleSaveToDosya}
        setIsFirmModalOpen={setIsFirmModalOpen}
        togglePiyasaFiyatOnay={togglePiyasaFiyatOnay}
        hideSectionTabs={hideSectionTabs}
        onRequestUnlockAndEdit={(): void => {
          screen.setIsWarningModalOpen(true);
          screen.setPendingAction(() => () => {
            screen.setActiveSection("matrix");
            screen.setIsEditingPrices(true);
          });
        }}
      />

      <PiyasaWorkArea
        activeSection={screen.activeSection}
        setActiveSection={screen.setActiveSection}
        setIsEditingPrices={screen.setIsEditingPrices}
        showEditableMatrix={screen.showEditableMatrix}
        isApproved={screen.isApproved}
        invitedFirms={invitedFirms}
        items={items}
        bids={bids}
        getEstimatedCostTotal={getEstimatedCostTotal}
        getLowestBidInfo={getLowestBidInfo}
        getAverageBid={getAverageBid}
        handlePriceChange={handlePriceChange}
        handleClearBids={handleClearBids}
        hesaplamaEsasi={hesaplamaEsasi}
        setHesaplamaEsasi={setHesaplamaEsasi}
        handleSaveToDosya={handleSaveToDosya}
        manualWinnerFirmaId={manualWinnerFirmaId}
        handleSetWinnerFirma={handleSetWinnerFirma}
        handleProtectedAction={screen.handleProtectedAction}
        formattedFirms={screen.formattedFirms}
        firmaColumns={screen.firmaColumns}
        handleCreateNewFirm={handleCreateNewFirm}
        handleOpenSablonByDosyaAdi={screen.handleOpenSablonByDosyaAdi}
        handleOpenEkapSorgu={screen.handleOpenEkapSorgu}
        setIsFirmModalOpen={setIsFirmModalOpen}
        handleRemoveFirm={handleRemoveFirm}
        handleAddSingleFirm={handleAddSingleFirm}
      />

      <PiyasaWarningModals
        isWarningModalOpen={screen.isWarningModalOpen}
        onCancelWarning={(): void => {
          screen.setIsWarningModalOpen(false);
          screen.setPendingAction(null);
        }}
        onConfirmWarning={screen.handleConfirmWarning}
        isResetConfirmOpen={screen.isResetConfirmOpen}
        onCancelReset={(): void => screen.setIsResetConfirmOpen(false)}
        onConfirmReset={(): void => {
          screen.handleProtectedAction(() => {
            if (handleSetWinnerFirma) {
              handleSetWinnerFirma(null);
            }
          });
          screen.setIsResetConfirmOpen(false);
        }}
      />

      <FirmaSecmeModali
        isOpen={isFirmModalOpen}
        onClose={(): void => setIsFirmModalOpen(false)}
        allPoolFirms={allPoolFirms}
        invitedFirms={invitedFirms}
        selectedFirmIds={selectedFirmIds}
        setSelectedFirmIds={setSelectedFirmIds}
        modalSearchQuery={modalSearchQuery}
        setModalSearchQuery={setModalSearchQuery}
        onAddFirms={handleBulkAddFirms}
      />
    </div>
  );
}
