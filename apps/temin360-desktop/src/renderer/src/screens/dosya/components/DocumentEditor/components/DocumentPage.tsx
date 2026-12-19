import React from "react";
import { EditorContent } from "@tiptap/react";

import type { DocumentEditorState } from "../types/editor.types";

interface DocumentPageProps {
    editor: DocumentEditorState;
}

export function DocumentPage({
    editor,
}: DocumentPageProps): React.JSX.Element {
    const { editor: tiptapEditor, document } = editor;

    return (
        <article
            className="relative min-h-[1123px] w-[794px] bg-white text-slate-900 shadow-sm"
            aria-label="Belge sayfası"
        >
            <div className="min-h-[1123px] px-[76px] py-[72px]">
                {tiptapEditor
                    ? (
                        <EditorContent
                            editor={tiptapEditor}
                            className={[
                                "document-editor-content",
                                "min-h-[979px]",
                                "outline-none",
                                document.readOnly
                                    ? "cursor-default"
                                    : "cursor-text",
                            ].join(" ")}
                        />
                    )
                    : (
                        <div className="flex min-h-[979px] items-center justify-center text-sm text-slate-400">
                            Belge hazırlanıyor...
                        </div>
                    )}
            </div>
        </article>
    );
}

export default DocumentPage;
