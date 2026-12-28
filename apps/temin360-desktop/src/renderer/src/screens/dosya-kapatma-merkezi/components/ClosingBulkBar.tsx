import React from "react";
import { Lock, LockOpen } from "lucide-react";

interface ClosingBulkBarProps {
  selectedCount: number;
  selectedOpenCount: number;
  selectedLockedCount: number;
  allSelectedInView: boolean;
  selectableCount: number;
  onToggleSelectAll: () => void;
  onClearSelection: () => void;
  onBulkCloseAndLock: () => void;
  onBulkUnlock: () => void;
}

export function ClosingBulkBar({
  selectedCount,
  selectedOpenCount,
  selectedLockedCount,
  allSelectedInView,
  selectableCount,
  onToggleSelectAll,
  onClearSelection,
  onBulkCloseAndLock,
  onBulkUnlock,
}: ClosingBulkBarProps): React.JSX.Element | null {
  if (selectedCount === 0) return null;

  return (
    <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-3 font-semibold text-blue-900 dark:text-blue-200">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-blue-600 text-white text-[10px] font-black tabular-nums">
            {selectedCount}
          </span>
          <span>dosya seçildi</span>
        </div>
        {selectableCount > 0 && (
          <button
            type="button"
            onClick={onToggleSelectAll}
            className="text-[11px] font-bold text-blue-700 dark:text-blue-300 underline underline-offset-2 cursor-pointer hover:text-blue-900 dark:hover:text-blue-100"
          >
            {allSelectedInView
              ? "Görünümdekilerin seçimini kaldır"
              : `Tümünü seç (${selectableCount})`}
          </button>
        )}
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={onClearSelection}
          className="px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 text-[11px] font-bold cursor-pointer transition-colors"
        >
          Seçimi Temizle
        </button>
        {selectedLockedCount > 0 && (
          <button
            type="button"
            onClick={onBulkUnlock}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 text-[11px] font-bold cursor-pointer transition-colors"
          >
            <LockOpen className="w-3 h-3" />
            <span>Toplu Kilidi Aç ({selectedLockedCount})</span>
          </button>
        )}
        {selectedOpenCount > 0 && (
          <button
            type="button"
            onClick={onBulkCloseAndLock}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
          >
            <Lock className="w-3 h-3" />
            <span>Toplu Kapat &amp; Kilitle ({selectedOpenCount})</span>
          </button>
        )}
      </div>
    </div>
  );
}
