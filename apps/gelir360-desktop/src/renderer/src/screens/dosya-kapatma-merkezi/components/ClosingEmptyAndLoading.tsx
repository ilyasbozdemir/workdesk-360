import React from "react";
import { Inbox, X } from "lucide-react";
import type { ClosingViewMode } from "../index.utils";

export function ClosingLoadingState({
  viewMode,
}: {
  viewMode: ClosingViewMode;
}): React.JSX.Element {
  if (viewMode === "grid") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 p-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 animate-pulse"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800" />
            </div>
            <div className="h-4 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="h-7 flex-1 rounded-lg bg-slate-100 dark:bg-slate-800" />
              <div className="h-7 flex-1 rounded-lg bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-800">
      <div className="px-4 py-3 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] font-bold text-slate-400">
        Dosyalar yükleniyor...
      </div>
      {Array.from({ length: 5 }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center gap-4 px-4 py-4 animate-pulse"
        >
          <div className="w-4 h-4 rounded bg-slate-200 dark:bg-slate-800 shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-64 max-w-full rounded bg-slate-100 dark:bg-slate-800/70" />
          </div>
          <div className="h-3 w-20 rounded bg-slate-100 dark:bg-slate-800 hidden md:block" />
          <div className="h-6 w-28 rounded-full bg-slate-100 dark:bg-slate-800 hidden sm:block" />
          <div className="h-7 w-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

export function ClosingEmptyState({
  hasActiveFilter,
  onClearFilters,
}: {
  hasActiveFilter: boolean;
  onClearFilters: () => void;
}): React.JSX.Element {
  return (
    <div className="px-6 py-14 flex flex-col items-center justify-center text-center gap-3">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
        <Inbox className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
          Seçili filtreye uygun dosya bulunmuyor
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
          {hasActiveFilter
            ? "Arama kriterini veya seçili filtreyi temizleyerek tüm dosyaları görüntüleyebilirsiniz."
            : "Henüz kapatma ve EKAP takibine alınmış dosya kaydı bulunmuyor."}
        </p>
      </div>
      {hasActiveFilter && (
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
        >
          <X className="w-3.5 h-3.5" />
          <span>Filtreleri Temizle</span>
        </button>
      )}
    </div>
  );
}
