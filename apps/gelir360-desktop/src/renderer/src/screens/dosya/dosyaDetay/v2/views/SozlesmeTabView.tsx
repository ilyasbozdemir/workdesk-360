import React from "react";
import { ArrowUpRight, Eye, FileSignature, FileText } from "lucide-react";
import type { Doc } from "../../merkez/types";
import type { DosyaDetayV2Firma } from "../index.types";
import { fmt } from "../../merkez/types";

export interface SozlesmeTabViewProps {
  winnerFirma: DosyaDetayV2Firma | null;
  sozlesmeDocs: Doc[];
  onOpenDoc: (doc: Doc) => void;
  onOpenStage: (stageNo: number) => void;
}

export function SozlesmeTabView({
  winnerFirma,
  sozlesmeDocs,
  onOpenDoc,
  onOpenStage,
}: SozlesmeTabViewProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 ring-1 ring-violet-200/70 dark:bg-violet-950/50 dark:text-violet-400 dark:ring-violet-800/60">
            <FileSignature className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Sözleşme ve Sipariş Belgeleri
            </h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {winnerFirma
                ? `${winnerFirma.unvan}${winnerFirma.teklifToplami > 0 ? ` · ${fmt(winnerFirma.teklifToplami)}` : ""}`
                : "Henüz kazanan yüklenici seçilmedi. Sözleşme öncesi yükleniciyi belirleyin."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenStage(3)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-violet-700 cursor-pointer"
        >
          <span>Sözleşme &amp; Sipariş İşlemleri</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {sozlesmeDocs.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sozlesmeDocs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => onOpenDoc(doc)}
              className="group flex items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition-all hover:border-violet-400 hover:bg-violet-50/30 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-violet-700 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-400">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <span className="block truncate text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    {doc.n}
                  </span>
                  <span className="block text-[10.5px] text-slate-400">
                    {doc.st === 3 ? "İmzalı" : doc.st >= 1 ? "Taslak" : "Hazır"}
                  </span>
                </div>
              </div>
              <Eye className="h-4 w-4 shrink-0 text-violet-600 dark:text-violet-400" />
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Bu dosya için henüz sözleşme veya sipariş belgesi bulunmuyor.
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Yukarıdaki butonla sözleşme ve sipariş belgelerini oluşturabilirsiniz.
          </p>
        </div>
      )}
    </div>
  );
}
