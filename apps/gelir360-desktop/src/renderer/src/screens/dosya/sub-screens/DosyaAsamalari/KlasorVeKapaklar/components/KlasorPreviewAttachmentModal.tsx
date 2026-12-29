import React from 'react'
import { AlertCircle, ExternalLink, FileText, Loader2, X } from 'lucide-react'

export interface KlasorPreviewAttachmentState {
  isOpen: boolean
  title: string
  filePath: string
  loading: boolean
  dataUrl?: string
  error?: string
}

interface KlasorPreviewAttachmentModalProps {
  previewAttachment: KlasorPreviewAttachmentState
  onClose: () => void
  onOpenExternal: (filePath: string) => void
}

export function KlasorPreviewAttachmentModal({
  previewAttachment,
  onClose,
  onOpenExternal
}: KlasorPreviewAttachmentModalProps): React.JSX.Element | null {
  if (!previewAttachment.isOpen) return null

  const lowerTitle = previewAttachment.title.toLowerCase()
  const isImage =
    lowerTitle.endsWith('.png') || lowerTitle.endsWith('.jpg') || lowerTitle.endsWith('.jpeg')

  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-xl">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">
                {previewAttachment.title}
              </h3>
              <p className="text-[11px] text-slate-400">
                Fiziksel Dosya Eki • .temin ZIP Arşivinden Çözüldü
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onOpenExternal(previewAttachment.filePath)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Harici Uygulamada Aç
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-100/50 dark:bg-slate-950/50 min-h-[450px]">
          {previewAttachment.loading ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Belge .temin ZIP arşivinden okunuyor...
              </span>
            </div>
          ) : previewAttachment.error ? (
            <div className="flex flex-col items-center gap-2 text-center p-6 bg-red-50 dark:bg-red-950/20 rounded-xl border border-red-200 dark:border-red-900/30">
              <AlertCircle className="w-8 h-8 text-red-500" />
              <p className="text-xs font-bold text-red-600 dark:text-red-400">
                {previewAttachment.error}
              </p>
              <button
                onClick={() => onOpenExternal(previewAttachment.filePath)}
                className="mt-2 text-xs font-bold text-blue-600 underline cursor-pointer"
              >
                Harici görüntüleyici ile açmayı dene
              </button>
            </div>
          ) : previewAttachment.dataUrl ? (
            isImage ? (
              <img
                src={previewAttachment.dataUrl}
                alt={previewAttachment.title}
                className="max-w-full max-h-[70vh] object-contain rounded-xl shadow-md border border-slate-200 dark:border-slate-800"
              />
            ) : (
              <iframe
                src={previewAttachment.dataUrl}
                title={previewAttachment.title}
                className="w-full h-[70vh] rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm bg-white"
              />
            )
          ) : null}
        </div>
      </div>
    </div>
  )
}
