import React from "react";
import {
  ChevronDown,
  Edit,
  Eye,
  FileText,
  Gavel,
  TrendingUp,
  X,
} from "lucide-react";
import { cn } from "../../../../utils/cn";
import { formatDosyaNo } from "../../../../utils/formatDosyaNo";
import { DosyaListItem } from "../teminSelector.types";
import { TUR_COLOR, TUR_LABEL } from "../teminSelector.constants";
import { getMevzuatBadgeInfo } from "../teminSelector.utils";
import { formatMoney } from "@renderer/utils/formatters";
import { APP_ROUTES } from "../../../../constants/routeConstants";
import { useWorkspaceStore } from "../../../../store/workspaceStore";

interface TeminSelectorActive4734Props {
  selectedDosya: DosyaListItem;
  selectedIsIhale: boolean;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  navigate: (opts: { to: string }) => void;
  addTab: (path: string) => void;
  setShowInspector: (show: boolean) => void;
  handleCloseDosya: () => void;
}

export const TeminSelectorActive4734: React.FC<TeminSelectorActive4734Props> = (
  {
    selectedDosya,
    selectedIsIhale,
    isOpen,
    setIsOpen,
    navigate,
    addTab,
    setShowInspector,
    handleCloseDosya,
  },
) => {
  const mevzuat = getMevzuatBadgeInfo(selectedDosya);

  return (
    <div
      onClick={(): void => setIsOpen(!isOpen)}
      className={`group h-7 flex items-center gap-1.5 px-2 rounded-lg bg-white/95 dark:bg-slate-900/95 border transition-all duration-150 shadow-2xs hover:shadow-xs max-w-full w-auto min-w-0 cursor-pointer select-none mx-auto ${
        selectedIsIhale
          ? "border-indigo-200/90 dark:border-indigo-800/80 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20"
          : "border-blue-200/90 dark:border-blue-800/80 hover:border-blue-400 dark:hover:border-blue-600 hover:bg-blue-50/40 dark:hover:bg-blue-950/20"
      }`}
      title={`${formatDosyaNo(selectedDosya)} • ${selectedDosya.konu} (${mevzuat.label}) — Dosya Değiştir`}
    >
      <span
        className={`shrink-0 flex items-center justify-center ${
          selectedIsIhale
            ? "text-indigo-600 dark:text-indigo-400"
            : "text-blue-600 dark:text-blue-400"
        }`}
      >
        {selectedIsIhale
          ? <Gavel className="w-3.5 h-3.5" />
          : <FileText className="w-3.5 h-3.5" />}
      </span>

      <span
        className={`shrink-0 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border leading-none ${
          selectedIsIhale
            ? "bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-800/40"
            : "bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200/60 dark:border-blue-800/40"
        }`}
      >
        {formatDosyaNo(selectedDosya)}
      </span>

      {selectedDosya.tur && (
        <span
          className={`hidden xl:inline-block shrink-0 text-[9px] px-1 py-0.5 rounded font-bold uppercase tracking-wide border leading-none ${
            TUR_COLOR[selectedDosya.tur] ??
              "bg-slate-100 text-slate-600 border-slate-200"
          }`}
        >
          {TUR_LABEL[selectedDosya.tur] ?? selectedDosya.tur}
        </span>
      )}

      <span
        className={`hidden 2xl:inline-block shrink-0 text-[9px] px-1 py-0.5 rounded font-semibold border truncate max-w-28 leading-none ${mevzuat.className}`}
      >
        {mevzuat.label}
      </span>

      <span
        className={`text-[11px] font-semibold truncate max-w-[120px] sm:max-w-[160px] lg:max-w-[200px] xl:max-w-[240px] leading-none transition-colors ${
          selectedIsIhale
            ? "text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-300"
            : "text-slate-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-300"
        }`}
      >
        {selectedDosya.konu}
      </span>

      {selectedDosya.yaklasik_maliyet
        ? (
          <div className="hidden lg:flex items-center gap-1 shrink-0 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40">
            <TrendingUp className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 font-mono whitespace-nowrap leading-none">
              ₺{formatMoney(selectedDosya.yaklasik_maliyet)}
            </span>
          </div>
        )
        : null}

      <div className="flex items-center gap-0.5 shrink-0 ml-0.5">
        <button
          type="button"
          onClick={(e): void => {
            e.stopPropagation();
            try {
              useWorkspaceStore.getState().setActiveDosyaId(selectedDosya.id);
              localStorage.setItem("temin_takip_view_mode", "detay");
              window.dispatchEvent(
                new CustomEvent("takip:view-mode-changed", {
                  detail: {
                    mode: "detay",
                    dosyaId: selectedDosya.id,
                    tab: "kunye",
                  },
                }),
              );
            } catch {
              // ignore
            }
            addTab(APP_ROUTES.DOSYA_DETAY);
            navigate({ to: APP_ROUTES.DOSYA_DETAY });
          }}
          aria-label="Dosya Detayına Git"
          className="p-1 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-500/10 rounded transition-all shrink-0 active:scale-90 cursor-pointer"
          title="Dosya Detayına Git"
        >
          <Eye className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={(e): void => {
            e.stopPropagation();
            addTab(`/dosyalar/yeni?id=${selectedDosya.id}`);
            navigate({ to: `${APP_ROUTES.YENI_DOSYA}?id=${selectedDosya.id}` });
          }}
          aria-label="Dosya Formunu Düzenle"
          className="p-1 text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-500/10 rounded transition-all shrink-0 active:scale-90 cursor-pointer"
          title="Dosya Formunu Düzenle"
        >
          <Edit className="w-3 h-3" />
        </button>

        <button
          type="button"
          onClick={(e): void => {
            e.stopPropagation();
            handleCloseDosya();
          }}
          aria-label="Dosyayı Kapat"
          className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-500/10 rounded transition-all shrink-0 active:scale-90 cursor-pointer"
          title="Dosyayı Kapat"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      <span className="w-px h-3 bg-slate-200 dark:bg-slate-700 shrink-0" />
      <ChevronDown
        className={cn(
          "w-3 h-3 text-slate-400 transition-transform duration-200 shrink-0",
          isOpen && "rotate-180",
        )}
      />
    </div>
  );
};
