import React from "react";
import { FileText, Layers } from "lucide-react";
import {
  IhtiyacListesiType,
  resolveTemplateKey,
  TEMPLATE_REGISTRY,
  TemplateComponentType,
  TemplateKey,
  toTrDate,
} from "@temin360/document-templates";
import {
  type DocumentDataLayers,
  DocumentRenderer,
  projectTemplateData,
  resolveDocument,
} from "@worksuite-360/document-engine";
import { Personel } from "../types";
import { TemplateOptionItem } from "../templateResolver";
import { useSettingsStore } from "../../../../../store/settingsStore";
import { formatDateString } from "../../../contextBuilder/dateHelpers";
import { useDocumentMasterLookups } from "../hooks/useDocumentMasterLookups";

interface DocumentPreviewCanvasProps {
  isLoading?: boolean;
  previewContainerRef: React.RefObject<HTMLDivElement | null>;
  previewScale: number;
  orientation: "portrait" | "landscape";
  ActiveComponent?: TemplateComponentType | null;
  selectedDocId?: string;
  dosyaId?: number | null;
  isEditingMode: boolean;
  formData: Partial<IhtiyacListesiType>;
  setFormData: React.Dispatch<
    React.SetStateAction<Partial<IhtiyacListesiType>>
  >;
  documentLayers?: DocumentDataLayers;
  personelListesi?: Personel[];
  firmaListesi?: any[];
  birimListesi?: any[];
  localShowLogoLeft: boolean;
  localShowLogoRight: boolean;
  onSelectTemplate?: (id: string) => void;
  templateOptions?: TemplateOptionItem[];
}

