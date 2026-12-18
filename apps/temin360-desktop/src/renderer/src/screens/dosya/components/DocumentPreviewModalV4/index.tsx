import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Edit3,
  Eye,
  FileDown,
  Lock,
  Printer,
  RefreshCw,
  RotateCw,
  Save,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  DocumentEngine,
  DocumentRenderer,
} from "@worksuite-360/document-engine";
import {
  getAllTemplateDefinitions,
  getTemplateDefinition,
  resolveTemplateKey,
} from "@temin360/document-templates";

export interface DocumentPreviewTabV4 {
  tabId: string;
  documentId: string;
  documentTitle?: string | null;
  dosyaId?: number | null;
  editorState?: {
    isDirty?: boolean;
  };
}

export interface DocumentPreviewModalV4Props {
  isOpen: boolean;
  documentId?: string | null;
  persistentDocumentId?: string | null;
  scopeType?: "general" | "firm" | "custom";
  scopeId?: string | number | null;
  scopeKey?: string | null;
  dosyaId?: number | null;
  initialTemplateId?: string;
  invitedFirms?: unknown[];
  selectedFirma?: unknown;
  initialData?: Record<string, unknown>;
  onClose: () => void;
  isModal?: boolean;
  tabs?: DocumentPreviewTabV4[];
  activeTabId?: string | null;
  onSwitchTab?: (tabId: string) => void;
  onCloseTab?: (tabId: string) => void;
  [extraProp: string]: unknown;
}

/**
 * DocumentPreviewModalV4 (Bağımsız Temel Seviye Belge Önizleme & Düzenleme Ekranı)
 *
 * DocumentPreviewModalV3'ten hiçbir kod, hook veya tip almaz.
 * Doğrudan `DocumentEngine` + `DocumentRenderer` + `@temin360/document-templates`
 * katmanlarıyla çalışır.
 */
