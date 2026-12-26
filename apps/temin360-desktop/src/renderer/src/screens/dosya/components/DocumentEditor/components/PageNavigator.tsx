import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DocumentEditorState } from "../types/editor.types";

interface PageNavigatorProps {
    editor: DocumentEditorState;
}

export function PageNavigator({
    editor,
}: PageNavigatorProps): React.JSX.Element {
    const { page, pageActions } = editor;

    const canGoPrevious = page.currentPage > 1;
    const canGoNext = page.currentPage < page.totalPages;

    return (
        <div className="flex h-11 shrink-0 items-center justify-center gap-2 border-t border-slate-200 bg-white px-3 dark:border-slate-800 dark:bg-slate-950">
            <button
                type="button"
                onClick={() => pageActions.goToPage(page.currentPage - 1)}
                disabled={!canGoPrevious}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                aria-label="Önceki sayfa"
                title="Önceki sayfa"
            >
                <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-1.5 py-1 text-xs dark:bg-slate-900">
                <input
                    type="number"
                    min={1}
                    max={page.totalPages}
                    value={page.currentPage}
                    onChange={(event) => {
                        const value = Number(event.target.value);

                        if (Number.isInteger(value) && value >= 1) {
                            pageActions.goToPage(value);
                        }
                    }}
                    className="h-6 w-12 rounded-md border border-slate-200 bg-white px-1.5 text-center text-xs font-bold text-slate-700 outline-none transition-colors focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    aria-label="Sayfa numarası"
                />

                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    / {page.totalPages}
                </span>
            </div>

            <button
                type="button"
                onClick={() => pageActions.goToPage(page.currentPage + 1)}
                disabled={!canGoNext}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                aria-label="Sonraki sayfa"
                title="Sonraki sayfa"
            >
                <ChevronRight className="h-4 w-4" />
            </button>
        </div>
    );
}

export default PageNavigator;
