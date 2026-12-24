import React from "react";
import {
  CheckCircle2,
  ChevronRight,
  Download,
  FolderOpen,
  History,
  Pencil,
  Printer,
} from "lucide-react";
import { cn } from "../../../../../utils/cn";
import type { V2Tab } from "../index.types";
import { formatDateTR, formatDosyaNoWithYear } from "../index.utils";

export interface V2HeaderProps {
  dosyaId?: number | null;
  baslik: string;
  dosyaNo: string;
  ihaleUsulu: string;
  idareAdi: string;
  birimAdi: string;
  acilisTarihi?: string | null;
  isCompleted: boolean;
  activeTab: V2Tab;
  viewSwitcher?: React.ReactNode;
  onGoDosyalar: () => void;
  onSelectDetayTab: () => void;
  onEditDosya: () => void;
  onOpenCiktiMerkezi: () => void;
  onOpenEvrakAkisi: () => void;
  onOpenDenetim: () => void;
}

export function V2Header({
  dosyaId,
  baslik,
  dosyaNo,
  ihaleUsulu,
  idareAdi,
  birimAdi,
  acilisTarihi,
  isCompleted,
  activeTab,
  viewSwitcher,
  onGoDosyalar,
  onSelectDetayTab,
  onEditDosya,
  onOpenCiktiMerkezi,
  onOpenEvrakAkisi,
  onOpenDenetim,
}: V2HeaderProps): React.JSX.Element {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav
          aria-label="Konum"
          className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
        >
          <button
            type="button"
            onClick={onGoDosyalar}
            className="hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
          >
            Dosyalar
          </button>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            Dosya Detayı
          </span>
        </nav>

        {viewSwitcher}
      </div>

      <header className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200/80 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-800/60">
              <FolderOpen className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-0.5">
                <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60">
                  {ihaleUsulu}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border",
                    isCompleted
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                      : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
                  )}
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {isCompleted ? "Alım Tamamlandı" : "Devam Ediyor"}
                </span>
              </div>
              <h1 className="truncate text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                {baslik}
              </h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                  {formatDosyaNoWithYear(dosyaNo, acilisTarihi)}
                </span>
                <span>•</span>
                <span>{idareAdi || birimAdi}</span>
                <span>•</span>
                <span>{formatDateTR(acilisTarihi)}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (dosyaId ? onSelectDetayTab() : onEditDosya())}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition-colors",
                activeTab === "detay"
                  ? "border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
              )}
            >
              <Pencil className="h-3.5 w-3.5" />
              Düzenle
            </button>
            <button
              type="button"
              onClick={onOpenCiktiMerkezi}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              Yazdır
            </button>
            <button
              type="button"
              onClick={onOpenEvrakAkisi}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Dışa Aktar
            </button>
            <button
              type="button"
              onClick={onOpenDenetim}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
            >
              <History className="h-3.5 w-3.5" />
              İşlem Geçmişi
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
