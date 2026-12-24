import React from "react";
import { Building2, ChevronRight, Table } from "lucide-react";

export interface WinnerFirmaEmptyContentProps {
  firmalarCount?: number;
  kalemlerCount?: number;
  onOpenPiyasaSection: (section: "firms" | "matrix") => void;
}

export function WinnerFirmaEmptyContent({
  firmalarCount = 0,
  kalemlerCount = 0,
  onOpenPiyasaSection,
}: WinnerFirmaEmptyContentProps): React.JSX.Element {
  const needsFirms = firmalarCount === 0;

  return (
    <div className="flex flex-1 flex-col justify-between gap-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 dark:border-slate-700/80 dark:bg-slate-800/20">
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 pt-2 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-2xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-slate-500 dark:ring-slate-700">
          <Building2 className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
            Kazanan yüklenici seçilmedi
          </p>
          <p className="mx-auto max-w-[260px] text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
            Yükleniciyi belirlemek için aşağıdaki adımlardan devam edin.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onOpenPiyasaSection("firms")}
          className={
            needsFirms
              ? "group flex w-full items-center gap-3 rounded-xl bg-blue-600 px-3.5 py-3 text-left text-white shadow-xs transition-all hover:bg-blue-700 cursor-pointer"
              : "group flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-all hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-blue-700/70 dark:hover:bg-blue-950/30 cursor-pointer"
          }
        >
          <span
            className={
              needsFirms
                ? "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white"
                : "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
            }
          >
            <Building2 className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span
                className={
                  needsFirms
                    ? "text-xs font-bold text-white"
                    : "text-xs font-bold text-slate-800 dark:text-slate-100"
                }
              >
                İstekli Firmalar
              </span>
              <span
                className={
                  needsFirms
                    ? "rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                    : "rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }
              >
                {firmalarCount} firma
              </span>
            </div>
            <p
              className={
                needsFirms
                  ? "truncate text-[10.5px] text-blue-100"
                  : "truncate text-[10.5px] text-slate-500 dark:text-slate-400"
              }
            >
              {needsFirms
                ? "Firma ekleyerek araştırmayı başlatın"
                : "Kayıtlı firmaları görüntüle veya düzenle"}
            </p>
          </div>
          <ChevronRight
            className={
              needsFirms
                ? "h-4 w-4 shrink-0 text-white/80 transition-transform group-hover:translate-x-0.5"
                : "h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600"
            }
          />
        </button>

        <button
          type="button"
          onClick={() => onOpenPiyasaSection("matrix")}
          className="group flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-all hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-emerald-700/70 dark:hover:bg-emerald-950/30 cursor-pointer"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
            <Table className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Fiyat Matrisi
              </span>
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {kalemlerCount} kalem
              </span>
            </div>
            <p className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
              Teklif fiyatlarını girip karşılaştırın
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-600" />
        </button>
      </div>
    </div>
  );
}
