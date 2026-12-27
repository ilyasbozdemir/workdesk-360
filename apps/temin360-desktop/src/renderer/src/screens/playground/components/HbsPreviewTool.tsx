import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  FileCode2,
  FolderOpen,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { useWorkspaceStore } from "@renderer/store/workspaceStore";
import { applyMarginsToPreviewHtml } from "@renderer/screens/dosya/components/DocumentEditor/utils/pageMargins";
import type { EditorPageMargins } from "@renderer/screens/dosya/components/DocumentEditor/types/editor.types";

/**
 * packages/template-platform/src/templates/ihtiyac-listesi/sablonlar/*.hbs
 * konumundaki resmi Handlebars şablon kimlikleri.
 */
type OfficialHbsTemplateId = "mektup" | "fiyat-mektup" | "cetvel" | "onay";

interface HbsTemplateOption {
  id: OfficialHbsTemplateId;
  label: string;
  fileName: string;
}

const OFFICIAL_HBS_TEMPLATES: HbsTemplateOption[] = [
  { id: "mektup", label: "İhtiyaç Listesi", fileName: "mektup.hbs" },
  {
    id: "fiyat-mektup",
    label: "Fiyat Araştırma Mektubu",
    fileName: "fiyat-mektup.hbs",
  },
  {
    id: "cetvel",
    label: "Birim Fiyat Teklif Cetveli",
    fileName: "cetvel.hbs",
  },
  { id: "onay", label: "Onay Belgesi", fileName: "onay.hbs" },
];

interface HbsPreviewToolProps {
  onCopy: (text: string, key?: string) => void;
  copiedKey: string | null;
}

/**
 * @temin360/direct-procurement-core `DossierDocumentContext` yanıtının
 * UI tarafında kullanılan hafif tip görünümü (UI katmanında SQL içermez).
 */
interface CoreDocumentContextPayload {
  dossierId: number;
  generatedAt?: string;
  file?: {
    konu?: string;
    dosyaNo?: string;
  };
  institution?: {
    kurumAdi?: string;
    mudurluk?: string;
  };
  unit?: {
    ad?: string;
  } | null;
  documentMeta?: {
    dosyaNo?: string;
    evrakSayisi?: string;
    dosyaTarihi?: string;
    onayTarihi?: string;
  };
  items?: Array<{
    malzemeAdi?: string;
    ozelligi?: string;
    birimi?: string;
    miktar?: number;
  }>;
  firms?: Array<{
    id?: number;
    unvan?: string;
    adres?: string;
    kazandiMi?: boolean;
  }>;
  commissions?: {
    fiyatArastirma?: Array<{
      gorevi?: string;
      adSoyad?: string;
      unvan?: string;
    }>;
  };
  templateBaseData?: Record<string, unknown>;
}

const DEFAULT_MARGINS: EditorPageMargins = {
  top: 15,
  right: 15,
  bottom: 15,
  left: 15,
};

/**
 * `DossierDocumentContext` verisini `sablon-motoru.ts` (`SablonVeriGirdi`)
 * sözleşmesine dönüştürür. Mock/örnek veri içermez.
 */
function mapCoreContextToSablonData(
  ctx: CoreDocumentContextPayload,
  selectedFirm?: { unvan?: string; adres?: string },
): Record<string, unknown> {
  const base = ctx.templateBaseData && typeof ctx.templateBaseData === "object"
    ? ctx.templateBaseData
    : {};
  const kazanilanFirma = selectedFirm ??
    ctx.firms?.find((f) => f.kazandiMi) ??
    ctx.firms?.[0];

  return {
    ...base,
    kurum: ctx.institution?.kurumAdi ?? "",
    birim: ctx.unit?.ad ?? ctx.institution?.mudurluk ?? "",
    sayi: ctx.documentMeta?.evrakSayisi || ctx.documentMeta?.dosyaNo ||
      ctx.file?.dosyaNo || "",
    tarih: ctx.documentMeta?.dosyaTarihi || ctx.documentMeta?.onayTarihi || "",
    konu: (typeof base.dosyaKonusu === "string" ? base.dosyaKonusu : "") ||
      ctx.file?.konu || "",
    kalemler: (ctx.items ?? []).map((item) => ({
      ad: item.malzemeAdi ?? "",
      ozellik: item.ozelligi ?? "",
      birim: item.birimi ?? "",
      miktar: item.miktar ?? "",
    })),
    firma: kazanilanFirma
      ? {
        ad: kazanilanFirma.unvan ?? "",
        adres: kazanilanFirma.adres ?? "",
      }
      : undefined,
    komisyon: (ctx.commissions?.fiyatArastirma ?? []).map((member) => ({
      gorev: member.gorevi ?? "",
      ad: member.adSoyad ?? "",
      unvan: member.unvan ?? "",
    })),
  };
}