export function DocumentPreviewCanvas({
  isLoading,
  previewContainerRef,
  previewScale,
  orientation,
  ActiveComponent,
  selectedDocId,
  dosyaId,
  isEditingMode,
  formData,
  setFormData,
  documentLayers,
  personelListesi,
  firmaListesi,
  birimListesi,
  localShowLogoLeft,
  localShowLogoRight,
  onSelectTemplate,
  templateOptions = [],
}: DocumentPreviewCanvasProps): React.JSX.Element {
  // Veri değiştirme/seçim listeleri belge verisinden bağımsız ayrı sorguyla yalnızca düzenleme modunda çekilir
  const hasExplicitLookups = Boolean(
    (personelListesi && personelListesi.length > 0) ||
      (firmaListesi && firmaListesi.length > 0) ||
      (birimListesi && birimListesi.length > 0),
  );
  const separateLookups = useDocumentMasterLookups(
    isEditingMode && !hasExplicitLookups,
    dosyaId,
  );
  const resolvedKey = selectedDocId
    ? resolveTemplateKey(selectedDocId)
    : undefined;
  const effectiveTemplateKey: TemplateKey = resolvedKey || "ihtiyac_listesi";

  if (isLoading) {
    return (
      <div
        ref={previewContainerRef}
        className="flex-1 bg-slate-200/50 dark:bg-slate-950 flex justify-center items-center h-full py-8 custom-scrollbar min-h-0 min-w-0"
      >
        <div className="flex flex-col items-center justify-center text-slate-500 py-36 gap-3">
          <div className="w-9 h-9 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
            Belge Verileri Yükleniyor...
          </span>
          <span className="text-[11px] text-slate-400">
            Dosya ve mevzuat değişkenleri şablona aktarılıyor
          </span>
        </div>
      </div>
    );
  }

  if (!selectedDocId && !ActiveComponent) {
    return (
      <div
        ref={previewContainerRef}
        className="flex-1 bg-slate-200/50 dark:bg-slate-950 flex justify-center items-center h-full py-8 custom-scrollbar min-h-0 min-w-0"
      >
        <div className="flex flex-col items-center justify-center h-full text-slate-600 dark:text-slate-300 py-20 px-8 text-center max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4 border border-indigo-200 dark:border-indigo-800 shadow-sm">
            <Layers className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
            Görüntülenecek Belge Şablonunu Seçin
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
            Önizlemek veya düzenlemek istediğiniz belge şablonunu seçerek hemen
            çalışmaya başlayabilirsiniz.
          </p>
          {templateOptions && templateOptions.length > 0 && onSelectTemplate &&
            (
              <div className="grid grid-cols-1 gap-2 w-full max-w-md text-left">
                {templateOptions.slice(0, 6).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectTemplate(opt.id)}
                    className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 bg-white dark:bg-slate-900 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-all cursor-pointer group"
                  >
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                        {opt.title}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {opt.categoryLabel}
                      </span>
                    </div>
                    <FileText className="w-4 h-4 text-slate-400 group-hover:text-indigo-600" />
                  </button>
                ))}
              </div>
            )}
        </div>
      </div>
    );
  }

  // Issue #108: Şablona giden veri (Mustache/template data) temiz record + master -> view çözümlemesinden gelir;
  // master listeleri (personelListesi/firmaListesi/birimListesi) ve _live/_has runtime bayrakları data içine karıştırılmaz.
  const baseTemplateData: Record<string, any> = documentLayers
    ? {
        ...resolveDocument(documentLayers.record, documentLayers.master),
        ...documentLayers.view,
      }
    : { ...formData };

  const effectivePersonelListesi = isEditingMode
    ? personelListesi && personelListesi.length > 0
      ? personelListesi
      : separateLookups.personelListesi
    : [];
  const effectiveFirmaListesi = isEditingMode
    ? firmaListesi && firmaListesi.length > 0
      ? firmaListesi
      : separateLookups.firmaListesi
    : [];
  const effectiveBirimListesi = isEditingMode
    ? birimListesi && birimListesi.length > 0
      ? birimListesi
      : separateLookups.birimListesi
    : [];

  const rawSolLogo =
    documentLayers?.master.kurum?.solLogo ?? formData.solLogo ?? null;
  const rawSagLogo =
    documentLayers?.master.kurum?.sagLogo ?? formData.sagLogo ?? null;

  const rawMergedData = {
    ...baseTemplateData,
    tarih: formatDateString(baseTemplateData.tarih) ||
      formatDateString(baseTemplateData.onayaSunulanTarih) ||
      toTrDate(new Date()),
    onayaSunulanTarih: formatDateString(baseTemplateData.onayaSunulanTarih) ||
      formatDateString(baseTemplateData.tarih) ||
      toTrDate(new Date()),
    onayTarihi: formatDateString(baseTemplateData.onayTarihi) ||
      formatDateString(baseTemplateData.olurTarihi) ||
      formatDateString(baseTemplateData.dosyaTarihi) ||
      "",
    dosyaTarihi: formatDateString(baseTemplateData.dosyaTarihi) || "",
    teslimTarihi: formatDateString(baseTemplateData.teslimTarihi) || "",
    solLogo: localShowLogoLeft
      ? (rawSolLogo && String(rawSolLogo).trim() !== "" ? rawSolLogo : null) ||
        useSettingsStore.getState().logoLeft ||
        useSettingsStore.getState().institutionLogo ||
        null
      : null,
    sagLogo: localShowLogoRight
      ? (rawSagLogo && String(rawSagLogo).trim() !== "" ? rawSagLogo : null) ||
        useSettingsStore.getState().logoRight ||
        null
      : null,
    olurYazisi: baseTemplateData.olurYazisi !== false,
    kurumIci:
      baseTemplateData.kurumIci !== undefined
        ? baseTemplateData.kurumIci !== false
        : useSettingsStore.getState().defaultKurumIci,
    orientation,
  };

  // Yalnızca seçili şablonun data.mapping kontratındaki + ortak antet alanlarını geçir
  const templateEntry = TEMPLATE_REGISTRY[effectiveTemplateKey];
  const mappingKeys = templateEntry?.mapping
    ? Object.keys(templateEntry.mapping)
    : undefined;
  const mergedData = projectTemplateData(rawMergedData, mappingKeys);

  return (
    <div
      ref={previewContainerRef}
      className="flex-1 bg-slate-100/90 dark:bg-slate-950 flex justify-center overflow-auto h-full py-8 px-4 custom-scrollbar min-h-0 min-w-0 select-text relative [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] dark:[background-image:radial-gradient(#1e293b_1.5px,transparent_1.5px)] [background-size:24px_24px]"
    >
      <DocumentRenderer
        templateKey={effectiveTemplateKey}
        data={mergedData}
        orientation={orientation}
        chrome="paper"
        scale={previewScale}
        isEditing={isEditingMode}
        onFieldChange={(key, val) =>
          setFormData((prev) => {
            const updated: Record<string, any> = { ...prev };
            if (val === undefined) {
              delete updated[key];
            } else {
              updated[key] = val;
            }
            if (key === "onayaSunulanTarih" || key === "tarih") {
              const trVal = toTrDate(val);
              updated.tarih = trVal;
              updated.onayaSunulanTarih = trVal;
              updated.belgeTarihi = trVal;
            }
            if (key === "onayTarihi" || key === "olurTarihi") {
              const trVal = toTrDate(val);
              updated.onayTarihi = trVal;
              updated.olurTarihi = trVal;
            }
            const strVal = val !== undefined && val !== null ? String(val) : undefined;
            if (key === "gerceklestirmeGorevlisiAdi" || key === "hazirlayanPersonelAdi") {
              updated.gerceklestirmeGorevlisiAdi = strVal;
              updated.hazirlayanPersonelAdi = strVal;
            }
            if (key === "gerceklestirmeGorevlisiUnvan" || key === "hazirlayanPersonelUnvan") {
              updated.gerceklestirmeGorevlisiUnvan = strVal;
              updated.hazirlayanPersonelUnvan = strVal;
            }
            if (key === "mutemetAdi" || key === "muhasebeYetkilisiAdi") {
              (updated as any).mutemetAdi = strVal;
              (updated as any).muhasebeYetkilisiAdi = strVal;
            }
            if (key === "mutemetUnvan" || key === "muhasebeYetkilisiUnvan") {
              (updated as any).mutemetUnvan = strVal;
              (updated as any).muhasebeYetkilisiUnvan = strVal;
            }
            return updated;
          })}
        personelListesi={effectivePersonelListesi}
        firmaListesi={effectiveFirmaListesi}
        birimListesi={effectiveBirimListesi}
        firstPageLimit={formData.firstPageLimit}
      />

      {/* Tuval Durum Rozeti */}
      <div className="fixed bottom-4 right-6 z-20 hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 shadow-md text-[11px] font-semibold text-slate-600 dark:text-slate-300 pointer-events-auto">
        <span className="flex items-center gap-1.5">
          <span
            className={`w-2 h-2 rounded-full ${
              isEditingMode ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
            }`}
          />
          <span>{isEditingMode ? 'Canlı Düzenleme Açık' : 'Önizleme'}</span>
        </span>
        <span className="text-slate-300 dark:text-slate-700">•</span>
        <span className="font-mono text-slate-800 dark:text-slate-200 font-bold">
          %{Math.round(previewScale * 100)}
        </span>
        <span className="text-slate-300 dark:text-slate-700">•</span>
        <span>{orientation === 'portrait' ? 'A4 Dikey' : 'A4 Yatay'}</span>
      </div>
    </div>
  );
}
