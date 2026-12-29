import React from "react";
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  LayoutGrid,
  List,
  Search,
  Table2,
  X,
} from "lucide-react";
import {
  CLOSING_SORT_OPTIONS,
  type ClosingFilterTab,
  type ClosingSortDirection,
  type ClosingSortKey,
  type ClosingViewMode,
} from "../index.utils";

interface ClosingToolbarProps {
  filterTabs: Array<{ id: ClosingFilterTab; label: string }>;
  activeTab: ClosingFilterTab;
  onSelectTab: (tab: ClosingFilterTab) => void;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  sortKey: ClosingSortKey;
  sortDir: ClosingSortDirection;
  onSortChange: (key: ClosingSortKey) => void;
  onToggleSortDirection: () => void;
  viewMode: ClosingViewMode;
  onViewModeChange: (mode: ClosingViewMode) => void;
  totalCount: number;
  loading: boolean;
}

const VIEW_MODES: Array<{
  id: ClosingViewMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "table", label: "Tablo görünümü", icon: Table2 },
  { id: "grid", label: "Kart (Grid) görünümü", icon: LayoutGrid },
  { id: "list", label: "Liste görünümü", icon: List },
];

export function ClosingToolbar({
  filterTabs,
  activeTab,
  onSelectTab,
  searchTerm,
  onSearchChange,
  sortKey,
  sortDir,
  onSortChange,
  onToggleSortDirection,
  viewMode,
  onViewModeChange,
  totalCount,
  loading,
}: ClosingToolbarProps): React.JSX.Element {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-col gap-3">
      {/* Üst Satır: Filtre Sekmeleri */}
      <div className="flex flex-wrap items-center gap-1.5">
        {filterTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                isActive
                  ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Alt Satır: Arama, Sıralama (ASC/DESC), Görünüm Seçici */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
        <div className="relative flex-1 md:max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Dosya no, konu veya DTN ara..."
            className="w-full h-9 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-colors"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Aramayı temizle"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Hızlı Sıralama Kısayolları */}
          <div className="inline-flex items-center p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 h-9">
            {(
              [
                { key: "date", label: "Tarih" },
                { key: "teminNo", label: "Dosya No" },
              ] as const
            ).map((quick) => {
              const isActive = sortKey === quick.key;
              return (
                <button
                  key={quick.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onSortChange(quick.key)}
                  className={`inline-flex items-center px-2.5 h-full rounded-[9px] text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  {quick.label}
                </button>
              );
            })}
          </div>

          {/* Sıralama Alanı & Yönü */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden h-9">
            <select
              aria-label="Sıralama ölçütü"
              value={sortKey}
              onChange={(e) => onSortChange(e.target.value as ClosingSortKey)}
              className="h-full pl-3 pr-2 bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer"
            >
              {CLOSING_SORT_OPTIONS.map((opt) => (
                <option
                  key={opt.key}
                  value={opt.key}
                  className="bg-white dark:bg-slate-900"
                >
                  Sırala: {opt.label}
                </option>
              ))}
            </select>
            <div className="w-px h-5 bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              onClick={onToggleSortDirection}
              title={
                sortDir === "asc"
                  ? "Artan (A-Z / Küçükten Büyüğe) — Tersine çevirmek için tıkla"
                  : "Azalan (Z-A / Büyükten Küçüğe) — Tersine çevirmek için tıkla"
              }
              aria-label={
                sortDir === "asc" ? "Artan sıralama" : "Azalan sıralama"
              }
              className="inline-flex items-center gap-1 h-full px-2.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/70 transition-colors cursor-pointer"
            >
              {sortDir === "asc" ? (
                <>
                  <ArrowUpNarrowWide className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>ASC</span>
                </>
              ) : (
                <>
                  <ArrowDownWideNarrow className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  <span>DESC</span>
                </>
              )}
            </button>
          </div>

          {/* Görünüm Seçici: Tablo / Grid / Liste */}
          <div
            role="group"
            aria-label="Görünüm modu"
            className="inline-flex items-center p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800 h-9"
          >
            {VIEW_MODES.map(({ id, label, icon: Icon }) => {
              const active = viewMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={active}
                  onClick={() => onViewModeChange(id)}
                  className={`inline-flex items-center justify-center w-8 h-full rounded-[9px] transition-all cursor-pointer ${
                    active
                      ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>

          {!loading && (
            <span className="inline-flex items-center px-2.5 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
              {totalCount} dosya
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
