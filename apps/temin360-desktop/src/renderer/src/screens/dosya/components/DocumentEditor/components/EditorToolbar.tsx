import React from "react";
import type {
    DocumentEditorState,
    EditorTextAlignment,
} from "../types/editor.types";

interface EditorToolbarProps {
    editor: DocumentEditorState;
    readOnly?: boolean;
}

const buttonClass =
    "inline-flex h-8 min-w-8 items-center justify-center rounded px-2 text-sm text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800";

const dividerClass = "mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700";

export function EditorToolbar({
    editor,
    readOnly = false,
}: EditorToolbarProps): React.JSX.Element {
    const { formatting, saveActions, editor: tiptapEditor } = editor;

    const alignments: { value: EditorTextAlignment; label: string }[] = [
        { value: "left", label: "Sol" },
        { value: "center", label: "Orta" },
        { value: "right", label: "Sağ" },
        { value: "justify", label: "İki yana" },
    ];

    return (
        <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    className={buttonClass}
                    title="Geri al"
                    disabled={readOnly || !tiptapEditor?.can().undo()}
                    onClick={formatting.undo}
                >
                    ↶
                </button>

                <button
                    type="button"
                    className={buttonClass}
                    title="Yinele"
                    disabled={readOnly || !tiptapEditor?.can().redo()}
                    onClick={formatting.redo}
                >
                    ↷
                </button>
            </div>

            <span className={dividerClass} />

            <div className="flex items-center gap-1">
                <button
                    type="button"
                    className={`${buttonClass} font-bold`}
                    title="Kalın"
                    disabled={readOnly || !tiptapEditor}
                    onClick={formatting.toggleBold}
                >
                    B
                </button>

                <button
                    type="button"
                    className={`${buttonClass} italic`}
                    title="İtalik"
                    disabled={readOnly || !tiptapEditor}
                    onClick={formatting.toggleItalic}
                >
                    I
                </button>

                <button
                    type="button"
                    className={`${buttonClass} underline`}
                    title="Altı çizili"
                    disabled={readOnly || !tiptapEditor}
                    onClick={formatting.toggleUnderline}
                >
                    U
                </button>
            </div>

            <span className={dividerClass} />

            <div className="flex items-center gap-1">
                {alignments.map(({ value, label }) => (
                    <button
                        key={value}
                        type="button"
                        className={buttonClass}
                        title={`${label} hizalama`}
                        disabled={readOnly || !tiptapEditor}
                        onClick={() => formatting.setTextAlign(value)}
                    >
                        {value === "left" && "☰"}
                        {value === "center" && "☷"}
                        {value === "right" && "☰"}
                        {value === "justify" && "▤"}
                    </button>
                ))}
            </div>

            <div className="ml-auto flex items-center gap-2">
                <span className="hidden text-xs text-slate-500 sm:inline">
                    {saveActions.saveStatus === "saving" && "Kaydediliyor..."}
                    {saveActions.saveStatus === "saved" && "Kaydedildi"}
                    {saveActions.saveStatus === "dirty" &&
                        "Kaydedilmemiş değişiklikler"}
                    {saveActions.saveStatus === "error" && "Kayıt hatası"}
                    {saveActions.saveStatus === "idle" && "Hazır"}
                </span>

                <button
                    type="button"
                    className="inline-flex h-9 items-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={readOnly ||
                        !saveActions.isDirty ||
                        saveActions.saveStatus === "saving"}
                    onClick={() => void saveActions.save()}
                >
                    Kaydet
                </button>
            </div>
        </header>
    );
}

export default EditorToolbar;
