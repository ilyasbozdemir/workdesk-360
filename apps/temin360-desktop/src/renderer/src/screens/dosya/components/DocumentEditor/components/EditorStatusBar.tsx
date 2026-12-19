import React from "react";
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

    return (
        <footer className="flex min-h-8 shrink-0 items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-1.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <div className="flex min-w-0 items-center gap-3">
                <span
                    className={[
                        "h-2 w-2 shrink-0 rounded-full",
                        saveActions.saveStatus === "error"
                            ? "bg-red-500"
                            : saveActions.saveStatus === "dirty"
                            ? "bg-amber-500"
                            : saveActions.saveStatus === "saving"
                            ? "bg-blue-500"
                            : "bg-green-500",
                    ].join(" ")}
                />

                <span className="truncate">{getSaveStatusText()}</span>

                {saveActions.lastSavedAt && (
                    <span className="hidden sm:inline">
                        Son kayıt: {formatSavedAt()}
                    </span>
                )}
            </div>

            <div className="flex shrink-0 items-center gap-3">
                <span>
                    Sayfa {page.currentPage} / {page.totalPages}
                </span>

                <span className="border-l border-slate-200 pl-3 dark:border-slate-700">
                    {page.zoom}%
                </span>
            </div>
        </footer>
    );
}

export default EditorStatusBar;
