import React from "react";
import {
    AlignCenter,
    AlignJustify,
    AlignLeft,
    AlignRight,
    Bold,
    Italic,
    Redo2,
    Save,
    Underline,
    Undo2,
} from "lucide-react";
import type {
    DocumentEditorState,
    EditorTextAlignment,
} from "../types/editor.types";

interface EditorToolbarProps {
    editor: DocumentEditorState;
    readOnly?: boolean;
}

const buttonClass =
    "inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-600 transition-all hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100";

const dividerClass = "mx-1 h-4 w-px bg-slate-200 dark:bg-slate-700";

export function EditorToolbar({
    editor,
    readOnly = false,
}: EditorToolbarProps): React.JSX.Element {
    const { formatting, saveActions, editor: tiptapEditor } = editor;

    const alignments: {
        value: EditorTextAlignment;
        label: string;
        icon: React.JSX.Element;
    }[] = [
        { value: "left", label: "Sol", icon: <AlignLeft className="h-3.5 w-3.5" /> },
        { value: "center", label: "Orta", icon: <AlignCenter className="h-3.5 w-3.5" /> },
        { value: "right", label: "Sağ", icon: <AlignRight className="h-3.5 w-3.5" /> },
        { value: "justify", label: "İki yana", icon: <AlignJustify className="h-3.5 w-3.5" /> },
    ];

    const statusLabel =
        saveActions.saveStatus === "saving"
            ? "Kaydediliyor..."
            : saveActions.saveStatus === "saved"
              ? "Kaydedildi"
              : saveActions.saveStatus === "dirty"
                ? "Kaydedilmemiş değişiklikler"
                : saveActions.saveStatus === "error"
                  ? "Kayıt hatası"
                  : "Hazır";

    const statusClasses =
        saveActions.saveStatus === "error"
            ? "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
            : saveActions.saveStatus === "dirty"
              ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
              : saveActions.saveStatus === "saving"
                ? "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300"
                : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300";

    return (
        <header className="flex min-h-12 flex-wrap items-center gap-1 px-2 py-1.5">
            <div className="flex items-center rounded-lg bg-slate-50 p-0.5 dark:bg-slate-800/60">
                <button
                    type="button"
                    className={buttonClass}
                    title="Geri al"
                    disabled={readOnly || !tiptapEditor?.can().undo()}
                    onClick={formatting.undo}
                >
                    <Undo2 className="h-3.5 w-3.5" />
                </button>

                <button
                    type="button"
                    className={buttonClass}
                    title="Yinele"
                    disabled={readOnly || !tiptapEditor?.can().redo()}
                    onClick={formatting.redo}
                >
                    <Redo2 className="h-3.5 w-3.5" />
                </button>
            </div>

            <span className={dividerClass} />

            <div className="flex items-center rounded-lg bg-slate-50 p-0.5 dark:bg-slate-800/60">
                <button
                    type="button"
                    className={buttonClass}
                    title="Kalın"
                    disabled={readOnly || !tiptapEditor}
                    onClick={formatting.toggleBold}
                >
                    <Bold className="h-3.5 w-3.5" />
                </button>

                <button
                    type="button"
                    className={buttonClass}
                    title="İtalik"
                    disabled={readOnly || !tiptapEditor}
                    onClick={formatting.toggleItalic}
                >
                    <Italic className="h-3.5 w-3.5" />
                </button>

                <button
                    type="button"
                    className={buttonClass}
                    title="Altı çizili"
                    disabled={readOnly || !tiptapEditor}
                    onClick={formatting.toggleUnderline}
                >
                    <Underline className="h-3.5 w-3.5" />
                </button>
            </div>

            <span className={dividerClass} />

            <div className="flex items-center rounded-lg bg-slate-50 p-0.5 dark:bg-slate-800/60">
                {alignments.map(({ value, label, icon }) => (
                    <button
                        key={value}
                        type="button"
                        className={buttonClass}
                        title={`${label} hizalama`}
                        disabled={readOnly || !tiptapEditor}
                        onClick={() => formatting.setTextAlign(value)}
                    >
                        {icon}
                    </button>
                ))}
            </div>

            <div className="ml-auto flex items-center gap-2">
                <span
                    className={`hidden items-center gap-1.5 rounded-md px-2 py-1 text-[10px] font-bold sm:inline-flex ${statusClasses}`}
                >
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                    {statusLabel}
                </span>

                <button
                    type="button"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white shadow-2xs transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    disabled={
                        readOnly ||
                        !saveActions.isDirty ||
                        saveActions.saveStatus === "saving"
                    }
                    onClick={() => void saveActions.save()}
                >
                    <Save className="h-3.5 w-3.5" />
                    Kaydet
                </button>
            </div>
        </header>
    );
}

export default EditorToolbar;
