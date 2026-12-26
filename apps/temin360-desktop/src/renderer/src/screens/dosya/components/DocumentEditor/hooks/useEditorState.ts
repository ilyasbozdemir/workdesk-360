import { useCallback, useEffect, useMemo, useState } from 'react'
import { useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import { Table } from '@tiptap/extension-table'
import { TableRow } from '@tiptap/extension-table-row'
import { TableHeader } from '@tiptap/extension-table-header'
import { TableCell } from '@tiptap/extension-table-cell'

import type {
  DocumentEditorState,
  EditorHeadingLevel,
  EditorMarginPresetId,
  EditorPageMargins,
  EditorSaveStatus,
  EditorTextAlignment,
  UseEditorStateOptions
} from '../types/editor.types'
import { EDITOR_MARGIN_PRESETS, OFFICIAL_PAGE_MARGINS, clampMarginMm } from '../utils/pageMargins'

export function useEditorState({
  documentId,
  dosyaId,
  readOnly = false,
  onSave
}: UseEditorStateOptions): DocumentEditorState {
  const [saveStatus, setSaveStatus] = useState<EditorSaveStatus>('idle')
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isDirty, setIsDirty] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages] = useState(1)
  const [margins, setMarginsState] = useState<EditorPageMargins>(OFFICIAL_PAGE_MARGINS)

  const editor = useEditor({
    extensions: [
      StarterKit,
      TextAlign.configure({
        types: ['heading', 'paragraph']
      }),
      Table.configure({
        resizable: true
      }),
      TableRow,
      TableHeader,
      TableCell
    ],
    content: '<p></p>',
    editable: !readOnly,
    onUpdate: () => {
      setIsDirty(true)
      setSaveStatus('dirty')
      setError(null)
    }
  })

  useEffect(() => {
    editor?.setEditable(!readOnly)
  }, [editor, readOnly])

  // Belge bağlamı değiştiğinde kayıt durumunu render sırasında sıfırla.
  // (Effect içinde senkron setState kaçınılması gereken bir desendir.)
  const [resetContext, setResetContext] = useState({
    documentId,
    dosyaId,
    editor
  })

  if (
    resetContext.documentId !== documentId ||
    resetContext.dosyaId !== dosyaId ||
    resetContext.editor !== editor
  ) {
    setResetContext({ documentId, dosyaId, editor })
    setIsDirty(false)
    setSaveStatus('idle')
    setError(null)
  }

  const toggleBold = useCallback((): void => {
    editor?.chain().focus().toggleBold().run()
  }, [editor])

  const toggleItalic = useCallback((): void => {
    editor?.chain().focus().toggleItalic().run()
  }, [editor])

  const toggleUnderline = useCallback((): void => {
    editor?.chain().focus().toggleUnderline().run()
  }, [editor])

  const setTextAlign = useCallback(
    (alignment: EditorTextAlignment): void => {
      editor?.chain().focus().setTextAlign(alignment).run()
    },
    [editor]
  )

  const undo = useCallback((): void => {
    editor?.chain().focus().undo().run()
  }, [editor])

  const redo = useCallback((): void => {
    editor?.chain().focus().redo().run()
  }, [editor])

  const save = useCallback(async (): Promise<void> => {
    if (!onSave || !isDirty || readOnly) return

    try {
      setSaveStatus('saving')
      setError(null)

      await onSave()

      setIsDirty(false)
      setSaveStatus('saved')
      setLastSavedAt(new Date())
    } catch (saveError) {
      const message =
        saveError instanceof Error ? saveError.message : 'Belge kaydedilirken bir hata oluştu.'

      setError(message)
      setSaveStatus('error')
      throw saveError
    }
  }, [onSave, isDirty, readOnly])

  const goToPage = useCallback(
    (page: number): void => {
      setCurrentPage(Math.max(1, Math.min(page, totalPages)))
    },
    [totalPages]
  )

  const updateZoom = useCallback((value: number): void => {
    setZoom(Math.max(50, Math.min(value, 200)))
  }, [])

  const updateMargins = useCallback((next: EditorPageMargins): void => {
    setMarginsState({
      top: clampMarginMm(next.top),
      right: clampMarginMm(next.right),
      bottom: clampMarginMm(next.bottom),
      left: clampMarginMm(next.left)
    })
  }, [])

  const updateMarginSide = useCallback((side: keyof EditorPageMargins, valueMm: number): void => {
    setMarginsState((prev) => ({
      ...prev,
      [side]: clampMarginMm(valueMm)
    }))
  }, [])

  const applyMarginPreset = useCallback(
    (presetId: Exclude<EditorMarginPresetId, 'custom'>): void => {
      const preset = EDITOR_MARGIN_PRESETS.find((p) => p.id === presetId)
      if (preset) {
        setMarginsState({ ...preset.margins })
      }
    },
    []
  )

  const documentState = useMemo<DocumentEditorState>(
    () => ({
      editor,
      document: {
        documentId,
        dosyaId,
        readOnly
      },
      page: {
        currentPage,
        totalPages,
        zoom,
        margins
      },
      formatting: {
        toggleBold,
        toggleItalic,
        toggleUnderline,
        toggleStrike: (): void => {
          editor?.chain().focus().toggleStrike().run()
        },
        toggleBulletList: (): void => {
          editor?.chain().focus().toggleBulletList().run()
        },
        toggleOrderedList: (): void => {
          editor?.chain().focus().toggleOrderedList().run()
        },
        toggleBlockquote: (): void => {
          editor?.chain().focus().toggleBlockquote().run()
        },
        setParagraph: (): void => {
          editor?.chain().focus().setParagraph().run()
        },
        setHeading: (level: EditorHeadingLevel): void => {
          editor?.chain().focus().toggleHeading({ level }).run()
        },
        clearFormatting: (): void => {
          editor?.chain().focus().clearNodes().unsetAllMarks().run()
        },
        insertTable: (rows = 3, cols = 3): void => {
          editor?.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()
        },
        addTableRowAfter: (): void => {
          editor?.chain().focus().addRowAfter().run()
        },
        deleteTableRow: (): void => {
          editor?.chain().focus().deleteRow().run()
        },
        addTableColumnAfter: (): void => {
          editor?.chain().focus().addColumnAfter().run()
        },
        deleteTableColumn: (): void => {
          editor?.chain().focus().deleteColumn().run()
        },
        deleteTable: (): void => {
          editor?.chain().focus().deleteTable().run()
        },
        insertHorizontalRule: (): void => {
          editor?.chain().focus().setHorizontalRule().run()
        },
        setTextAlign,
        undo,
        redo
      },
      pageActions: {
        setZoom: updateZoom,
        goToPage,
        setMargins: updateMargins,
        setMarginSide: updateMarginSide,
        applyMarginPreset
      },
      saveActions: {
        save,
        isDirty,
        saveStatus,
        lastSavedAt,
        error
      },
      isReady: Boolean(editor)
    }),
    [
      editor,
      documentId,
      dosyaId,
      readOnly,
      currentPage,
      totalPages,
      zoom,
      margins,
      toggleBold,
      toggleItalic,
      toggleUnderline,
      setTextAlign,
      undo,
      redo,
      updateZoom,
      goToPage,
      updateMargins,
      updateMarginSide,
      applyMarginPreset,
      save,
      isDirty,
      saveStatus,
      lastSavedAt,
      error
    ]
  )

  return documentState
}
