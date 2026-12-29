import React from "react";
import { CheckCircle2, Circle, History } from "lucide-react";
import { cn } from "../../../../../utils/cn";
import type { TimelineItem } from "../index.types";

export interface SurecTimelineCardProps {
  timelineItems: TimelineItem[];
  currentStageNo: number;
  onOpenStage: (stageNo: number) => void;
}

export function SurecTimelineCard({
  timelineItems,
  currentStageNo,
  onOpenStage,
}: SurecTimelineCardProps): React.JSX.Element {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 flex flex-col">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <History className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          İşlem Süreci
        </h2>
        <button
          type="button"
          onClick={() => onOpenStage(Math.min(4, Math.max(1, currentStageNo)))}
          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          Tüm Adımlar
        </button>
      </div>

      <ol className="relative flex-1 space-y-3.5 border-l-2 border-slate-100 pl-5 dark:border-slate-800 ml-2.5">
        {timelineItems.map((item) => {
          const isDone = item.status === "done";
          const isActive =
            item.status === "active" || item.status === "pending";
          return (
            <li key={item.id} className="relative">
              <span
                className={cn(
                  "absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 bg-white dark:bg-slate-900",
                  isDone
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : isActive
                      ? "border-blue-500 text-blue-500"
                      : "border-slate-300 text-slate-300 dark:border-slate-700",
                )}
              >
                {isDone ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <Circle className="h-2.5 w-2.5 fill-current" />
                )}
              </span>

              <button
                type="button"
                onClick={() => onOpenStage(item.stage)}
                className="flex w-full items-start justify-between gap-2 rounded-xl p-1.5 -m-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-850 cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                    {item.title}
                  </span>
                  {item.date && item.date !== "—" && (
                    <span className="block text-[10px] text-slate-400">
                      {item.date}
                    </span>
                  )}
                  <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                    {item.desc}
                  </span>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold border",
                    isDone
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                      : item.badge === "Başlanmadı"
                        ? "bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                        : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60",
                  )}
                >
                  {item.badge}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
