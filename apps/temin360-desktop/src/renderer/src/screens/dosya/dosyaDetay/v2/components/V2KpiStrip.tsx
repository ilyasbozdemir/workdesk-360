import React from "react";
import { Calculator, Calendar, Coins, Trophy } from "lucide-react";
import { fmt } from "../../merkez/types";
import type { DosyaDetayV2Firma } from "../index.types";
import { formatDateTR, formatDosyaNoWithYear } from "../index.utils";

export interface V2KpiStripProps {
  winnerFirma: DosyaDetayV2Firma | null;
  alimBedeli: number;
  kdvDahilTutar: number;
  acilisTarihi?: string | null;
  dosyaNo: string;
}

export function V2KpiStrip({
  winnerFirma,
  alimBedeli,
  kdvDahilTutar,
  acilisTarihi,
  dosyaNo,
}: V2KpiStripProps): React.JSX.Element {
  const formattedDosyaNo = formatDosyaNoWithYear(dosyaNo, acilisTarihi);
  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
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
              <span className="block text-[10px] font-mono text-slate-400">
                {winnerFirma?.vergiNo
                  ? `Vergi No: ${winnerFirma.vergiNo}`
                  : "Teklif bekleniyor"}
              </span>
            </div>
          </div>
          {winnerFirma && (
            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60">
              ✓ Seçildi
            </span>
          )}
        </div>
      </div>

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
              {alimBedeli > 0 ? fmt(alimBedeli) : "—"}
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
              {kdvDahilTutar > 0 ? fmt(kdvDahilTutar) : "—"}
            </span>
            <span className="block text-[10px] text-slate-400">
              Tahmini (%20 KDV bazlı)
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Dosya Açılış Tarihi
            </span>
            <span className="block text-base font-black text-slate-900 dark:text-white">
              {formatDateTR(acilisTarihi)}
            </span>
            <span className="block text-[10px] text-slate-400">
              Dosya No: {formattedDosyaNo}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
