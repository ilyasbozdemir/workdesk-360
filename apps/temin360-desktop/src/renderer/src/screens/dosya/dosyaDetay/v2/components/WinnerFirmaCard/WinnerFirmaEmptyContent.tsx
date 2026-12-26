import React, { useState } from "react";
import {
  ArrowRight,
  Building2,
  Calculator,
  ChevronRight,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Printer,
  Table,
} from "lucide-react";
import { Modal } from "../../../../../../components/ui/Modal";
import type { Doc } from "../../../merkez/types";

export interface WinnerFirmaEmptyContentProps {
  firmalarCount?: number;
  kalemlerCount?: number;
  docs?: Doc[];
  onOpenDoc?: (doc: Doc) => void;
  onOpenPiyasaSection: (section: "firms" | "matrix") => void;
}

const ARASTIRMA_FORMLARI = [
  {
    label: "Araştırma Mektubu",
    sub: "Firmalara gönderilecek fiyat araştırma yazısı",
    docName: "Araştırma Mektubu",
    icon: FileText,
    tone: "bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400",
  },
  {
    label: "Yaklaşık Maliyet Cetveli",
    sub: "Yaklaşık maliyet hesap tablosu",
    docName: "Yaklaşık Maliyet",
    icon: Calculator,
    tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400",
  },
  {
    label: "Birim Fiyat Teklif Cetveli",
    sub: "Teklif toplama cetveli çıktısı",
    docName: "Birim Fiyat Teklif Cetveli",
    icon: FileSpreadsheet,
    tone: "bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400",
  },
  {
    label: "Piyasa Araştırma Tutanağı",
    sub: "Karşılaştırma ve karar tutanağı",
    docName: "Piyasa Fiyat Tutanağı",
    icon: FileCheck2,
    tone: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400",
  },
] as const;

export function WinnerFirmaEmptyContent({
  firmalarCount = 0,
  kalemlerCount = 0,
  docs = [],
  onOpenDoc,
  onOpenPiyasaSection,
}: WinnerFirmaEmptyContentProps): React.JSX.Element {
  const [isFormsOpen, setIsFormsOpen] = useState(false);
  const needsFirms = firmalarCount === 0;

  const handleOpenForm = (docName: string): void => {
    setIsFormsOpen(false);
    if (!onOpenDoc) return;
    const lowerTarget = docName.toLocaleLowerCase("tr-TR");
    const matched = docs.find((d) =>
      d.n.toLocaleLowerCase("tr-TR").includes(lowerTarget),
    );
    onOpenDoc(matched ?? { id: 0, n: docName, s: 2, st: 0 });
  };

  return (
    <>
      <div className="flex flex-1 flex-col justify-between gap-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 dark:border-slate-700/80 dark:bg-slate-800/20">
        <div className="flex flex-1 flex-col items-center justify-center gap-2.5 pt-2 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-2xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-slate-500 dark:ring-slate-700">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
              Kazanan yüklenici seçilmedi
            </p>
            <p className="mx-auto max-w-[270px] text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
              İşlemi tamamlamak için araştırma formlarını hazırlayın, teklifleri
              toplayıp kazanan yükleniciyi belirleyin.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onOpenPiyasaSection(needsFirms ? "firms" : "matrix")}
            className="group flex w-full items-center gap-3 rounded-xl bg-blue-600 px-3.5 py-3 text-left text-white shadow-xs transition-all hover:bg-blue-700 cursor-pointer"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white">
              {needsFirms ? (
                <Building2 className="h-4 w-4" />
              ) : (
                <Table className="h-4 w-4" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">
                  {needsFirms
                    ? "Piyasa Araştırmasını Başlat"
                    : "Teklif Girişine Geç"}
                </span>
                <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {needsFirms
                    ? `${firmalarCount} firma`
                    : `${kalemlerCount} kalem`}
                </span>
              </div>
              <p className="truncate text-[10.5px] text-blue-100">
                {needsFirms
                  ? "İstekli firmaları ekleyip teklif toplayın"
                  : "Teklifleri girip kazanan firmayı seçin"}
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-white/80 transition-transform group-hover:translate-x-0.5" />
          </button>

          <button
            type="button"
            onClick={() => setIsFormsOpen(true)}
            className="group flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition-all hover:border-purple-300 hover:bg-purple-50/40 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-purple-700/70 dark:hover:bg-purple-950/30 cursor-pointer"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400">
              <Printer className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                Araştırma Formları
              </span>
              <span className="block truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                Araştırma Mektubu, Birim Fiyat Cetveli...
              </span>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-purple-600" />
          </button>
        </div>
      </div>

      <Modal
        isOpen={isFormsOpen}
        onClose={() => setIsFormsOpen(false)}
        className="max-w-xl w-full"
        title="Piyasa Araştırma Formları"
        description="Teklif toplamak ve piyasa araştırmasını tamamlamak için ilgili formu açıp yazdırın."
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ARASTIRMA_FORMLARI.map((form) => {
              const FormIcon = form.icon;
              return (
                <button
                  key={form.label}
                  type="button"
                  onClick={() => handleOpenForm(form.docName)}
                  className="group flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left transition-all hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:bg-slate-850/60 dark:hover:border-blue-700 cursor-pointer"
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${form.tone}`}
                  >
                    <FormIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-slate-900 dark:text-white">
                      {form.label}
                    </span>
                    <span className="block text-[10.5px] leading-snug text-slate-500 dark:text-slate-400">
                      {form.sub}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setIsFormsOpen(false)}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={() => {
                setIsFormsOpen(false);
                onOpenPiyasaSection(needsFirms ? "firms" : "matrix");
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
            >
              <span>Teklifler Sekmesine Git</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
