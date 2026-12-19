import React from "react";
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
        <div className="flex h-12 shrink-0 items-center justify-center gap-3 border-t border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
            <button
                type="button"
                onClick={() => pageActions.goToPage(page.currentPage - 1)}
                disabled={!canGoPrevious}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Önceki sayfa"
                title="Önceki sayfa"
            >
                ‹
            </button>

            <div className="flex items-center gap-2 text-sm">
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
                    className="h-8 w-14 rounded-md border border-slate-200 bg-white px-2 text-center text-sm text-slate-700 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    aria-label="Sayfa numarası"
                />

                <span className="text-slate-500">
                    / {page.totalPages}
                </span>
            </div>

            <button
                type="button"
                onClick={() => pageActions.goToPage(page.currentPage + 1)}
                disabled={!canGoNext}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Sonraki sayfa"
                title="Sonraki sayfa"
            >
                ›
            </button>
        </div>
    );
}

export default PageNavigator;
