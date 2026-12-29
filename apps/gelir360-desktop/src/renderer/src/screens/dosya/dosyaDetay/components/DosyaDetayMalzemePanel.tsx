import React from "react";
import { MalzemeEkleModal } from "../../sub-screens/components/MalzemeListesi/MalzemeEkleModal";
import { MalzemeTablosu } from "../../sub-screens/components/MalzemeListesi/MalzemeTablosu";
import { DossierDiagnosticsBanner } from "../../sub-screens/DosyaAsamalari/components/DossierDiagnosticsBanner";
import { useHazirlikVeIhtiyac } from "../../sub-screens/DosyaAsamalari/HazirlikVeIhtiyac/hooks";

/**
 * 1. Adım (Hazırlık ve İhtiyaç) Malzeme / Hizmet / Poz listesi ve yönetim panelini
 * Dosya Detayı V2 içinde doğrudan kullanır.
 */
export function DosyaDetayMalzemePanel(): React.JSX.Element {
  const {
    activeDosyaId,
    activeDosya,
    activeStarredDocs,
    sablons,
    stageSablons,
    dagitimSablons,
    ciktiLoading,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled,
    malzemeState,
  } = useHazirlikVeIhtiyac();

  return (
    <div className="flex flex-col gap-3">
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
    </div>
  );
}
