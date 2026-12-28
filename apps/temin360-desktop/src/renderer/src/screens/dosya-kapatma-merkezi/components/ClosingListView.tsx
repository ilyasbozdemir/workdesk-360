import React from "react";
import { Calendar } from "lucide-react";
import { formatTRY } from "../../../utils/formatters";
import type { ClosingViewProps } from "./ClosingTableView";
import {
  DossierFlags,
  DossierRowActions,
  DossierStatusBadge,
  EkapStatusControl,
  PrintStatusButton,
} from "./ClosingStatusBadges";

export function ClosingListView({
  items,
  printMap,
  selectedIds,
  busyId,
  onToggleSelect,
  onOpenDossier,
  onOpenPrintCenter,
  onEditEkap,
  onToggleLock,
  onCloseAndLock,
}: ClosingViewProps): React.JSX.Element {
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-800">
      {items.map((item) => {
        const isBusy = busyId === item.id;
        const isSelected = selectedIds.includes(item.id);
        const isUrgent =
          item.isPriorPeriod && !item.isClosed && !item.isLocked;
        const pInfo = printMap.get(item.id) ?? {
          readyCount: item.readyCount,
          queuedCount: 0,
          printedCount: 0,
          lastPrintedAt: null,
        };

        const accentClass = item.isLocked
          ? "border-l-emerald-500"
          : isUrgent
            ? "border-l-rose-500"
            : item.missingItems.length > 0
              ? "border-l-amber-400"
              : "border-l-blue-500";

        return (
          <div
            key={item.id}
            className={`flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-4 py-3 border-l-4 transition-colors ${accentClass} ${
              isSelected
                ? "bg-blue-50/60 dark:bg-blue-950/25"
                : isUrgent
                  ? "bg-rose-50/20 dark:bg-rose-950/10 hover:bg-rose-50/45 dark:hover:bg-rose-950/20"
                  : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
            }`}
          >
            {/* Sol: Seçim + Dosya Bilgisi */}
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <input
                type="checkbox"
                disabled={item.isLocked}
                checked={isSelected}
                onChange={() => onToggleSelect(item.id)}
                aria-label={`${item.teminNo} dosyasını seç`}
                className="mt-1 rounded border-slate-300 dark:border-slate-600 cursor-pointer disabled:opacity-40 shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center flex-wrap gap-2">
                  <span className="font-mono text-xs font-black text-slate-800 dark:text-slate-100 tabular-nums">
                    {item.teminNo}
                  </span>
                  <span className="font-bold text-xs text-slate-900 dark:text-white truncate max-w-md" title={item.subject}>
                    {item.subject}
                  </span>
                  <DossierFlags item={item} />
                </div>

                <div className="flex items-center flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Calendar className="w-3 h-3 opacity-70" />
                    {item.periodDisplay}
                  </span>
                  <span className="font-mono font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                    {item.amount > 0 ? formatTRY(item.amount) : "—"}
                  </span>
                  <DossierStatusBadge item={item} />
                </div>
              </div>
            </div>

            {/* Sağ: Yazdırma, EKAP ve Aksiyonlar */}
            <div className="flex items-center flex-wrap justify-between lg:justify-end gap-2.5 pl-7 lg:pl-0 shrink-0">
              <PrintStatusButton
                pInfo={pInfo}
                showLastDate={false}
                onClick={() => onOpenPrintCenter(item)}
              />
              <EkapStatusControl item={item} onEditEkap={onEditEkap} />
              <DossierRowActions
                item={item}
                isBusy={isBusy}
                onOpenDossier={onOpenDossier}
                onToggleLock={onToggleLock}
                onCloseAndLock={onCloseAndLock}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
