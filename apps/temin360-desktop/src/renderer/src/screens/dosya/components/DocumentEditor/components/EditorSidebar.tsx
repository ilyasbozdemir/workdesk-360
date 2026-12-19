import React from "react";
import type { DocumentEditorState } from "../types/editor.types";

interface EditorSidebarProps {
    editor: DocumentEditorState;
}

export function EditorSidebar({
    editor,
}: EditorSidebarProps): React.JSX.Element {
    const { page, pageActions, document } = editor;

    const handleZoomChange = (
        event: React.ChangeEvent<HTMLInputElement>,
    ): void => {
        pageActions.setZoom(Number(event.target.value));
    };

    return (
        <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                    Belge araçları
                </h2>
                <p className="mt-1 truncate text-xs text-slate-500">
                    {document.title || "Yeni belge"}
                </p>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-4">
                <section>
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Sayfa bilgisi
                    </h3>

                    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600 dark:text-slate-300">
                                Toplam sayfa
                            </span>
                            <span className="font-medium text-slate-800 dark:text-slate-100">
                                {page.totalPages}
                            </span>
                        </div>

                        <div className="mt-2 flex items-center justify-between text-sm">
                            <span className="text-slate-600 dark:text-slate-300">
                                Geçerli sayfa
                            </span>
                            <span className="font-medium text-slate-800 dark:text-slate-100">
                                {page.currentPage}
                            </span>
                        </div>
                    </div>
                </section>

                <section>
                    <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Yakınlaştırma
                        </h3>
                        <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                            {page.zoom}%
                        </span>
                    </div>

                    <input
                        type="range"
                        min={50}
                        max={200}
                        step={10}
                        value={page.zoom}
                        onChange={handleZoomChange}
                        className="w-full cursor-pointer accent-blue-600"
                        aria-label="Belge yakınlaştırma"
                    />

                    <div className="mt-2 flex justify-between text-xs text-slate-400">
                        <span>50%</span>
                        <button
                            type="button"
                            onClick={() => pageActions.setZoom(100)}
                            className="text-blue-600 hover:underline"
                        >
                            Varsayılan
                        </button>
                        <span>200%</span>
                    </div>
                </section>

                <section>
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Belge durumu
                    </h3>

                    <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {document.readOnly
                            ? "Bu belge salt okunur modda açık."
                            : "Belge düzenlemeye açık."}
                    </div>
                </section>
            </div>
        </aside>
    );
}

export default EditorSidebar;
