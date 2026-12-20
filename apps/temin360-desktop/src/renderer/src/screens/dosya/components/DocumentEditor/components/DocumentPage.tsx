import React, { useMemo } from 'react'
import { EditorContent } from '@tiptap/react'

import type { DocumentEditorState } from '../types/editor.types'
import { applyMarginsToPreviewHtml } from '../utils/pageMargins'

interface DocumentPageProps {
  editor: DocumentEditorState
  /** HBS şablonundan gelen A4 HTML dokümanı. */
  previewHtml?: string | null
  /** HBS dosyası bulunmayan şablon kimliği (uyarı gösterilir). */
  unsupportedTemplateId?: string | null
}

export function DocumentPage({
  editor,
  previewHtml = null,
  unsupportedTemplateId = null
}: DocumentPageProps): React.JSX.Element {
  const { editor: tiptapEditor, document, page } = editor

  const styledPreviewHtml = useMemo(
    () => (previewHtml ? applyMarginsToPreviewHtml(previewHtml, page.margins) : null),
    [previewHtml, page.margins]
  )

  return (
    <article
      className="relative min-h-[1123px] w-[794px] bg-white text-slate-900 shadow-sm"
      aria-label="Belge sayfası"
    >
      {unsupportedTemplateId ? (
        <div role="alert" className="flex min-h-[1123px] items-center justify-center p-8">
          <div className="max-w-md rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-center shadow-sm dark:border-amber-700/70 dark:bg-amber-950/40">
            <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
              Bu şablon henüz hazır değil
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
              &quot;{unsupportedTemplateId}&quot; şablonu için HBS dosyası henüz hazır değil. Şu an
              yalnızca İhtiyaç Listesi (.hbs) şablonu desteklenmektedir.
            </p>
          </div>
        </div>
      ) : styledPreviewHtml ? (
        <iframe
          title="Şablon önizlemesi"
          srcDoc={styledPreviewHtml}
          className="block h-[1123px] w-full border-0 bg-white"
        />
      ) : (
        <div
          className="min-h-[1123px]"
          style={{
            padding: `${page.margins.top}mm ${page.margins.right}mm ${page.margins.bottom}mm ${page.margins.left}mm`
          }}
        >
          {tiptapEditor ? (
            <EditorContent
              editor={tiptapEditor}
              className={[
                'document-editor-content',
                'min-h-[979px]',
                'outline-none',
                document.readOnly ? 'cursor-default' : 'cursor-text'
              ].join(' ')}
            />
          ) : (
            <div className="flex min-h-[979px] items-center justify-center text-sm text-slate-400">
              Belge hazırlanıyor...
            </div>
          )}
        </div>
      )}
    </article>
  )
}

export default DocumentPage
