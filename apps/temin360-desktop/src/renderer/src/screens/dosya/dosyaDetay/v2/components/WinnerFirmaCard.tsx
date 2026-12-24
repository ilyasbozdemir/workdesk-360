import React from "react";
import {
  ArrowRight,
  Building2,
  Check,
  Copy,
  Hammer,
  Mail,
  MapPin,
  Phone,
  Printer,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { cn } from "../../../../../utils/cn";
import { fmt } from "../../merkez/types";
import type { DosyaDetayV2Firma } from "../index.types";
import { getInitials } from "../index.utils";

export interface WinnerFirmaCardProps {
  winnerFirma: DosyaDetayV2Firma | null;
  firmalarCount: number;
  alimBedeli: number;
  tasarruf: number;
  tasarrufOrani: number | null;
  copiedField: string | null;
  onCopy: (field: string, value?: string | null) => void;
  onOpenIstekliFirmalar: () => void;
  onOpenHakedis: () => void;
  onOpenFirmaDetay: () => void;
  onOpenStage: (stageNo: number) => void;
}

export function WinnerFirmaCard({
  winnerFirma,
  firmalarCount,
  alimBedeli,
  tasarruf,
  tasarrufOrani,
  copiedField,
  onCopy,
  onOpenIstekliFirmalar,
  onOpenHakedis,
  onOpenFirmaDetay,
  onOpenStage,
}: WinnerFirmaCardProps): React.JSX.Element {
  return (
    <section className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-200/70 dark:bg-amber-950/50 dark:text-amber-400 dark:ring-amber-800/60">
            <Trophy className="h-3.5 w-3.5" />
          </span>
          Kazanan Firma
        </h2>
        <button
          type="button"
          onClick={onOpenIstekliFirmalar}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-blue-200/80 bg-blue-50/80 px-2.5 py-1 text-[11px] font-semibold text-blue-700 transition-colors hover:bg-blue-100 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/70 cursor-pointer"
        >
          <Users className="h-3 w-3" />
          <span>İstekliler{firmalarCount > 0 ? ` (${firmalarCount})` : ""}</span>
        </button>
      </div>

      {winnerFirma ? (
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-gradient-to-br from-slate-50 to-blue-50/40 p-3 dark:border-slate-800 dark:from-slate-800/60 dark:to-blue-950/20">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-black tracking-wide text-white shadow-sm shadow-blue-600/20">
              {getInitials(winnerFirma.unvan)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-extrabold leading-snug text-slate-900 dark:text-white break-words">
                {winnerFirma.unvan}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Seçili Yüklenici
                </span>
                {winnerFirma.vergiNo && (
                  <button
                    type="button"
                    onClick={() => onCopy("vkn", winnerFirma.vergiNo)}
                    title="Vergi numarasını kopyala"
                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600 transition-colors hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
                  >
                    <span>VKN: {winnerFirma.vergiNo}</span>
                    {copiedField === "vkn" ? (
                      <Check className="h-2.5 w-2.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-2.5 w-2.5 opacity-60" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          {alimBedeli > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3 py-2 dark:border-emerald-900/60 dark:bg-emerald-950/20">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700/80 dark:text-emerald-400">
                  Kazanan Teklif
                </p>
                <p className="text-sm font-black tabular-nums text-emerald-800 dark:text-emerald-200">
                  {fmt(alimBedeli)}
                </p>
              </div>
              {tasarrufOrani !== null && (
                <span
                  className={cn(
                    "rounded-lg px-2 py-1 text-[10.5px] font-bold tabular-nums",
                    tasarruf >= 0
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200"
                      : "bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-200",
                  )}
                >
                  {tasarruf >= 0
                    ? `%${tasarrufOrani.toFixed(1)} tasarruf`
                    : `%${Math.abs(tasarrufOrani).toFixed(1)} üstü`}
                </span>
              )}
            </div>
          )}

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
            {winnerFirma.yetkiliKisi && (
              <div className="flex items-center gap-2.5 px-3 py-2 text-[11.5px]">
                <User className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                  {winnerFirma.yetkiliKisi}
                </span>
              </div>
            )}
            {winnerFirma.telefon && (
              <div className="group flex items-center justify-between gap-2 px-3 py-2 text-[11.5px]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate font-mono text-[11px] font-medium text-slate-700 dark:text-slate-200">
                    {winnerFirma.telefon}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onCopy("tel", winnerFirma.telefon)}
                  title="Telefonu kopyala"
                  className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {copiedField === "tel" ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
            )}
            {winnerFirma.eposta && (
              <div className="group flex items-center justify-between gap-2 px-3 py-2 text-[11.5px]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                    {winnerFirma.eposta}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onCopy("mail", winnerFirma.eposta)}
                  title="E-postayı kopyala"
                  className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {copiedField === "mail" ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
            )}
            {winnerFirma.faks && (
              <div className="flex items-center gap-2.5 px-3 py-2 text-[11.5px]">
                <Printer className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate font-mono text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Faks: {winnerFirma.faks}
                </span>
              </div>
            )}
            {winnerFirma.adres && (
              <div className="flex items-start gap-2.5 px-3 py-2 text-[11px]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="leading-snug text-slate-600 dark:text-slate-300">
                  {winnerFirma.adres}
                </span>
              </div>
            )}
            {!winnerFirma.yetkiliKisi &&
              !winnerFirma.telefon &&
              !winnerFirma.eposta &&
              !winnerFirma.adres && (
                <div className="px-3 py-2.5 text-[11px] text-slate-400">
                  İletişim bilgisi kayıtlı değil.
                </div>
              )}
          </div>

          {winnerFirma.id && (
            <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenHakedis}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11.5px] font-bold text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70 cursor-pointer"
              >
                <Hammer className="h-3.5 w-3.5" />
                <span>Hakediş</span>
              </button>
              <button
                type="button"
                onClick={onOpenFirmaDetay}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3 py-2 text-[11.5px] font-bold text-white transition-colors hover:bg-blue-600 hover:border-blue-600 dark:border-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-blue-500 dark:hover:text-white cursor-pointer"
              >
                <span>Firma Detayı</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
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
            <button
              type="button"
              onClick={() => onOpenStage(2)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-600 dark:bg-white dark:text-slate-900 cursor-pointer"
            >
              <span>2. Aşamaya Git</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
