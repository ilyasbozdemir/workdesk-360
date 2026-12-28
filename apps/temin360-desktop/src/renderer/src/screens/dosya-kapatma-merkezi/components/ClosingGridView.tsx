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

export function ClosingGridView({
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
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 p-4 bg-slate-50/40 dark:bg-slate-950/20">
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

        return (
          <article
            key={item.id}
            className={`group flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
              isSelected
                ? "border-blue-400 dark:border-blue-600 bg-blue-50/40 dark:bg-blue-950/25 ring-1 ring-blue-400/50"
                : isUrgent
                  ? "border-rose-200 dark:border-rose-900/70 bg-rose-50/25 dark:bg-rose-950/15 hover:border-rose-300 dark:hover:border-rose-700"
                  : item.isLocked
                    ? "border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700"
                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-xs"
            }`}
          >
            {/* Kart Üst Satır */}
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <input
                    type="checkbox"
                    disabled={item.isLocked}
                    checked={isSelected}
                    onChange={() => onToggleSelect(item.id)}
                    aria-label={`${item.teminNo} dosyasını seç`}
                    className="rounded border-slate-300 dark:border-slate-600 cursor-pointer disabled:opacity-40 shrink-0"
                  />
                  <span className="font-mono text-xs font-black text-slate-800 dark:text-slate-100 tabular-nums">
                    {item.teminNo}
                  </span>
                  <DossierFlags item={item} />
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums shrink-0">
                  <Calendar className="w-3 h-3 opacity-70" />
                  {item.periodDisplay}
                </span>
              </div>

              {/* Konu */}
              <h3
                className="text-sm font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 min-h-[2.5rem]"
                title={item.subject}
              >
                {item.subject}
              </h3>

              {/* Tutar */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Yaklaşık Maliyet
                </span>
                <span className="font-mono text-xs font-black text-slate-900 dark:text-white tabular-nums">
                  {item.amount > 0 ? formatTRY(item.amount) : "—"}
                </span>
              </div>

              {/* Durum & Eksikler */}
              <div>
                <DossierStatusBadge item={item} />
              </div>

              {/* Yazdırma & EKAP */}
              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                <PrintStatusButton
                  pInfo={pInfo}
                  showLastDate={false}
                  onClick={() => onOpenPrintCenter(item)}
                />
                <EkapStatusControl item={item} onEditEkap={onEditEkap} />
              </div>
            </div>

            {/* Kart Alt Aksiyonlar */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <DossierRowActions
                item={item}
                isBusy={isBusy}
                fullWidth
                onOpenDossier={onOpenDossier}
                onToggleLock={onToggleLock}
                onCloseAndLock={onCloseAndLock}
              />
            </div>
          </article>
        );
      })}
    </div>
  );
}
