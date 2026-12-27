import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Download,
  FolderOpen,
  History,
  Lock,
  Pencil,
  Printer,
  Unlock,
} from "lucide-react";
import { cn } from "../../../../../utils/cn";
import { usePrintQueueStore } from "../../../../../store/printQueueStore";
import type { V2Tab } from "../index.types";
import { formatDateTR, formatDosyaNoWithYear } from "../index.utils";
import { DosyaStageStatusSelect } from "./DosyaStageStatusSelect";

export interface V2HeaderProps {
  dosyaId?: number | null;
  baslik: string;
  dosyaNo: string;
  ihaleUsulu: string;
  idareAdi: string;
  birimAdi: string;
  acilisTarihi?: string | null;
  currentStageNo?: number;
  isCompleted: boolean;
  activeTab: V2Tab;
  viewSwitcher?: React.ReactNode;
  onGoDosyalar: () => void;
  onSelectDetayTab: () => void;
  onEditDosya: () => void;
  onOpenCiktiMerkezi: () => void;
  onOpenEvrakAkisi: () => void;
  onOpenDenetim: () => void;
}

export function V2Header({
  dosyaId,
  baslik,
  dosyaNo,
  ihaleUsulu,
  idareAdi,
  birimAdi,
  acilisTarihi,
  currentStageNo,
  isCompleted,
  activeTab,
  viewSwitcher,
  onGoDosyalar,
  onSelectDetayTab,
  onEditDosya,
  onOpenCiktiMerkezi,
  onOpenEvrakAkisi,
  onOpenDenetim,
}: V2HeaderProps): React.JSX.Element {
  const [isLocked, setIsLocked] = useState(false);
  const [lockReason, setLockReason] = useState<string | null>(null);
  const [lockBusy, setLockBusy] = useState(false);
  const [readyCount, setReadyCount] = useState(0);
  const queueItems = usePrintQueueStore((s) => s.items);

  const printSummary = useMemo(() => {
    if (!dosyaId) {
      return { printedCount: 0, queuedCount: 0, lastPrintedAt: null as string | null };
    }
    const dQueue = queueItems.filter((q) => q.dosyaId === dosyaId);
    const printedDocs = dQueue.filter((q) => q.status === "printed");
    const queuedDocs = dQueue.filter((q) => q.status === "ready_to_print");
    const lastPrintedAt =
      printedDocs
        .map((q) => q.lastPrintedAt)
        .filter((v): v is string => Boolean(v))
        .sort()
        .reverse()[0] ?? null;
    return {
      printedCount: printedDocs.length,
      queuedCount: queuedDocs.length,
      lastPrintedAt,
    };
  }, [dosyaId, queueItems]);

  const lastPrintedLabel = printSummary.lastPrintedAt
    ? new Date(printSummary.lastPrintedAt).toLocaleString("tr-TR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  useEffect(() => {
    let mounted = true;
    if (!dosyaId) {
      setIsLocked(false);
      setLockReason(null);
      setReadyCount(0);
      return;
    }

    const loadLockState = async (): Promise<void> => {
      try {
        const res = await window.electron?.ipcRenderer.invoke(
          "db:query",
          "SELECT is_locked, lock_reason FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
          [dosyaId],
        );
        if (!mounted) return;
        const row = res?.success && Array.isArray(res.data) ? res.data[0] : null;
        if (row) {
          setIsLocked(Number(row.is_locked) === 1);
          setLockReason(row.lock_reason ? String(row.lock_reason) : null);
        }
      } catch {
        // ignore lock read errors
      }
    };

    const loadReadyCount = async (): Promise<void> => {
      try {
        const res = await window.electron?.ipcRenderer.invoke(
          "db:query",
          "SELECT COUNT(*) AS cnt FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ? AND COALESCE(is_deleted, 0) = 0",
          [dosyaId],
        );
        if (!mounted) return;
        const row = res?.success && Array.isArray(res.data) ? res.data[0] : null;
        setReadyCount(Number(row?.cnt ?? 0) || 0);
      } catch {
        if (mounted) setReadyCount(0);
      }
    };

    void loadLockState();
    void loadReadyCount();
    return () => {
      mounted = false;
    };
  }, [dosyaId]);

  const handleToggleLock = async (): Promise<void> => {
    if (!dosyaId || lockBusy) return;
    const nextLocked = !isLocked;
    setLockBusy(true);
    try {
      const nextReason = nextLocked ? "Kullanıcı tarafından kilitlendi" : null;
      const res = await window.electron?.ipcRenderer.invoke(
        "db:run",
        "UPDATE DATA_TeminDosyasi SET is_locked = ?, lock_reason = ? WHERE id = ?",
        [nextLocked ? 1 : 0, nextReason, dosyaId],
      );
      if (res?.success !== false) {
        setIsLocked(nextLocked);
        setLockReason(nextReason);
      }
    } finally {
      setLockBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav
          aria-label="Konum"
          className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
        >
          <button
            type="button"
            onClick={onGoDosyalar}
            className="hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
          >
            Dosyalar
          </button>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            Dosya Detayı
          </span>
        </nav>

        {viewSwitcher}
      </div>

      <header className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-800/60">
              <FolderOpen className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60">
                  {ihaleUsulu}
                </span>
                {dosyaId ? (
                  <DosyaStageStatusSelect
                    dosyaId={dosyaId}
                    teminNo={dosyaNo}
                    currentStageNo={currentStageNo}
                    isCompleted={isCompleted}
                    disabled={isLocked}
                    size="sm"
                  />
                ) : (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border",
                      isCompleted
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                        : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
                    )}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {isCompleted ? "Alım Tamamlandı" : "Devam Ediyor"}
                  </span>
                )}
                {isLocked && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70"
                    title={lockReason || "Bu dosya kilitli olduğu için düzenlenemez"}
                  >
                    <Lock className="h-3 w-3" />
                    Dosya Kilitli
                  </span>
                )}
                {dosyaId && (
                  <button
                    type="button"
                    onClick={onOpenDenetim}
                    title={
                      lastPrintedLabel
                        ? `Son yazdırma: ${lastPrintedLabel} — Yazdırma ve denetim merkezinde aç`
                        : "Yazdırma ve denetim merkezinde aç"
                    }
                    className="inline-flex items-center gap-1 flex-wrap cursor-pointer group"
                  >
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border transition-colors",
                        printSummary.printedCount > 0
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 group-hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                          : "bg-slate-100 text-slate-500 border-slate-200 group-hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
                      )}
                    >
                      <Printer className="h-3 w-3" />
                      {printSummary.printedCount > 0
                        ? `${printSummary.printedCount} yazdırıldı`
                        : "Yazdırılmadı"}
                    </span>
                    {readyCount > 0 && (
                      <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 border border-blue-200/70 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60">
                        {readyCount} hazır
                      </span>
                    )}
                    {printSummary.queuedCount > 0 && (
                      <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 border border-amber-200/70 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60">
                        {printSummary.queuedCount} kuyrukta
                      </span>
                    )}
                  </button>
                )}
              </div>
              <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                {baslik}
              </h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                  {formatDosyaNoWithYear(dosyaNo, acilisTarihi)}
                </span>
                <span>•</span>
                <span>{idareAdi || birimAdi}</span>
                <span>•</span>
                <span>{formatDateTR(acilisTarihi)}</span>
                {lastPrintedLabel && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      Son yazdırma: {lastPrintedLabel}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-50/90 p-1.5 border border-slate-200/70 dark:bg-slate-800/50 dark:border-slate-700/70">
            {dosyaId && (
              <button
                type="button"
                disabled={lockBusy}
                onClick={() => void handleToggleLock()}
                title={
                  isLocked
                    ? "Dosya kilidini aç ve düzenlemeye izin ver"
                    : "Dosyayı kilitle ve değişikliklere kapat"
                }
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all active:scale-95 cursor-pointer disabled:opacity-50 border",
                  isLocked
                    ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600/20 shadow-2xs"
                    : "bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 border-slate-200/90 dark:bg-slate-900 dark:text-slate-200 dark:border-slate-700 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 dark:hover:border-rose-800/60",
                )}
              >
                {isLocked ? (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Kilidi Aç</span>
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    <span>Kilitle</span>
                  </>
                )}
              </button>
            )}

            {activeTab !== "detay" && (
              <button
                type="button"
                onClick={() => (dosyaId ? onSelectDetayTab() : onEditDosya())}
                title="Dosya bilgilerini düzenle"
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200/80 bg-blue-50/80 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 active:scale-95 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/50 cursor-pointer transition-all"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Düzenle</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenCiktiMerkezi}
              title="Çıktı ve toplu yazdırma merkezini aç"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/80 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 active:scale-95 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer transition-all"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Yazdır</span>
            </button>

            <button
              type="button"
              onClick={onOpenEvrakAkisi}
              title="Evrak akışını ve dışa aktarma seçeneklerini aç"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer transition-all"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Dışa Aktar</span>
            </button>

            <button
              type="button"
              onClick={onOpenDenetim}
              title="İşlem geçmişi ve denetim kaydını görüntüle"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 active:scale-95 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer transition-all"
            >
              <History className="h-3.5 w-3.5" />
              <span>Geçmiş</span>
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
