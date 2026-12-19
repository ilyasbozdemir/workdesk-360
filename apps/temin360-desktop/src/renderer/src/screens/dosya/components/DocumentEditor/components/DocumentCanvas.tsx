import React from "react";

import { DocumentPage } from "./DocumentPage";
import type { DocumentEditorState } from "../types/editor.types";

interface DocumentCanvasProps {
    editor: DocumentEditorState;
}

export function DocumentCanvas({
    editor,
}: DocumentCanvasProps): React.JSX.Element {
    const { page } = editor;

    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
            {/* Çalışma alanı araçları */}
            <div className="flex h-10 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs font-medium text-slate-500">
                    Belge çalışma alanı
                </span>

                <span className="text-xs text-slate-500">
                    A4 · Dikey · {page.zoom}%
                </span>
            </div>

            {/* Sayfa görüntüleme alanı */}
            <div className="min-h-0 flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
                <div
                    className="mx-auto flex w-full justify-center"
                    style={{
                        minWidth: "min-content",
                    }}
                >
                    <div
                        className="origin-top shadow-xl transition-transform duration-150"
                        style={{
                            width: "794px",
                            minHeight: "1123px",
                            transform: `scale(${page.zoom / 100})`,
                            transformOrigin: "top center",
                            marginBottom: `${(page.zoom / 100 - 1) * 1123}px`,
                        }}
                    >
                        <DocumentPage editor={editor} />
                    </div>
                </div>
            </div>
        </div>
    );
}

export default DocumentCanvas;
