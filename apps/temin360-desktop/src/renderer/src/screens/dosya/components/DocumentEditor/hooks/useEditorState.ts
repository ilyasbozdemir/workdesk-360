import { useCallback, useEffect, useMemo, useState } from "react";
import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";

import type {
    DocumentEditorState,
    EditorSaveStatus,
    EditorTextAlignment,
    UseEditorStateOptions,
} from "../types/editor.types";

export function useEditorState({
    documentId,
    dosyaId,
    readOnly = false,
    onSave,
}: UseEditorStateOptions): DocumentEditorState {
    const [saveStatus, setSaveStatus] = useState<EditorSaveStatus>("idle");
    const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isDirty, setIsDirty] = useState(false);
    const [zoom, setZoom] = useState(100);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    const editor = useEditor({
        extensions: [
            StarterKit,
            TextAlign.configure({
                types: ["heading", "paragraph"],
            }),
        ],
        content: "<p></p>",
        editable: !readOnly,
        onUpdate: () => {
            setIsDirty(true);
            setSaveStatus("dirty");
            setError(null);
        },
    });

    useEffect(() => {
        editor?.setEditable(!readOnly);
    }, [editor, readOnly]);

    useEffect(() => {
        if (!editor) return;

        setIsDirty(false);
        setSaveStatus("idle");
        setError(null);
    }, [documentId, dosyaId, editor]);

    const toggleBold = useCallback((): void => {
        editor?.chain().focus().toggleBold().run();
    }, [editor]);

    const toggleItalic = useCallback((): void => {
        editor?.chain().focus().toggleItalic().run();
    }, [editor]);

    const toggleUnderline = useCallback((): void => {
        editor?.chain().focus().toggleUnderline().run();
    }, [editor]);

    const setTextAlign = useCallback(
        (alignment: EditorTextAlignment): void => {
            editor?.chain().focus().setTextAlign(alignment).run();
        },
        [editor],
    );

    const undo = useCallback((): void => {
        editor?.chain().focus().undo().run();
    }, [editor]);

    const redo = useCallback((): void => {
        editor?.chain().focus().redo().run();
    }, [editor]);

    const save = useCallback(async (): Promise<void> => {
        if (!onSave || !isDirty || readOnly) return;

        try {
            setSaveStatus("saving");
            setError(null);

            await onSave();

            setIsDirty(false);
            setSaveStatus("saved");
            setLastSavedAt(new Date());
        } catch (saveError) {
            const message = saveError instanceof Error
                ? saveError.message
                : "Belge kaydedilirken bir hata oluştu.";

            setError(message);
            setSaveStatus("error");
            throw saveError;
        }
    }, [onSave, isDirty, readOnly]);

    const goToPage = useCallback(
        (page: number): void => {
            setCurrentPage(Math.max(1, Math.min(page, totalPages)));
        },
        [totalPages],
    );

    const updateZoom = useCallback((value: number): void => {
        setZoom(Math.max(50, Math.min(value, 200)));
    }, []);

    const documentState = useMemo<DocumentEditorState>(
        () => ({
            editor,
            document: {
                documentId,
                dosyaId,
                readOnly,
            },
            page: {
                currentPage,
                totalPages,
                zoom,
            },
            formatting: {
                toggleBold,
                toggleItalic,
                toggleUnderline,
                setTextAlign,
                undo,
                redo,
            },
            pageActions: {
                setZoom: updateZoom,
                goToPage,
            },
            saveActions: {
                save,
                isDirty,
                saveStatus,
                lastSavedAt,
                error,
            },
            isReady: Boolean(editor),
        }),
        [
            editor,
            documentId,
            dosyaId,
            readOnly,
            currentPage,
            totalPages,
            zoom,
            toggleBold,
            toggleItalic,
            toggleUnderline,
            setTextAlign,
            undo,
            redo,
            updateZoom,
            goToPage,
            save,
            isDirty,
            saveStatus,
            lastSavedAt,
            error,
        ],
    );

    return documentState;
}
