import React from "react";
import { Package } from "lucide-react";
import { SubScreen } from "../../../SubScreens.screen";
import { STEP_LABELS } from "../../../../../constants/stepLabels";
import { MalzemeEkleModal } from "../../components/MalzemeListesi/MalzemeEkleModal";
import { MalzemeTablosu } from "../../components/MalzemeListesi/MalzemeTablosu";
import { DossierDiagnosticsBanner } from "../components/DossierDiagnosticsBanner";
import { ButceSorgusuTakipCard } from "./components/ButceSorgusuTakipCard";
import { useHazirlikVeIhtiyac } from "./hooks";

export function HazirlikVeIhtiyac(): React.JSX.Element {
  const {
    activeDosyaId,
    activeDosya,
    activeStarredDocs,
    sablons,
    stageSablons,
    dagitimSablons,
    ciktiLoading,
    previewModalOpen,
    setPreviewModalOpen,
    previewData,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled,
    malzemeState,
    isYapim,
    isHizmet,
  } = useHazirlikVeIhtiyac();

  return (
    <SubScreen
      title={isYapim
        ? "İmalat / Poz Listesi & Maliyet & Onay"
        : isHizmet
        ? "Hizmet Listesi & Maliyet & Onay"
        : STEP_LABELS.STEP_1}
      icon={Package}
      description={isYapim
        ? "Dosyanıza ait inşaat, tesisat ve onarım imalat kalemlerini (Bakanlık/ÇŞB Poz No) ekleyebilir, yaklaşık maliyet ve onay süreçlerini yönetebilirsiniz."
        : isHizmet
        ? "Dosyanıza ait hizmet kalemlerini ve faaliyet kapsamını ekleyebilir, piyasa fiyat araştırması ve onay süreçlerini yönetebilirsiniz."
        : "Dosyanıza malzeme ve tüketim kalemi ekleyebilir ve yönetebilirsiniz. Son Alım Fiyat Cetveli şablonu sayesinde geçmiş alım analiz verileri otomatik listelenir."}
      previewDocumentId={previewModalOpen && previewData?.dosyaAdi
        ? previewData.dosyaAdi
        : null}
      onClosePreview={() => setPreviewModalOpen(false)}
    >
      <DossierDiagnosticsBanner ekran="hazirlik" />
      <MalzemeEkleModal state={malzemeState} activeDosya={activeDosya} />

      <MalzemeTablosu
        state={malzemeState}
        stageSablons={stageSablons}
        dagitimSablons={dagitimSablons}
        sablons={sablons}
        onSablonClick={handleOpenPreviewForSablon}
        ciktiLoading={ciktiLoading}
        activeStarredDocs={activeStarredDocs}
        onQuickPrint={quickPrint}
        onExport={quickExport}
        onOpenExternal={quickOpenExternal}
        isSablonDisabled={isSablonDisabled}
        activeDosya={activeDosya}
        activeDosyaId={activeDosyaId}
      />

      <ButceSorgusuTakipCard
        activeDosyaId={activeDosyaId}
        defaultButceYili={activeDosya?.butce_yili}
        onOpenButceSorgusu={
          (() => {
            const sablon = sablons.find((s) =>
              (s.dosya_adi || "").toLowerCase().includes("butce")
            );
            return sablon
              ? () => handleOpenPreviewForSablon(sablon, sablon.ad || "Bütçe Sorgusu")
              : undefined;
          })()
        }
      />
    </SubScreen>
  );
}
