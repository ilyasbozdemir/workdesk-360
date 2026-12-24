import React from "react";
import { ArrowUpRight, Calculator, Coins, Trophy } from "lucide-react";
import { fmt } from "../../merkez/types";
import type { DosyaDetayV2Firma } from "../index.types";

export interface V2KpiStripProps {
  winnerFirma: DosyaDetayV2Firma | null;
  alimBedeli: number;
  kdvDahilTutar: number;
  onOpenFirmaDetay?: () => void;
}

/**
 * Yalnızca alım bedeli (fiyat) belirlendikten sonra anlamlı özet KPI kartlarını gösterir.
 * Dosya No ve Açılış Tarihi zaten V2Header içinde yer aldığından tekrar edilmez.
 */
export function V2KpiStrip({
  winnerFirma,
  alimBedeli,
  kdvDahilTutar,
  onOpenFirmaDetay,
}: V2KpiStripProps): React.JSX.Element | null {
  if (alimBedeli <= 0) {
    return null;
  }

  const hasClickableWinner = Boolean(winnerFirma?.id && onOpenFirmaDetay);

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {hasClickableWinner && winnerFirma ? (
        <button
          type="button"
          onClick={onOpenFirmaDetay}
          title="Firma detayına git"
          className="group rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-xs transition-all hover:border-blue-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700 cursor-pointer"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <Trophy className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Kazanan Firma
                  <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100 text-blue-600" />
                </span>
                <span className="block truncate text-sm font-extrabold text-slate-900 group-hover:text-blue-700 dark:text-white dark:group-hover:text-blue-300">
                  {winnerFirma.unvan}
                </span>
                <span className="block font-mono text-[10px] text-slate-400">
                  {winnerFirma.vergiNo
                    ? `VKN: ${winnerFirma.vergiNo}`
                    : "Firma detayını aç"}
                </span>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
              ✓ Seçildi
            </span>
          </div>
        </button>
      ) : (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Kazanan Firma
              </span>
              <span className="block truncate text-sm font-extrabold text-slate-900 dark:text-white">
                {winnerFirma?.unvan || "Henüz belirlenmedi"}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
            <Coins className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Alım Bedeli
            </span>
            <span className="block text-base font-black text-slate-900 dark:text-white">
              {fmt(alimBedeli)}
            </span>
            <span className="block text-[10px] text-slate-400">KDV Hariç</span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              KDV Dahil Tutar
            </span>
            <span className="block text-base font-black text-slate-900 dark:text-white">
              {fmt(kdvDahilTutar)}
            </span>
            <span className="block text-[10px] text-slate-400">
              Tahmini (%20 KDV bazlı)
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
