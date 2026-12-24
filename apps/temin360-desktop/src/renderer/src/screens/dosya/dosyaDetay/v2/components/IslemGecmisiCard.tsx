import React from "react";
import { ArrowRight, CheckCircle2, History } from "lucide-react";
import { cn } from "../../../../../utils/cn";
import type { HistoryItem } from "../index.types";

export interface IslemGecmisiCardProps {
  historyItems: HistoryItem[];
  onOpenDenetim: () => void;
}

export function IslemGecmisiCard({
  historyItems,
  onOpenDenetim,
}: IslemGecmisiCardProps): React.JSX.Element {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 flex flex-col">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <History className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          İşlem Geçmişi
        </h2>
        <button
          type="button"
          onClick={onOpenDenetim}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[10.5px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <span>Tümü</span>
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>

      <ul className="space-y-3">
        {historyItems.map((h) => (
          <li key={h.id} className="flex items-start gap-2.5 text-xs">
            <span
              className={cn(
                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
                h.tone === "emerald"
                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : h.tone === "blue"
                    ? "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
              )}
            >
              <CheckCircle2 className="h-3 w-3" />
            </span>
            <div className="min-w-0">
              <span className="block text-[10px] text-slate-400">{h.date}</span>
              <span className="block font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                {h.text}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
