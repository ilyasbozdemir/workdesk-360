import React from "react";
import { Clock, FileText, Layers } from "lucide-react";
import type { DocumentEditorState } from "../types/editor.types";

interface EditorStatusBarProps {
    editor: DocumentEditorState;
}

export function EditorStatusBar({
    editor,
}: EditorStatusBarProps): React.JSX.Element {
    const { page, saveActions, document } = editor;

    const getSaveStatusText = (): string => {
        switch (saveActions.saveStatus) {
            case "dirty":
                return "Kaydedilmemiş değişiklikler";
            case "saving":
                return "Kaydediliyor...";
            case "saved":
                return "Tüm değişiklikler kaydedildi";
            case "error":
                return "Kayıt sırasında hata oluştu";
            default:
                return document.readOnly ? "Salt okunur" : "Hazır";
        }
    };

    const formatSavedAt = (): string => {
        if (!saveActions.lastSavedAt) return "";

        return saveActions.lastSavedAt.toLocaleTimeString("tr-TR", {
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const statusDotClass =
        saveActions.saveStatus === "error"
            ? "bg-red-500"
            : saveActions.saveStatus === "dirty"
              ? "bg-amber-500"
              : saveActions.saveStatus === "saving"
                ? "bg-blue-500"
                : "bg-emerald-500";

    return (
        <footer className="flex min-h-8 shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-500 select-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
            <div className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-50 px-1.5 py-0.5 font-semibold text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                    <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDotClass}`}
                    />
                    <span className="truncate">{getSaveStatusText()}</span>
                </span>

                {saveActions.lastSavedAt && (
                    <span className="hidden items-center gap-1 sm:inline-flex">
                        <Clock className="h-3 w-3" />
                        Son kayıt: {formatSavedAt()}
                    </span>
                )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-1.5 py-0.5 font-semibold text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                    <FileText className="h-3 w-3" />
                    Sayfa {page.currentPage} / {page.totalPages}
                </span>

                <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                    <Layers className="h-3 w-3" />
                    {page.zoom}%
                </span>
            </div>
        </footer>
    );
}

export default EditorStatusBar;
