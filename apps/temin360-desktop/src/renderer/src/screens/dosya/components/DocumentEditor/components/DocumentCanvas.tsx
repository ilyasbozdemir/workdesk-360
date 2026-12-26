import React from 'react'
import { FileText, Maximize2 } from 'lucide-react'

import { DocumentPage } from './DocumentPage'
import type { DocumentEditorState } from '../types/editor.types'
import { formatMarginsBadge } from '../utils/pageMargins'

interface DocumentCanvasProps {
  editor: DocumentEditorState
  previewHtml?: string | null
  unsupportedTemplateId?: string | null
  orientation?: 'portrait' | 'landscape'
}

export function DocumentCanvas({
  editor,
  previewHtml = null,
  unsupportedTemplateId = null,
  orientation = 'portrait'
}: DocumentCanvasProps): React.JSX.Element {
  const { page } = editor

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
      {/* Çalışma alanı bilgi çubuğu */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-3 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <FileText className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <span>Belge çalışma alanı</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            A4
          </span>
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {orientation === 'landscape' ? 'Yatay' : 'Dikey'}
          </span>
          <span
            className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            title="Sayfa kenar boşlukları (Üst/Sağ/Alt/Sol)"
          >
            Kenar: {formatMarginsBadge(page.margins)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
            <Maximize2 className="h-3 w-3" />
            {page.zoom}%
          </span>
        </div>
      </div>

      {/* Sayfa görüntüleme alanı */}
      <div className="custom-scrollbar min-h-0 flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
        <div
          className="mx-auto flex w-full justify-center"
          style={{
            minWidth: 'min-content'
          }}
        >
          <div
            className="origin-top overflow-hidden rounded-sm shadow-xl ring-1 ring-slate-200/80 transition-transform duration-150 dark:ring-slate-800"
            style={{
              width: '794px',
              minHeight: '1123px',
              transform: `scale(${page.zoom / 100})`,
              transformOrigin: 'top center',
              marginBottom: `${(page.zoom / 100 - 1) * 1123}px`
            }}
          >
            <DocumentPage
              editor={editor}
              previewHtml={previewHtml}
              unsupportedTemplateId={unsupportedTemplateId}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default DocumentCanvas
