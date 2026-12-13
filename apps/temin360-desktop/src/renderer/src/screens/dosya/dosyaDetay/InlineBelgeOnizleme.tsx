import React from "react";
import {
  Download,
  ExternalLink,
  Maximize2,
  Printer,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useDocumentPreviewData } from "../components/DocumentPreviewModalV3/hooks/useDocumentPreviewData";
import { DocumentPreviewCanvas } from "../components/DocumentPreviewModalV3/components/DocumentPreviewCanvas";

interface InlineBelgeOnizlemeProps {
  templateId: string;
  dosyaId?: number | null;
  docTitle?: string;
  onOpenFull?: () => void;
}

/**
 * Dosya Detayı Belgeler sekmesinde gerçek DocumentEngine şablonunu
 * canlı dosya verisi ve kayıtlı snapshot ile satır içi A4 önizleme olarak çizer.
 */
export function InlineBelgeOnizleme({
  templateId,
  dosyaId,
  docTitle,
  onOpenFull,
}: InlineBelgeOnizlemeProps): React.JSX.Element {
  const {
    isLoading,
    selectedDocId,
    ActiveComponent,
    formData,
    setFormData,
    personelListesi,
    firmaListesi,
    birimListesi,
    localShowLogoLeft,
    localShowLogoRight,
    orientation,
    previewScale,
    zoomMode,
    setZoomMode,
    manualZoom,
    setManualZoom,
    previewContainerRef,
    isPrinting,
    handlePrint,
    handlePdf,
    handleRefreshFromDb,
  } = useDocumentPreviewData({
    isOpen: true,
    documentId: templateId,
    dosyaId: dosyaId ?? undefined,
  });

  const effectivePercent = Math.round((previewScale || 1) * 100);

  const handleZoomOut = (): void => {
    const base = zoomMode === "manual" ? manualZoom : previewScale || 1;
    const next = Math.max(0.4, Math.round((base - 0.1) * 100) / 100);
    setZoomMode("manual");
    setManualZoom(next);
  };

  const handleZoomIn = (): void => {
    const base = zoomMode === "manual" ? manualZoom : previewScale || 1;
    const next = Math.min(2.0, Math.round((base + 0.1) * 100) / 100);
    setZoomMode("manual");
    setManualZoom(next);
  };

  const handleZoomFit = (): void => {
    setZoomMode("auto");
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-950">
      {/* Mini araç çubuğu: zoom, canlı yenileme, PDF, gerçek yazdırma ve tam ekran düzenleme */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <span className="truncate text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Canlı Belge Önizleme · {docTitle || selectedDocId || templateId}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Yakınlaştır / Uzaklaştır / Sığdır */}
          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={effectivePercent <= 40}
              className="rounded-md p-1 text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
              title="Uzaklaştır"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleZoomFit}
              className="min-w-[44px] rounded-md px-1.5 py-0.5 text-center font-mono text-[11px] font-bold text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              title="Sayfaya sığdır"
            >
              %{effectivePercent}
            </button>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={effectivePercent >= 200}
              className="rounded-md p-1 text-slate-600 hover:bg-white hover:text-slate-900 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
              title="Yakınlaştır"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            {zoomMode === "manual" && (
              <button
                type="button"
                onClick={handleZoomFit}
                className="rounded-md p-1 text-blue-600 hover:bg-white dark:text-blue-400 dark:hover:bg-slate-700 cursor-pointer"
                title="Ekrana sığdır"
              >
                <Maximize2 className="h-3 w-3" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleRefreshFromDb()}
            disabled={isLoading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            title="Veritabanından güncel dosya verileriyle yenile"
          >
            <RefreshCw className={`h-3 w-3 ${isLoading ? "animate-spin" : ""}`} />
            <span>Yenile</span>
          </button>
          <button
            type="button"
            onClick={() => void handlePdf()}
            disabled={isLoading || isPrinting}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            title="PDF olarak dışa aktar"
          >
            <Download className="h-3 w-3" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => void handlePrint()}
            disabled={isLoading || isPrinting}
            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-600 hover:text-white disabled:opacity-50 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 cursor-pointer"
            title="Belgeyi yazdır"
          >
            <Printer className="h-3 w-3" />
            <span>{isPrinting ? "Hazırlanıyor..." : "Yazdır"}</span>
          </button>
          {onOpenFull && (
            <button
              type="button"
              onClick={onOpenFull}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white cursor-pointer"
              title="Tam ekran belge düzenleyicide aç"
            >
              <ExternalLink className="h-3 w-3" />
              <span>Aç</span>
            </button>
          )}
        </div>
      </div>

      {/* Gerçek DocumentEngine A4 Önizleme Tuvali */}
      <div className="h-[68vh] min-h-[560px] w-full overflow-auto">
        <DocumentPreviewCanvas
          isLoading={isLoading}
          previewContainerRef={previewContainerRef}
          previewScale={previewScale}
          orientation={orientation}
          ActiveComponent={ActiveComponent}
          selectedDocId={selectedDocId}
          isEditingMode={false}
          formData={formData}
          setFormData={setFormData}
          personelListesi={personelListesi}
          firmaListesi={firmaListesi}
          birimListesi={birimListesi}
          localShowLogoLeft={localShowLogoLeft}
          localShowLogoRight={localShowLogoRight}
        />
      </div>
    </div>
  );
}
