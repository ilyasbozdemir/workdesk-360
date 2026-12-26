import React from "react";
import { ArrowRight, ArrowUpRight, Calculator, Coins, Scale, Trophy } from "lucide-react";
import { fmt } from "../../merkez/types";
import type { DosyaDetayV2Firma } from "../index.types";

export interface V2KpiStripProps {
  winnerFirma: DosyaDetayV2Firma | null;
  alimBedeli: number;
  kdvDahilTutar: number;
  yaklasikMaliyet?: number;
  onOpenFirmaDetay?: () => void;
  onStartPiyasaArastirmasi?: () => void;
}

/**
 * Alım bedeli belirlendiğinde özet KPI kartlarını gösterir.
 * Yaklaşık maliyet henüz belirlenmemişse kullanıcıyı Piyasa Fiyat Araştırmasına yönlendiren CTA bandı sunar.
 * Dosya No ve Açılış Tarihi zaten V2Header içinde yer aldığından tekrar edilmez.
 */
export function V2KpiStrip({
  winnerFirma,
  alimBedeli,
  kdvDahilTutar,
  yaklasikMaliyet = 0,
  onOpenFirmaDetay,
  onStartPiyasaArastirmasi,
}: V2KpiStripProps): React.JSX.Element | null {
  if (alimBedeli <= 0) {
    if (yaklasikMaliyet <= 0 && onStartPiyasaArastirmasi) {
      return (
        <section className="flex flex-col gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/75 px-4 py-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="flex items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Yaklaşık maliyet henüz belirlenmedi
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Maliyet hesabı yapmak ve istekli firmalardan teklif toplamak için piyasa fiyat araştırmasını başlatın.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartPiyasaArastirmasi}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
          >
            <span>Piyasa Araştırmasına Git</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      );
    }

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