export function DocumentPreviewModalV4(
  props: DocumentPreviewModalV4Props,
): React.JSX.Element | null {
  const {
    isOpen,
    documentId,
    persistentDocumentId: initialPersistentId,
    scopeType,
    scopeId,
    scopeKey,
    dosyaId,
    initialTemplateId,
    invitedFirms,
    selectedFirma,
    initialData,
    onClose,
    isModal = false,
    tabs,
    activeTabId,
    onSwitchTab,
    onCloseTab,
  } = props;

  const templateOptions = useMemo(() => {
    return getAllTemplateDefinitions().map((def) => ({
      id: def.id,
      title: def.title || def.name || def.id,
      orientation: def.orientation === "landscape" ? "landscape" : "portrait",
    })) as Array<{ id: string; title: string; orientation: "portrait" | "landscape" }>;
  }, []);

  const initialKey = useMemo(() => {
    const raw = initialTemplateId || documentId || "ihtiyac-listesi";
    return resolveTemplateKey(raw) || "ihtiyac_listesi";
  }, [initialTemplateId, documentId]);

  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>(initialKey);
  const [formData, setFormData] = useState<Record<string, unknown>>(initialData || {});
  const [personelListesi, setPersonelListesi] = useState<unknown[]>([]);
  const [firmaListesi, setFirmaListesi] = useState<unknown[]>([]);
  const [birimListesi, setBirimListesi] = useState<unknown[]>([]);
  const [loadedDocumentId, setLoadedDocumentId] = useState<string | null>(
    initialPersistentId ?? null,
  );
  const [version, setVersion] = useState<number>(1);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [scale, setScale] = useState<number>(1);
  const [isEditing, setIsEditing] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setSelectedTemplateKey(initialKey);
  }, [initialKey]);

  const activeTemplateDef = useMemo(
    () => getTemplateDefinition(selectedTemplateKey),
    [selectedTemplateKey],
  );

  const canonicalKey = useMemo(
    () => resolveTemplateKey(selectedTemplateKey) || "ihtiyac_listesi",
    [selectedTemplateKey],
  );

  const loadDocument = useCallback(async () => {
    if (!isOpen) return;
    setIsLoading(true);
    setErrorMessage(null);
    setSaveSuccess(false);

    try {
      const record = await DocumentEngine.loadOrCreateDocument<Record<string, unknown>>({
        dosyaId: dosyaId || 0,
        templateKey: canonicalKey,
        documentId: initialPersistentId || undefined,
        scopeType,
        scopeId,
        scopeKey,
        context: {
          invitedFirms,
          selectedFirma,
        },
      });

      const merged: Record<string, unknown> = {
        ...((record.headerData as Record<string, unknown>) || {}),
        ...(record.data || {}),
        ...(initialData || {}),
      };

      // İsteğe bağlı seçili firma doğrudan açılışta aktarılacaksa
      if (selectedFirma && typeof selectedFirma === "object" && !merged.selectedFirma) {
        const f = selectedFirma as Record<string, unknown>;
        merged.selectedFirma = f;
        if (!merged.firmaId && (f.firma_id || f.id)) {
          merged.firmaId = f.firma_id ?? f.id;
        }
        if (!merged.firmaUnvani && (f.unvan || f.firma_adi)) {
          merged.firmaUnvani = f.unvan || f.firma_adi;
        }
      }

      setFormData(merged);
      setPersonelListesi(record.personelListesi || []);
      setFirmaListesi(record.firmaListesi || []);
      setBirimListesi(record.birimListesi || []);
      setLoadedDocumentId(record.documentId ?? initialPersistentId ?? null);
      setVersion(record.version ?? 1);
      setIsLocked(Boolean(record.isLocked));
      setOrientation(
        merged.orientation === "landscape" || activeTemplateDef?.orientation === "landscape"
          ? "landscape"
          : "portrait",
      );
      setIsDirty(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  }, [
    isOpen,
    dosyaId,
    canonicalKey,
    initialPersistentId,
    scopeType,
    scopeId,
    scopeKey,
    invitedFirms,
    selectedFirma,
    initialData,
    activeTemplateDef?.orientation,
  ]);

  useEffect(() => {
    loadDocument();
  }, [loadDocument]);

  const handleFieldChange = useCallback((key: string, value: unknown) => {
    setFormData((prev) => {
      const next = { ...prev };
      if (value === undefined) {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
    setIsDirty(true);
    setSaveSuccess(false);
  }, []);

  const handleSave = useCallback(async () => {
    if (isLocked || isSaving) return;
    setIsSaving(true);
    setErrorMessage(null);
    setSaveSuccess(false);

    try {
      const res = await DocumentEngine.saveDocument({
        documentId: loadedDocumentId || undefined,
        dosyaId: dosyaId || 0,
        templateKey: canonicalKey,
        scopeType,
        scopeId,
        scopeKey,
        title: activeTemplateDef?.title || canonicalKey,
        data: { ...formData, orientation },
        expectedVersion: loadedDocumentId ? version : undefined,
        revisionReason: "MANUAL_SAVE",
      });

      if (res.documentId) setLoadedDocumentId(res.documentId);
      if (typeof res.version === "number") setVersion(res.version);
      if (typeof res.isLocked === "boolean") setIsLocked(res.isLocked);
      setIsDirty(false);
      setSaveSuccess(true);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSaving(false);
    }
  }, [
    isLocked,
    isSaving,
    loadedDocumentId,
    dosyaId,
    canonicalKey,
    scopeType,
    scopeId,
    scopeKey,
    activeTemplateDef?.title,
    formData,
    orientation,
    version,
  ]);

  const compileHtml = useCallback(() => {
    return DocumentEngine.compileHtml({
      templateKey: canonicalKey,
      data: { ...formData, orientation },
      orientation,
      personelListesi,
      firmaListesi,
      birimListesi,
    });
  }, [canonicalKey, formData, orientation, personelListesi, firmaListesi, birimListesi]);

  const handlePdf = useCallback(async () => {
    setIsExporting(true);
    setErrorMessage(null);
    try {
      const html = compileHtml();
      const ipc = (window as any)?.electron?.ipcRenderer;
      if (ipc) {
        await ipc.invoke("app:save-pdf-as", {
          html,
          orientation,
          defaultFilename: `${activeTemplateDef?.name || canonicalKey}.pdf`,
        });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setIsExporting(false);
    }
  }, [compileHtml, orientation, activeTemplateDef?.name, canonicalKey]);

  const handlePrint = useCallback(async () => {
    setIsExporting(true);
    setErrorMessage(null);
    try {
      const html = compileHtml();
      const ipc = (window as any)?.electron?.ipcRenderer;
      if (ipc) {
        await ipc.invoke("app:open-pdf-preview", {
          html,
          orientation,
        });
      } else {
        window.print();
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setIsExporting(false);
    }
  }, [compileHtml, orientation]);

  const handleCloseSafe = useCallback(() => {
    if (
      isDirty &&
      typeof window !== "undefined" &&
      !window.confirm("Kaydedilmemiş değişiklikler var. Çıkmak istediğinize emin misiniz?")
    ) {
      return;
    }
    onClose();
  }, [isDirty, onClose]);

  if (!isOpen) return null;

  const docTitle = activeTemplateDef?.title || activeTemplateDef?.name || "Belge Önizleme";

  const content = (
    <div
      className={isModal
        ? "bg-white dark:bg-slate-900 w-full max-w-[95vw] h-[95vh] rounded-2xl shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800 overflow-hidden"
        : "absolute inset-0 z-40 w-full h-full flex flex-col bg-slate-100 dark:bg-slate-950 overflow-hidden"}
      onClick={(e) => isModal && e.stopPropagation()}
    >
      {/* Basit Sekme Şeridi */}
      {tabs && tabs.length > 0 && onSwitchTab && onCloseTab && (
        <div className="h-9 shrink-0 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = tab.tabId === activeTabId;
            return (
              <div
                key={tab.tabId}
                onClick={() => onSwitchTab(tab.tabId)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border cursor-pointer shrink-0 ${
                  isActive
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700 font-semibold"
                    : "bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-white/60 dark:hover:bg-slate-900/60"
                }`}
              >
                <span className="truncate max-w-[180px]">
                  {tab.documentTitle || tab.documentId}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.tabId);
                  }}
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700"
                  title="Sekmeyi kapat"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Temel Araç Çubuğu */}
      <header className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            V4
          </span>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate max-w-[260px]">
            {docTitle}
          </h2>

          <select
            value={activeTemplateDef?.id || selectedTemplateKey}
            onChange={(e) => setSelectedTemplateKey(e.target.value)}
            className="h-8 max-w-[230px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 text-xs text-slate-800 dark:text-slate-100"
            title="Şablon değiştir"
          >
            {templateOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.title}
              </option>
            ))}
          </select>

          {isDirty && (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              Kaydedilmedi
            </span>
          )}

          {saveSuccess && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <Check className="w-3 h-3" />
              Kaydedildi!
            </span>
          )}

          {isLocked && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
              <Lock className="w-3 h-3" />
              Kilitli
            </span>
          )}

          {errorMessage && (
            <span
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 max-w-[260px] truncate"
              title={errorMessage}
            >
              {errorMessage}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.4, Math.round((s - 0.1) * 10) / 10))}
              className="p-1.5 hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Uzaklaştır"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setScale(1)}
              className="px-2 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              title="Ölçeği sıfırla"
            >
              %{Math.round(scale * 100)}
            </button>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(2, Math.round((s + 0.1) * 10) / 10))}
              className="p-1.5 hover:bg-slate-200/70 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Yakınlaştır"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setOrientation((o) => (o === "portrait" ? "landscape" : "portrait"))}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>{orientation === "portrait" ? "Dikey" : "Yatay"}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              isEditing
                ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-700"
                : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
            }`}
          >
            {isEditing ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{isEditing ? "Düzenleme Açık" : "Önizleme"}</span>
          </button>

          <button
            type="button"
            onClick={loadDocument}
            disabled={isLoading}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Yenile</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isLocked}
            className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? "Kaydediliyor..." : "Kaydet"}</span>
          </button>

          <button
            type="button"
            onClick={handlePdf}
            disabled={isExporting}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={isExporting}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Yazdır</span>
          </button>

          <button
            type="button"
            onClick={handleCloseSafe}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Kapat</span>
          </button>
        </div>
      </header>

      {/* Doğrudan DocumentRenderer A4 Tuvali */}
      <div className="flex-1 bg-slate-100 dark:bg-slate-950 flex justify-center overflow-auto py-8 px-4">
        {isLoading ? (
          <div className="flex items-center justify-center text-sm text-slate-500 py-24">
            Belge verileri yükleniyor...
          </div>
        ) : (
          <DocumentRenderer
            templateKey={canonicalKey}
            data={{ ...formData, orientation }}
            orientation={orientation}
            chrome="paper"
            scale={scale}
            isEditing={isEditing && !isLocked}
            onFieldChange={handleFieldChange}
            personelListesi={personelListesi}
            firmaListesi={firmaListesi}
            birimListesi={birimListesi}
          />
        )}
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-200 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
      >
        {content}
      </div>
    );
  }

  return content;
}

export default DocumentPreviewModalV4;
