import React from "react";
import { CalendarClock, Loader2, Lock, RefreshCw, Wand2 } from "lucide-react";
import { formatIsoToTrDate } from "../../../../../shared/monthlyClosingRule";
import type { MonthlyClosingInfo } from "../../../../../shared/monthlyClosingRule";
import type { ClosingStats, TimingBadgeInfo } from "../index.utils";

interface ClosingHeaderCardProps {
  closingInfo: MonthlyClosingInfo;
  timingBadge: TimingBadgeInfo;
  stats: ClosingStats;
  loading: boolean;
  selectedCount: number;
  bareTeminNoCount?: number;
  normalizingTeminNos?: boolean;
  onNormalizeTeminNos?: () => void;
  onRefresh: () => void;
  onBulkCloseAndLock: () => void;
}

export function ClosingHeaderCard({
  closingInfo,
  timingBadge,
  stats,
  loading,
  selectedCount,
  bareTeminNoCount = 0,
  normalizingTeminNos = false,
  onNormalizeTeminNos,
  onRefresh,
  onBulkCloseAndLock,
}: ClosingHeaderCardProps): React.JSX.Element {
  const closingRate =
    stats.total > 0 ? Math.round((stats.locked / stats.total) * 100) : 0;
  const ekapDoneCount = Math.max(0, stats.total - stats.ekapPending);
  const ekapRate =
    stats.total > 0 ? Math.round((ekapDoneCount / stats.total) * 100) : 0;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col gap-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-linear-to-br from-blue-600/15 to-indigo-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-200/50 dark:border-blue-800/40">
            <CalendarClock className="w-6 h-6" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg md:text-xl font-black tracking-tight text-slate-900 dark:text-white">
                Dosya Kapatma &amp; EKAP Hazırlık Merkezi
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${timingBadge.cls}`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
                {timingBadge.label} • {closingInfo.deadlineTr}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <strong className="text-slate-700 dark:text-slate-300">
                Kural:
              </strong>{" "}
              {closingInfo.ruleSummary}
              {closingInfo.wasShifted && (
                <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 font-semibold text-[11px]">
                  Normal tarih: {formatIsoToTrDate(closingInfo.rawTenthIso)}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {bareTeminNoCount > 0 && onNormalizeTeminNos && (
            <button
              type="button"
              onClick={onNormalizeTeminNos}
              disabled={normalizingTeminNos || loading}
              title="Veritabanında sadece rakam olarak kayıtlı temin numaralarını dosya yılına göre YIL/NO biçiminde günceller"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs font-bold shadow-xs cursor-pointer transition-colors disabled:opacity-50"
            >
              {normalizingTeminNos ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Wand2 className="w-3.5 h-3.5" />
              )}
              <span>Temin No&apos;lara Yıl Ekle ({bareTeminNoCount})</span>
            </button>
          )}
          {selectedCount > 0 && (
            <button
              type="button"
              onClick={onBulkCloseAndLock}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Seçilileri Kapat &amp; Kilitle ({selectedCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      {stats.total > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-600 dark:text-slate-400">
                Dönem Kapanış İlerlemesi
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {stats.locked}/{stats.total} (%{closingRate})
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-linear-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                style={{ width: `${closingRate}%` }}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-600 dark:text-slate-400">
                EKAP Bildirim Tamamlanma
              </span>
              <span className="font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
                {ekapDoneCount}/{stats.total} (%{ekapRate})
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-linear-to-r from-indigo-500 to-blue-500 transition-all duration-500"
                style={{ width: `${ekapRate}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
