import React from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Hammer,
  Mail,
  MapPin,
  Phone,
  Printer,
  User,
} from "lucide-react";
import { cn } from "../../../../../../utils/cn";
import { fmt } from "../../../merkez/types";
import type { DosyaDetayV2Firma } from "../../index.types";
import { getInitials } from "../../index.utils";

export interface WinnerFirmaSelectedContentProps {
  winnerFirma: DosyaDetayV2Firma;
  alimBedeli: number;
  tasarruf: number;
  tasarrufOrani: number | null;
  copiedField: string | null;
  onCopy: (field: string, value?: string | null) => void;
  onOpenHakedis: () => void;
  onOpenFirmaDetay: () => void;
}

export function WinnerFirmaSelectedContent({
  winnerFirma,
  alimBedeli,
  tasarruf,
  tasarrufOrani,
  copiedField,
  onCopy,
  onOpenHakedis,
  onOpenFirmaDetay,
}: WinnerFirmaSelectedContentProps): React.JSX.Element {
  return (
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
  );
}
