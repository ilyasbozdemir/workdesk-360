import React, { useEffect } from "react";
import { Loader2, ShieldCheck, X } from "lucide-react";
import type { DossierClosingItem } from "../index.utils";

interface EkapEditorModalProps {
  item: DossierClosingItem | null;
  ekapNoInput: string;
  setEkapNoInput: (val: string) => void;
  ekapSentInput: boolean;
  setEkapSentInput: (val: boolean) => void;
  isSaving: boolean;
  onClose: () => void;
  onSave: () => void;
}

export function EkapEditorModal({
  item,
  ekapNoInput,
  setEkapNoInput,
  ekapSentInput,
  setEkapSentInput,
  isSaving,
  onClose,
  onSave,
}: EkapEditorModalProps): React.JSX.Element | null {
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ekap-modal-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="ekap-modal-title"
                className="text-sm font-black text-slate-900 dark:text-white"
              >
                EKAP Bilgisi — {item.teminNo}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {item.subject}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Modalı kapat"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 dark:hover:text-slate-200 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              EKAP Doğrudan Temin Numarası (DTN)
            </label>
            <input
              type="text"
              autoFocus
              value={ekapNoInput}
              onChange={(e) => setEkapNoInput(e.target.value)}
              placeholder="Örn: 2026/123456"
              className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-colors"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 cursor-pointer hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors">
            <input
              type="checkbox"
              checked={ekapSentInput}
              onChange={(e) => setEkapSentInput(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
            />
            <div className="space-y-0.5">
              <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                EKAP sonuç / kayıt bildirimi tamamlandı
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                İşaretlendiğinde dosya EKAP bekleyenler listesinden düşer.
              </span>
            </div>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Kaydet</span>
          </button>
        </div>
      </div>
    </div>
  );
}
