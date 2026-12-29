import React from "react";
import { MessageSquare, Plus } from "lucide-react";

export interface NotlarOzetCardProps {
  notlarSlot?: React.ReactNode;
  onOpenNotlar: () => void;
}

export function NotlarOzetCard({
  notlarSlot,
  onOpenNotlar,
}: NotlarOzetCardProps): React.JSX.Element {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-4 flex flex-col">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          Notlar
        </h2>
        <button
          type="button"
          onClick={onOpenNotlar}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="h-3 w-3" />
          Tümünü Gör
        </button>
      </div>
      {notlarSlot ? (
        <div className="flex-1 min-h-0 max-h-[320px] overflow-y-auto pr-0.5">
          {notlarSlot}
        </div>
      ) : (
        <div className="flex-1 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-850/50 dark:text-slate-400">
          Bu alım için notları görüntülemek veya yeni not eklemek için Notlar
          sekmesini açın.
        </div>
      )}
    </section>
  );
}
