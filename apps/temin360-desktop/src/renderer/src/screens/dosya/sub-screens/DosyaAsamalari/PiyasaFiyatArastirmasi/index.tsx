import React from "react";
import { PackageSearch } from "lucide-react";
import { SubScreen } from "../../../SubScreens.screen";
import { FirmaSecmeModali } from "../components/FirmaSecmeModali";
import { PiyasaFiyatArastirmasiForm } from "../components/PiyasaFiyatArastirmasiForm";
import { DossierDiagnosticsBanner } from "../components/DossierDiagnosticsBanner";
import {
  PiyasaControlHeader,
  PiyasaWarningModals,
  PiyasaWorkArea,
} from "./components";
import {
  usePiyasaFiyatArastirmasiLogic,
  usePiyasaFiyatArastirmasiScreen,
} from "./hooks";

export function PiyasaFiyatArastirmasi(): React.JSX.Element {
  const logic = usePiyasaFiyatArastirmasiLogic();
  const screen = usePiyasaFiyatArastirmasiScreen(logic);

  const {
    sablonsContext: { previewModalOpen, setPreviewModalOpen, previewData },
    invitedFirms,
    allPoolFirms,
    isFormOpen,
    setIsFormOpen,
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
    lowestTotalFirmaId,
    isEditingFirms,
    setIsEditingFirms,
    maliyetCetveliTarihi,
    setMaliyetCetveliTarihi,
    tutanakTarihi,
    setTutanakTarihi,
    formMode,
    syncTutanak,
    setSyncTutanak,
    setLowestFirmAsWinner,
    setSetLowestFirmAsWinner,
    manualWinnerFirmaId,
    setManualWinnerFirmaId,
    belgeleriKaydet,
    setBelgeleriKaydet,
    handleSetWinnerFirma,
    piyasaFiyatOnayTarihi,
    togglePiyasaFiyatOnay,
  } = logic;

  return (
    <SubScreen
      title="Teklifler & Piyasa Fiyat Araştırması"
      icon={PackageSearch}
      description={
        screen.showEditableMatrix
          ? ""
          : "Tedarikçi teklif mektupları hazırlayabilir, toplanan teklifleri fiyat araştırma tablosuna girerek en uygun teklifleri ve yaklaşık maliyeti belirleyebilirsiniz."
      }
      previewDocumentId={previewModalOpen && previewData?.dosyaAdi
        ? previewData.dosyaAdi
        : null}
      selectedFirma={previewData?.selectedFirma}
      invitedFirms={invitedFirms}
      onClosePreview={(): void => setPreviewModalOpen(false)}
    >
      {!isFormOpen
        ? (
          <div className="flex flex-col gap-3.5 animate-in fade-in duration-200 pb-16">
            <DossierDiagnosticsBanner ekran="piyasa" />
            <PiyasaControlHeader
              activeWinnerFirma={screen.activeWinnerFirma}
              lowestBidFirm={screen.lowestBidFirm}
              isApproved={screen.isApproved}
              piyasaFiyatOnayTarihi={piyasaFiyatOnayTarihi}
              isLowestBasis={screen.isLowestBasis}
              isLowestAlreadyWinner={screen.isLowestAlreadyWinner}
              handleSetWinnerFirma={handleSetWinnerFirma}
              onOpenResetConfirm={(): void =>
                screen.setIsResetConfirmOpen(true)}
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
          </div>
        )
        : (
          <PiyasaFiyatArastirmasiForm
            formMode={formMode}
            setIsFormOpen={setIsFormOpen}
            activeFormTab={screen.activeFormTab}
            setActiveFormTab={screen.setActiveFormTab}
            hesaplamaEsasi={hesaplamaEsasi}
            setHesaplamaEsasi={setHesaplamaEsasi}
            invitedFirms={invitedFirms}
            items={items}
            bids={bids}
            getEstimatedCostTotal={getEstimatedCostTotal}
            handleSaveToDosya={handleSaveToDosya}
            maliyetCetveliTarihi={maliyetCetveliTarihi}
            setMaliyetCetveliTarihi={setMaliyetCetveliTarihi}
            tutanakTarihi={tutanakTarihi}
            setTutanakTarihi={setTutanakTarihi}
            syncTutanak={syncTutanak}
            setSyncTutanak={setSyncTutanak}
            setLowestFirmAsWinner={setLowestFirmAsWinner}
            setSetLowestFirmAsWinner={setSetLowestFirmAsWinner}
            manualWinnerFirmaId={manualWinnerFirmaId}
            setManualWinnerFirmaId={setManualWinnerFirmaId}
            belgeleriKaydet={belgeleriKaydet}
            setBelgeleriKaydet={setBelgeleriKaydet}
            isEditingFirms={isEditingFirms}
            setIsEditingFirms={setIsEditingFirms}
            setIsFirmModalOpen={setIsFirmModalOpen}
            lowestTotalFirmaId={lowestTotalFirmaId}
            handleRemoveFirm={handleRemoveFirm}
            getLowestBidInfo={getLowestBidInfo}
            getAverageBid={getAverageBid}
            handlePriceChange={handlePriceChange}
            isFormFullscreen={screen.isFormFullscreen}
          />
        )}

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
    </SubScreen>
  );
}

export default PiyasaFiyatArastirmasi;
