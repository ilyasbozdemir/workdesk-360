import React from "react";
import { Package, Plus } from "lucide-react";
import { fmt } from "../../merkez/types";
import type { DosyaDetayV2Kalem } from "../index.types";

export interface MalzemeListesiCardProps {
  kalemler: DosyaDetayV2Kalem[];
  kalemlerToplam: number;
  yaklasikMaliyet: number;
  onAddKalem?: () => void;
  onOpenStage: (stageNo: number) => void;
}

export function MalzemeListesiCard({
  kalemler,
  kalemlerToplam,
  yaklasikMaliyet,
  onAddKalem,
  onOpenStage,
}: MalzemeListesiCardProps): React.JSX.Element {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 flex flex-col">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Package className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          Malzeme Listesi
        </h2>
        <button
          type="button"
          onClick={() => (onAddKalem ? onAddKalem() : onOpenStage(1))}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="h-3 w-3" />
          Yeni Kalem Ekle
        </button>
      </div>

      {kalemler.length > 0 ? (
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[10.5px] font-bold text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="py-1.5 pr-2">#</th>
                <th className="py-1.5 pr-2">Malzeme / Hizmet</th>
                <th className="py-1.5 pr-2 whitespace-nowrap">Miktar</th>
                <th className="py-1.5 pr-2 text-right whitespace-nowrap">
                  Birim Fiyat
                </th>
                <th className="py-1.5 text-right whitespace-nowrap">Toplam</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {kalemler.slice(0, 6).map((k, idx) => (
                <tr key={k.id ?? idx}>
                  <td className="py-2 pr-2 text-slate-400">{idx + 1}</td>
                  <td className="py-2 pr-2 font-semibold text-slate-800 dark:text-slate-100">
                    {k.ad}
                  </td>
                  <td className="py-2 pr-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {k.miktar} {k.birim}
                  </td>
                  <td className="py-2 pr-2 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {k.birimFiyat > 0 ? fmt(k.birimFiyat) : "—"}
                  </td>
                  <td className="py-2 text-right font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    {k.toplamTutar > 0 ? fmt(k.toplamTutar) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-850/60">
                <td
                  colSpan={4}
                  className="py-2 pl-2 font-extrabold text-slate-700 dark:text-slate-200"
                >
                  Toplam Tutar ({kalemler.length} kalem)
                </td>
                <td className="py-2 pr-2 text-right font-black text-slate-900 dark:text-white whitespace-nowrap">
                  {kalemlerToplam > 0
                    ? fmt(kalemlerToplam)
                    : yaklasikMaliyet > 0
                      ? fmt(yaklasikMaliyet)
                      : "—"}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500 dark:bg-slate-850 dark:text-slate-400">
          Henüz kalem eklenmemiş. 1. adımdan ihtiyaç kalemi ekleyebilirsiniz.
        </p>
      )}
    </section>
  );
}
