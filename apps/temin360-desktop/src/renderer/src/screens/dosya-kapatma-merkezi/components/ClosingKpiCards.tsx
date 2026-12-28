import React from "react";
import {
  AlertTriangle,
  FileCheck2,
  FolderClock,
  FolderOpen,
  Printer,
  ShieldAlert,
} from "lucide-react";
import type { ClosingFilterTab, ClosingStats } from "../index.utils";

interface ClosingKpiCardsProps {
  stats: ClosingStats;
  activeTab: ClosingFilterTab;
  onSelectTab: (tab: ClosingFilterTab) => void;
}

export function ClosingKpiCards({
  stats,
  activeTab,
  onSelectTab,
}: ClosingKpiCardsProps): React.JSX.Element {
  const closingRate =
    stats.total > 0 ? Math.round((stats.locked / stats.total) * 100) : 0;
  const ekapDoneCount = Math.max(0, stats.total - stats.ekapPending);
  const ekapRate =
    stats.total > 0 ? Math.round((ekapDoneCount / stats.total) * 100) : 0;

  const kpiCards: Array<{
    id: ClosingFilterTab;
    label: string;
    value: number;
    hint: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: string;
    activeRing: string;
    iconTone: string;
  }> = [
    {
      id: "prior",
      label: "Önceki Dönem Açık",
      value: stats.prior,
      hint: "Öncelikli kapanış",
      icon: FolderClock,
      tone: "border-rose-200/80 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300 hover:border-rose-300 dark:hover:border-rose-700",
      activeRing: "ring-2 ring-rose-500/70 border-rose-400 dark:border-rose-600",
      iconTone: "bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300",
    },
    {
      id: "all",
      label: "Toplam Açık Dosya",
      value: stats.unclosed,
      hint: `${stats.total} toplam dosya`,
      icon: FolderOpen,
      tone: "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:border-blue-300 dark:hover:border-blue-700",
      activeRing: "ring-2 ring-blue-500/60 border-blue-400 dark:border-blue-600",
      iconTone: "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400",
    },
    {
      id: "missing",
      label: "Eksik Bilgili",
      value: stats.missing,
      hint: "Tamamlanmalı",
      icon: AlertTriangle,
      tone: "border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 hover:border-amber-300 dark:hover:border-amber-700",
      activeRing: "ring-2 ring-amber-500/70 border-amber-400 dark:border-amber-600",
      iconTone: "bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-300",
    },
    {
      id: "ekap",
      label: "EKAP Bekleyen",
      value: stats.ekapPending,
      hint: `%${ekapRate} tamamlandı`,
      icon: ShieldAlert,
      tone: "border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-300 hover:border-indigo-300 dark:hover:border-indigo-700",
      activeRing: "ring-2 ring-indigo-500/70 border-indigo-400 dark:border-indigo-600",
      iconTone: "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300",
    },
    {
      id: "unprinted",
      label: "Yazdırılmamış",
      value: stats.unprinted,
      hint:
        stats.totalPrintedDocs > 0
          ? `${stats.totalPrintedDocs} belge yazdırıldı`
          : "Çıktı alınmadı",
      icon: Printer,
      tone: "border-sky-200/80 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20 text-sky-700 dark:text-sky-300 hover:border-sky-300 dark:hover:border-sky-700",
      activeRing: "ring-2 ring-sky-500/70 border-sky-400 dark:border-sky-600",
      iconTone: "bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-300",
    },
    {
      id: "locked",
      label: "Kapatılan / Kilitli",
      value: stats.locked,
      hint: `%${closingRate} kapanış`,
      icon: FileCheck2,
      tone: "border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 hover:border-emerald-300 dark:hover:border-emerald-700",
      activeRing:
        "ring-2 ring-emerald-500/70 border-emerald-400 dark:border-emerald-600",
      iconTone:
        "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300",
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
      {kpiCards.map((card) => {
        const Icon = card.icon;
        const isActive = activeTab === card.id;
        return (
          <button
            key={card.label}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectTab(card.id)}
            className={`group text-left rounded-2xl border p-3.5 transition-all cursor-pointer focus:outline-none ${card.tone} ${
              isActive ? card.activeRing : "shadow-2xs hover:shadow-xs"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold leading-tight opacity-90">
                {card.label}
              </span>
              <span
                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${card.iconTone}`}
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-black tabular-nums mt-2 leading-none">
              {card.value}
            </div>
            <div className="text-[10px] font-semibold opacity-70 mt-1.5 truncate">
              {card.hint}
            </div>
          </button>
        );
      })}
    </div>
  );
}
