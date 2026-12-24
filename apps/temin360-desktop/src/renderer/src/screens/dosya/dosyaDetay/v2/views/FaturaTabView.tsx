import React from "react";
import { Coins, CreditCard } from "lucide-react";
import { DosyaDetayV2FormPanel } from "../../components";
import { fmt } from "../../merkez/types";

export interface FaturaTabViewProps {
  dosyaId?: number | null;
  yaklasikMaliyet: number;
  alimBedeli: number;
  tasarruf: number;
  tasarrufOrani: number | null;
  onOpenMaliIslemler: () => void;
  onOpenFatura: () => void;
}

export function FaturaTabView({
  dosyaId,
  yaklasikMaliyet,
  alimBedeli,
  tasarruf,
  tasarrufOrani,
  onOpenMaliIslemler,
  onOpenFatura,
}: FaturaTabViewProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-bold text-slate-500">
            Yaklaşık Maliyet
          </span>
          <p className="mt-1 text-xl font-black text-slate-900 dark:text-white">
            {yaklasikMaliyet > 0 ? fmt(yaklasikMaliyet) : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-bold text-slate-500">
            Kazanan Teklif (KDV Hariç)
          </span>
          <p className="mt-1 text-xl font-black text-emerald-700 dark:text-emerald-300">
            {alimBedeli > 0 ? fmt(alimBedeli) : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs font-bold text-slate-500">Tasarruf</span>
          <p className="mt-1 text-xl font-black text-blue-700 dark:text-blue-300">
            {tasarrufOrani !== null
              ? `${fmt(tasarruf)} (%${tasarrufOrani.toFixed(1)})`
              : "—"}
          </p>
        </div>
        <div className="md:col-span-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenMaliIslemler}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
          >
            <Coins className="h-4 w-4" />
            Mali İşlemler &amp; Ödeme
          </button>
          <button
            type="button"
            onClick={onOpenFatura}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <CreditCard className="h-4 w-4" />
            Fatura &amp; İrsaliye
          </button>
        </div>
      </div>
      {dosyaId && <DosyaDetayV2FormPanel dosyaId={dosyaId} mode="finans" />}
    </div>
  );
}
