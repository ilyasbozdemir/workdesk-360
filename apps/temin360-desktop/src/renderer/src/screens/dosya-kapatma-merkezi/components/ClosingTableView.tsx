import React, { useEffect, useRef } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { formatTRY } from "../../../utils/formatters";
import type {
  ClosingSortDirection,
  ClosingSortKey,
  DossierClosingItem,
  DossierPrintSummary,
} from "../index.utils";
import {
  DossierFlags,
  DossierRowActions,
  DossierStatusBadge,
  EkapStatusControl,
  PrintStatusButton,
} from "./ClosingStatusBadges";

export interface ClosingViewProps {
  items: DossierClosingItem[];
  printMap: Map<number, DossierPrintSummary>;
  selectedIds: number[];
  selectableIds: number[];
  allSelectedInView: boolean;
  someSelectedInView: boolean;
  busyId: number | null;
  sortKey: ClosingSortKey;
  sortDir: ClosingSortDirection;
  onSortChange: (key: ClosingSortKey) => void;
  onToggleSelect: (id: number) => void;
  onToggleSelectAll: (ids: number[]) => void;
  onOpenDossier: (item: DossierClosingItem) => void;
  onOpenPrintCenter: (item: DossierClosingItem) => void;
  onEditEkap: (item: DossierClosingItem) => void;
  onToggleLock: (item: DossierClosingItem) => void;
  onCloseAndLock: (item: DossierClosingItem) => void;
}

function SortableHeader({
  label,
  colKey,
  sortKey,
  sortDir,
  onSort,
  align = "left",
}: {
  label: string;
  colKey: ClosingSortKey;
  sortKey: ClosingSortKey;
  sortDir: ClosingSortDirection;
  onSort: (key: ClosingSortKey) => void;
  align?: "left" | "right";
}): React.JSX.Element {
  const isActive = sortKey === colKey;
  const Icon = !isActive ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      aria-sort={
        isActive ? (sortDir === "asc" ? "ascending" : "descending") : "none"
      }
      className={`py-3 px-3 ${align === "right" ? "text-right" : "text-left"}`}
    >
      <button
        type="button"
        onClick={() => onSort(colKey)}
        className={`inline-flex items-center gap-1 uppercase tracking-wide text-[11px] font-bold transition-colors cursor-pointer select-none ${
          align === "right" ? "flex-row-reverse" : ""
        } ${
          isActive
            ? "text-blue-700 dark:text-blue-400"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
        }`}
      >
        <span>{label}</span>
        <Icon
          className={`w-3.5 h-3.5 shrink-0 ${isActive ? "opacity-100" : "opacity-50"}`}
        />
      </button>
    </th>
  );
}

const DEFAULT_PRINT_INFO: DossierPrintSummary = {
  readyCount: 0,
  queuedCount: 0,
  printedCount: 0,
  lastPrintedAt: null,
};

export function ClosingTableView({
  items,
  printMap,
  selectedIds,
  selectableIds,
  allSelectedInView,
  someSelectedInView,
  busyId,
  sortKey,
  sortDir,
  onSortChange,
  onToggleSelect,
  onToggleSelectAll,
  onOpenDossier,
  onOpenPrintCenter,
  onEditEkap,
  onToggleLock,
  onCloseAndLock,
}: ClosingViewProps): React.JSX.Element {
  const selectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelectedInView;
    }
  }, [someSelectedInView]);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50">
            <th className="py-3 px-3.5 w-10">
              <input
                ref={selectAllRef}
                type="checkbox"
                checked={allSelectedInView}
                disabled={selectableIds.length === 0}
                onChange={() => onToggleSelectAll(selectableIds)}
                aria-label="Açık dosyaların tümünü seç"
                className="rounded border-slate-300 dark:border-slate-600 cursor-pointer disabled:opacity-40"
              />
            </th>
            <SortableHeader
              label="Dosya"
              colKey="teminNo"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSortChange}
            />
            <SortableHeader
              label="Tarih"
              colKey="date"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSortChange}
            />
            <SortableHeader
              label="Yaklaşık Maliyet"
              colKey="amount"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSortChange}
              align="right"
            />
            <SortableHeader
              label="Eksikler / Durum"
              colKey="status"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSortChange}
            />
            <SortableHeader
              label="Belge / Yazdırma"
              colKey="printed"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSortChange}
            />
            <SortableHeader
              label="EKAP"
              colKey="ekap"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={onSortChange}
            />
            <th className="py-3 px-3.5 text-right text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
              İşlemler
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {items.map((item) => {
            const isBusy = busyId === item.id;
            const isSelected = selectedIds.includes(item.id);
            const pInfo = printMap.get(item.id) ?? {
              ...DEFAULT_PRINT_INFO,
              readyCount: item.readyCount,
            };
            return (
              <tr
                key={item.id}
                className={`transition-colors ${
                  isSelected
                    ? "bg-blue-50/60 dark:bg-blue-950/25"
                    : item.isPriorPeriod && !item.isClosed && !item.isLocked
                      ? "bg-rose-50/25 dark:bg-rose-950/10 hover:bg-rose-50/50 dark:hover:bg-rose-950/20"
                      : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                }`}
              >
                <td className="py-3 px-3.5">
                  <input
                    type="checkbox"
                    disabled={item.isLocked}
                    checked={isSelected}
                    onChange={() => onToggleSelect(item.id)}
                    aria-label={`${item.teminNo} dosyasını seç`}
                    className="rounded border-slate-300 dark:border-slate-600 cursor-pointer disabled:opacity-40"
                  />
                </td>
                <td className="py-3 px-3 min-w-[220px]">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                      {item.teminNo}
                    </span>
                    <DossierFlags item={item} />
                  </div>
                  <div
                    className="font-semibold text-slate-900 dark:text-white truncate max-w-xs mt-0.5"
                    title={item.subject}
                  >
                    {item.subject}
                  </div>
                </td>
                <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                  {item.periodDisplay}
                </td>
                <td className="py-3 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap tabular-nums">
                  {item.amount > 0 ? formatTRY(item.amount) : "—"}
                </td>
                <td className="py-3 px-3">
                  <DossierStatusBadge item={item} />
                </td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <PrintStatusButton
                    pInfo={pInfo}
                    onClick={() => onOpenPrintCenter(item)}
                  />
                </td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <EkapStatusControl item={item} onEditEkap={onEditEkap} />
                </td>
                <td className="py-3 px-3.5 text-right whitespace-nowrap">
                  <DossierRowActions
                    item={item}
                    isBusy={isBusy}
                    onOpenDossier={onOpenDossier}
                    onToggleLock={onToggleLock}
                    onCloseAndLock={onCloseAndLock}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