export function HbsPreviewTool(
  { onCopy, copiedKey }: HbsPreviewToolProps,
): React.JSX.Element {
  const { activeDosyaId } = useWorkspaceStore();

  const [isPreviewOpen, setIsPreviewOpen] = useState(true);
  const [showDataPanel, setShowDataPanel] = useState(true);
  const [selectedTemplate, setSelectedTemplate] =
    useState<OfficialHbsTemplateId>("mektup");
  const [margins, setMargins] = useState<EditorPageMargins>(DEFAULT_MARGINS);

  const [coreContext, setCoreContext] =
    useState<CoreDocumentContextPayload | null>(null);
  const [renderedHtml, setRenderedHtml] = useState<string | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTemplateMeta = useMemo(
    () =>
      OFFICIAL_HBS_TEMPLATES.find((t) => t.id === selectedTemplate) ??
      OFFICIAL_HBS_TEMPLATES[0],
    [selectedTemplate],
  );

  // @temin360/direct-procurement-core `procurement:documents:get-context`
  // IPC hattından aktif dosyanın DossierDocumentContext verisini çeker.
  const loadCoreContext = useCallback(async (forceRefresh = false): Promise<CoreDocumentContextPayload | null> => {
    if (!activeDosyaId) {
      setCoreContext(null);
      setRenderedHtml(null);
      setError(null);
      return null;
    }

    setIsLoadingContext(true);
    setError(null);
    try {
      const ipc = (window as unknown as {
        electron?: {
          ipcRenderer?: {
            invoke: (
              ch: string,
              arg: unknown,
            ) => Promise<{
              success: boolean;
              data?: CoreDocumentContextPayload;
              error?: { message?: string } | string;
            }>;
          };
        };
      }).electron?.ipcRenderer;

      if (!ipc) {
        throw new Error("Electron IPC köprüsü bulunamadı.");
      }

      const res = await ipc.invoke("procurement:documents:get-context", {
        dossierId: activeDosyaId,
        forceRefresh,
      });

      if (!res?.success || !res.data) {
        const msg = typeof res?.error === "string"
          ? res.error
          : res?.error?.message ||
            "Direct Procurement Core bağlamı alınamadı.";
        throw new Error(msg);
      }

      setCoreContext(res.data);
      return res.data;
    } catch (err) {
      setCoreContext(null);
      setRenderedHtml(null);
      setError(
        err instanceof Error
          ? err.message
          : "Aktif dosya verisi yüklenirken hata oluştu.",
      );
      return null;
    } finally {
      setIsLoadingContext(false);
    }
  }, [activeDosyaId]);

  const mappedTemplateData = useMemo(
    () => (coreContext ? mapCoreContextToSablonData(coreContext) : null),
    [coreContext],
  );

  const renderPreview = useCallback(
    async (
      ctxOverride?: CoreDocumentContextPayload | null,
    ): Promise<void> => {
      const ctx = ctxOverride === undefined ? coreContext : ctxOverride;
      if (!ctx) {
        setRenderedHtml(null);
        return;
      }

      setIsRendering(true);
      setError(null);
      try {
        const renderFn = (window as unknown as {
          api?: {
            templatePlatform?: {
              render?: (params: {
                templateId: string;
                data: Record<string, unknown>;
                margins?: EditorPageMargins;
              }) => Promise<{ success: boolean; html?: string; error?: string }>;
            };
          };
        }).api?.templatePlatform?.render;

        if (!renderFn) {
          throw new Error("templatePlatform.render köprüsü kullanılamıyor.");
        }

        const payload = mapCoreContextToSablonData(ctx);
        const response = await renderFn({
          templateId: selectedTemplate,
          data: payload,
          margins,
        });

        if (!response?.success || !response.html) {
          throw new Error(response?.error ?? "HBS şablonu derlenemedi.");
        }

        setRenderedHtml(response.html);
      } catch (err) {
        setRenderedHtml(null);
        setError(err instanceof Error ? err.message : "HBS önizleme hatası.");
      } finally {
        setIsRendering(false);
      }
    },
    [coreContext, selectedTemplate, margins],
  );

  // Aktif dosya değiştiğinde Core bağlamını otomatik çek
  useEffect(() => {
    if (!isPreviewOpen) return;
    void loadCoreContext(false);
  }, [activeDosyaId, isPreviewOpen, loadCoreContext]);

  // Bağlam, şablon veya kenar boşluğu değiştiğinde resmi .hbs'yi derle
  useEffect(() => {
    if (!isPreviewOpen || !coreContext) return;
    void renderPreview(coreContext);
  }, [isPreviewOpen, coreContext, selectedTemplate, margins, renderPreview]);

  const styledHtml = useMemo(
    () =>
      renderedHtml
        ? applyMarginsToPreviewHtml(renderedHtml, margins)
        : null,
    [renderedHtml, margins],
  );

  const readonlyContextJson = useMemo(
    () => (mappedTemplateData ? JSON.stringify(mappedTemplateData, null, 2) : ""),
    [mappedTemplateData],
  );

  return (
    <div className="space-y-4">
      {/* Üst Kontrol Çubuğu */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-xs font-bold"
            title="packages/template-platform/src/templates/ihtiyac-listesi/sablonlar/"
          >
            <FileCode2 className="w-4 h-4" />
            <span>{activeTemplateMeta.fileName}</span>
          </div>

          <div className="inline-flex flex-wrap rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200/70 dark:border-slate-700 gap-0.5">
            {OFFICIAL_HBS_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelectedTemplate(tpl.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  selectedTemplate === tpl.id
                    ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDataPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {showDataPanel ? "Bağlamı Gizle" : "Bağlamı Göster"}
          </button>

          <button
            type="button"
            onClick={() => void loadCoreContext(true)}
            disabled={isLoadingContext || !activeDosyaId}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white cursor-pointer transition-colors"
            title="Aktif dosyadan @temin360/direct-procurement-core bağlamını tazeler"
          >
            <Database
              className={`w-3.5 h-3.5 ${isLoadingContext ? "animate-pulse" : ""}`}
            />
            {isLoadingContext ? "Çekiliyor..." : "Core Verisini Yenile"}
          </button>

          <button
            type="button"
            onClick={() => void renderPreview()}
            disabled={isRendering || !isPreviewOpen || !coreContext}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 hover:bg-blue-100 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRendering ? "animate-spin" : ""}`}
            />
            Yeniden Derle
          </button>

          {renderedHtml && (
            <button
              type="button"
              onClick={() => onCopy(renderedHtml, "hbs_html")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer transition-colors"
            >
              {copiedKey === "hbs_html"
                ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Kopyalandı
                  </>
                )
                : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    HTML Kopyala
                  </>
                )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsPreviewOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all shadow-xs ${
              isPreviewOpen
                ? "bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900"
                : "bg-blue-600 hover:bg-blue-700 text-white"
            }`}
          >
            {isPreviewOpen
              ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  HBS Önizlemeyi Kapat
                </>
              )
              : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  HBS Önizlemeyi Aç
                </>
              )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {/* Gövde */}
      {!isPreviewOpen
        ? (
          <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-12 text-center">
            <FileCode2 className="w-10 h-10 mx-auto text-slate-400 mb-3" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              HBS Belge Önizleme Kapalı
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Resmi <code>.hbs</code> şablonlarını aktif dosya verisiyle önizlemek
              için <strong>&ldquo;HBS Önizlemeyi Aç&rdquo;</strong> butonuna
              tıklayın.
            </p>
            <button
              type="button"
              onClick={() => setIsPreviewOpen(true)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              <Eye className="w-4 h-4" />
              HBS Önizlemeyi Aç
            </button>
          </div>
        )
        : !activeDosyaId
        ? (
          <div className="bg-white dark:bg-slate-900 border border-dashed border-amber-300 dark:border-amber-800 rounded-2xl p-12 text-center">
            <FolderOpen className="w-10 h-10 mx-auto text-amber-500 mb-3" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Aktif Dosya Seçili Değil
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Bu araç örnek/sahte veri kullanmaz. Önce bir doğrudan temin
              dosyası açın; veriler{" "}
              <code>@temin360/direct-procurement-core</code> üzerinden otomatik
              alınacaktır.
            </p>
          </div>
        )
        : (
          <div
            className={`grid gap-4 ${
              showDataPanel
                ? "grid-cols-1 xl:grid-cols-[minmax(360px,440px)_1fr]"
                : "grid-cols-1"
            }`}
          >
            {/* Sol: Salt Okunur Core Bağlamı & Kenar Boşlukları */}
            {showDataPanel && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-4 h-fit">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Core Bağlamı (Salt Okunur)
                    </span>
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Dosya #{activeDosyaId}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                    Kaynak: <code>procurement:documents:get-context</code> (
                    <code>direct-procurement-core</code>) →{" "}
                    <code>{activeTemplateMeta.fileName}</code>
                  </p>
                  <textarea
                    readOnly
                    value={readonlyContextJson ||
                      (isLoadingContext
                        ? "Aktif dosya verisi yükleniyor..."
                        : "Veri bulunamadı.")}
                    rows={18}
                    spellCheck={false}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-100 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">
                    A4 Kenar Boşlukları (mm)
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {(["top", "right", "bottom", "left"] as const).map(
                      (side) => (
                        <label key={side} className="block">
                          <span className="text-[10px] uppercase text-slate-400 font-semibold">
                            {side === "top"
                              ? "Üst"
                              : side === "right"
                              ? "Sağ"
                              : side === "bottom"
                              ? "Alt"
                              : "Sol"}
                          </span>
                          <input
                            type="number"
                            min={5}
                            max={40}
                            value={margins[side]}
                            onChange={(e) =>
                              setMargins((prev) => ({
                                ...prev,
                                [side]: Math.max(
                                  5,
                                  Math.min(40, Number(e.target.value) || 5),
                                ),
                              }))}
                            className="mt-0.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs font-mono text-slate-800 dark:text-slate-100"
                          />
                        </label>
                      ),
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Sağ: A4 HBS Önizleme Tuvali */}
            <div className="bg-slate-200/70 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 overflow-auto flex justify-center">
              {isLoadingContext || isRendering
                ? (
                  <div className="flex h-[500px] items-center justify-center gap-2 text-xs font-bold text-blue-700 dark:text-blue-300">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-500/30 border-t-blue-600" />
                    <span>
                      {isLoadingContext
                        ? "Aktif dosya verisi Core'dan alınıyor..."
                        : `${activeTemplateMeta.fileName} derleniyor...`}
                    </span>
                  </div>
                )
                : styledHtml
                ? (
                  <article
                    aria-label="HBS belge önizlemesi"
                    className="min-h-[1123px] w-[794px] shrink-0 bg-white shadow-lg rounded-sm overflow-hidden"
                  >
                    <iframe
                      title="HBS oyun alanı önizlemesi"
                      srcDoc={styledHtml}
                      className="block h-[1123px] w-full border-0 bg-white"
                    />
                  </article>
                )
                : (
                  <div className="flex h-[400px] items-center justify-center text-xs text-slate-500">
                    Önizleme üretmek için &ldquo;Core Verisini Yenile&rdquo;
                    butonuna tıklayın.
                  </div>
                )}
            </div>
          </div>
        )}
    </div>
  );
}
