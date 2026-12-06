import React, { useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CalendarCheck,
  CalendarClock,
  Check,
  Download,
  Filter,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import type { DossierCalendarEvent } from "@temin360/direct-procurement-core";

export type CalendarExportScope = "active" | "selected" | "all";

interface DossierListItem {
  id: number;
  temin_no: string | null;
  konu: string;
  tur: string | null;
  status: string | null;
  dosya_acilis_tarihi: string | null;
}

interface PreviewSummary {
  totalEvents: number;
  realizedCount: number;
  plannedCount: number;
  cancelledCount: number;
  dossierCount: number;
}

interface IcsExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDosyaId?: number | null;
  initialDosyaLabel?: string;
}

function formatPreviewDate(dtStart: string, allDay: boolean): string {
  if (!dtStart) return "-";
  if (allDay && /^\d{4}-\d{2}-\d{2}/.test(dtStart)) {
    const [y, m, d] = dtStart.slice(0, 10).split("-");
    return `${d}.${m}.${y} (Tüm Gün)`;
  }
  const dt = new Date(dtStart);
  if (Number.isNaN(dt.getTime())) return dtStart;
  return dt.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function IcsExportModalContent({
  onClose,
  initialDosyaId,
  initialDosyaLabel,
}: Omit<IcsExportModalProps, "isOpen">): React.JSX.Element {
  const hasInitial = Boolean(initialDosyaId && initialDosyaId > 0);
  const [scope, setScope] = useState<CalendarExportScope>(
    hasInitial ? "active" : "all",
  );
  const [dossiers, setDossiers] = useState<DossierListItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>(
    hasInitial && initialDosyaId ? [initialDosyaId] : [],
  );
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [importantOnly, setImportantOnly] = useState<boolean>(false);
  const [includeRealized, setIncludeRealized] = useState<boolean>(true);
  const [includePlanned, setIncludePlanned] = useState<boolean>(true);

  const [previewEvents, setPreviewEvents] = useState<DossierCalendarEvent[]>([]);
  const [summary, setSummary] = useState<PreviewSummary>({
    totalEvents: 0,
    realizedCount: 0,
    plannedCount: 0,
    cancelledCount: 0,
    dossierCount: 0,
  });
  const [isLoadingPreview, setIsLoadingPreview] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    window.electron.ipcRenderer
      .invoke("calendar:list-dossiers")
      .then((res: { success?: boolean; dossiers?: DossierListItem[] }) => {
        if (!cancelled && res?.success && Array.isArray(res.dossiers)) {
          setDossiers(res.dossiers);
        }
      })
      .catch(() => {
        if (!cancelled) setDossiers([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const effectiveDosyaIds = useMemo(() => {
    if (scope === "active") {
      return initialDosyaId ? [initialDosyaId] : [];
    }
    if (scope === "selected") {
      return selectedIds;
    }
    return undefined;
  }, [scope, initialDosyaId, selectedIds]);

  useEffect(() => {
    let cancelled = false;
    window.electron.ipcRenderer
      .invoke("calendar:build-ics-preview", {
        scope,
        dosyaIds: effectiveDosyaIds,
        dateFrom: dateFrom || null,
        dateTo: dateTo || null,
        importantOnly,
        includeRealized,
        includePlanned,
      })
      .then(
        (res: {
          success?: boolean;
          events?: DossierCalendarEvent[];
          summary?: PreviewSummary;
        }) => {
          if (cancelled) return;
          if (res?.success) {
            setPreviewEvents(res.events || []);
            if (res.summary) setSummary(res.summary);
          } else {
            setPreviewEvents([]);
            setSummary({
              totalEvents: 0,
              realizedCount: 0,
              plannedCount: 0,
              cancelledCount: 0,
              dossierCount: 0,
            });
          }
          setIsLoadingPreview(false);
        },
      )
      .catch(() => {
        if (cancelled) return;
        setPreviewEvents([]);
        setIsLoadingPreview(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    scope,
    effectiveDosyaIds,
    dateFrom,
    dateTo,
    importantOnly,
    includeRealized,
    includePlanned,
  ]);

  const toggleDossierSelection = (id: number): void => {
    setIsLoadingPreview(true);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleScopeChange = (nextScope: CalendarExportScope): void => {
    setIsLoadingPreview(true);
    setScope(nextScope);
  };

  const handleExport = async (): Promise<void> => {
    setIsExporting(true);
    setFeedback(null);
    try {
      const res = (await window.electron.ipcRenderer.invoke(
        "calendar:export-ics",
        {
          scope,
          dosyaIds: effectiveDosyaIds,
          dateFrom: dateFrom || null,
          dateTo: dateTo || null,
          importantOnly,
          includeRealized,
          includePlanned,
        },
      )) as {
        success?: boolean;
        canceled?: boolean;
        filePath?: string;
        eventCount?: number;
        error?: string;
      };

      if (res?.canceled) {
        return;
      }
      if (res?.success) {
        setFeedback({
          type: "success",
          message: `${res.eventCount ?? summary.totalEvents} etkinlik kaydedildi: ${res.filePath}`,
        });
      } else {
        setFeedback({
          type: "error",
          message: res?.error || "Takvim dosyası dışa aktarılamadı.",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Calendar size={20} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                Takvime Aktar (.ics)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Google Calendar, Microsoft Outlook ve Apple Calendar uyumlu RFC
                5545 takvim dosyası oluşturun.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* 1. Kapsam Seçimi */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Filter size={13} />
              Aktarım Kapsamı
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {hasInitial && (
                <button
                  type="button"
                  onClick={() => handleScopeChange("active")}
                  className={`px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    scope === "active"
                      ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300"
                      : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <div className="text-xs font-bold">Açık Olan Dosya</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {initialDosyaLabel || `#${initialDosyaId}`}
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleScopeChange("selected")}
                className={`px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  scope === "selected"
                    ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                }`}
              >
                <div className="text-xs font-bold">Seçili Dosyalar</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {selectedIds.length} dosya seçili
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleScopeChange("all")}
                className={`px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  scope === "all"
                    ? "border-blue-500 bg-blue-50/70 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                }`}
              >
                <div className="text-xs font-bold">Tüm Dosyalar</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {dossiers.length} aktif dosya
                </div>
              </button>
            </div>
          </div>

          {/* Seçili Dosya Listesi */}
          {scope === "selected" && (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-slate-50/50 dark:bg-slate-950/40 max-h-40 overflow-y-auto space-y-1">
              {dossiers.length === 0 ? (
                <p className="text-xs text-slate-500 py-2 text-center">
                  Listelenecek dosya bulunamadı.
                </p>
              ) : (
                dossiers.map((d) => {
                  const checked = selectedIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-800/70 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDossierSelection(d.id)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-200 shrink-0">
                        {d.temin_no || `#${d.id}`}
                      </span>
                      <span className="text-slate-600 dark:text-slate-400 truncate">
                        {d.konu}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          )}

          {/* 2. Tarih Aralığı ve Etkinlik Türü Filtreleri */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Tarih Aralığı (Opsiyonel)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[11px] text-slate-500 block mb-1">
                    Başlangıç
                  </span>
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => {
                      setIsLoadingPreview(true);
                      setDateFrom(e.target.value);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-slate-500 block mb-1">
                    Bitiş
                  </span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => {
                      setIsLoadingPreview(true);
                      setDateTo(e.target.value);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Etkinlik Seçenekleri
              </div>
              <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeRealized}
                    onChange={(e) => {
                      setIsLoadingPreview(true);
                      setIncludeRealized(e.target.checked);
                    }}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span>Gerçekleşmiş işlemler (CONFIRMED)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePlanned}
                    onChange={(e) => {
                      setIsLoadingPreview(true);
                      setIncludePlanned(e.target.checked);
                    }}
                    className="rounded border-slate-300 text-amber-600"
                  />
                  <span>Planlanan tarihler (TENTATIVE)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importantOnly}
                    onChange={(e) => {
                      setIsLoadingPreview(true);
                      setImportantOnly(e.target.checked);
                    }}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Yalnızca önemli süreç aşamaları</span>
                </label>
              </div>
            </div>
          </div>

          {/* 3. Önizleme */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Takvim Etkinlik Önizlemesi
              </span>
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {summary.totalEvents} Etkinlik
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
                  {summary.realizedCount} Gerçekleşen
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                  {summary.plannedCount} Planlanan
                </span>
                {summary.cancelledCount > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300">
                    {summary.cancelledCount} İptal
                  </span>
                )}
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {isLoadingPreview ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 size={15} className="animate-spin" />
                  Etkinlikler hazırlanıyor...
                </div>
              ) : previewEvents.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Seçilen kriterlere uygun tanımlı tarihli etkinlik bulunamadı.
                </div>
              ) : (
                previewEvents.map((ev) => (
                  <div
                    key={ev.uid}
                    className="px-4 py-2.5 flex items-start justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    title={`UID: ${ev.uid}`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                        {ev.summary}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {formatPreviewDate(ev.dtStart, ev.allDay)} •{" "}
                        {ev.location}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 ${
                        ev.status === "CANCELLED"
                          ? "bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                          : ev.kind === "planned"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      }`}
                    >
                      {ev.kind === "planned" ? (
                        <CalendarClock size={11} />
                      ) : (
                        <CalendarCheck size={11} />
                      )}
                      {ev.status === "CANCELLED"
                        ? "İptal"
                        : ev.kind === "planned"
                          ? "Planlanan"
                          : "Gerçekleşen"}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
              <ShieldCheck size={14} className="text-emerald-600 shrink-0" />
              <span>
                Gizlilik: Vergi no, telefon, e-posta ve teklif tutarları takvim
                dosyasına dahil edilmez. Tekrar aktarımda kalıcı UID ile mükerrer
                kayıt önlenir.
              </span>
            </div>
          </div>

          {feedback && (
            <div
              className={`px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2 ${
                feedback.type === "success"
                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                  : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
              }`}
            >
              {feedback.type === "success" && <Check size={15} />}
              <span className="break-all">{feedback.message}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Kapat
          </button>
          <button
            type="button"
            disabled={isExporting || summary.totalEvents === 0}
            onClick={handleExport}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white flex items-center gap-1.5 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
          >
            {isExporting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Download size={14} />
            )}
            .ics Dosyası Oluştur
          </button>
        </div>
      </div>
    </div>
  );
}

export function IcsExportModal({
  isOpen,
  onClose,
  initialDosyaId,
  initialDosyaLabel,
}: IcsExportModalProps): React.JSX.Element | null {
  if (!isOpen) return null;
  return (
    <IcsExportModalContent
      key={initialDosyaId ?? "all"}
      onClose={onClose}
      initialDosyaId={initialDosyaId}
      initialDosyaLabel={initialDosyaLabel}
    />
  );
}
