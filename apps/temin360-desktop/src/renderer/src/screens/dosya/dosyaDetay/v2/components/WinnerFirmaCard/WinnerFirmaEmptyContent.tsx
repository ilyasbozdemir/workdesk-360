import React from "react";
import { Building2, Users } from "lucide-react";

export interface WinnerFirmaEmptyContentProps {
  onOpenIstekliFirmalar: () => void;
}

export function WinnerFirmaEmptyContent({
  onOpenIstekliFirmalar,
}: WinnerFirmaEmptyContentProps): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-800/30">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800">
        <Building2 className="h-5 w-5" />
      </div>
      <div className="space-y-1">
        <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
          Kazanan yüklenici seçilmedi
        </p>
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Piyasa fiyat araştırmasını tamamlayarak yüklenici firmayı
          belirleyebilirsiniz.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onOpenIstekliFirmalar}
          className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300 cursor-pointer"
        >
          <Users className="h-3.5 w-3.5" />
          <span>İstekli Firmalar</span>
        </button>
      </div>
    </div>
  );
}
