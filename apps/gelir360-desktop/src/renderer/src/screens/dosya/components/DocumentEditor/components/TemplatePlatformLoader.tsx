import React, { useEffect, useRef, useState } from 'react'

import type { DocumentEditorState, EditorPageMargins } from '../types/editor.types'
import { isIhtiyacListesiHbsSupported } from '../utils/hbsTemplateSupport'

interface TemplatePlatformLoaderProps {
  editor: DocumentEditorState
  templateId: string
  data: Record<string, unknown>
  margins?: EditorPageMargins
  onLoaded?: (html: string) => void
  onError?: (error: Error) => void
}

interface RenderTemplateResponse {
  success: boolean
  html?: string
  error?: string
}

interface CompletedRequest {
  templateId: string
  data: Record<string, unknown>
  attempt: number
  error: string | null
}

export function TemplatePlatformLoader({
  editor,
  templateId,
  data,
  margins,
  onLoaded,
  onError
}: TemplatePlatformLoaderProps): React.JSX.Element | null {
  const [attempt, setAttempt] = useState(0)
  const [completedRequest, setCompletedRequest] = useState<CompletedRequest | null>(null)

  const onLoadedRef = useRef(onLoaded)
  const onErrorRef = useRef(onError)
  const marginsRef = useRef(margins)

  useEffect(() => {
    onLoadedRef.current = onLoaded
    onErrorRef.current = onError
    marginsRef.current = margins
  })

  const tiptapEditor = editor.editor
  const isSupported = isIhtiyacListesiHbsSupported(templateId)
  const canRender = Boolean(tiptapEditor && templateId && isSupported)

  const isPending =
    canRender &&
    (completedRequest === null ||
      completedRequest.templateId !== templateId ||
      completedRequest.data !== data ||
      completedRequest.attempt !== attempt)

  const error = canRender && !isPending ? (completedRequest?.error ?? null) : null

  useEffect(() => {
    if (!tiptapEditor || !templateId || !isSupported) return

    let cancelled = false

    void (async () => {
      try {
        const response = (await window.api.templatePlatform.render({
          templateId,
          data,
          margins: marginsRef.current
        })) as RenderTemplateResponse

        if (cancelled) return

        if (!response?.success || !response.html) {
          throw new Error(response?.error ?? 'Şablon oluşturulamadı.')
        }

        onLoadedRef.current?.(response.html)

        setCompletedRequest({
          templateId,
          data,
          attempt,
          error: null
        })
      } catch (err) {
        if (cancelled) return

        const message = err instanceof Error ? err.message : 'Şablon yüklenirken hata oluştu.'

        setCompletedRequest({
          templateId,
          data,
          attempt,
          error: message
        })
        onErrorRef.current?.(new Error(message))
      }
    })()

    return () => {
      cancelled = true
    }
  }, [tiptapEditor, templateId, isSupported, data, attempt])

  if (!isPending && !error) return null

  return (
    <div className="template-platform-loader pointer-events-none absolute right-4 top-4 z-40 flex flex-col items-end gap-2">
      {isPending && (
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-blue-700 shadow-lg dark:border-blue-800/60 dark:bg-slate-900 dark:text-blue-300">
          <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-blue-500/30 border-t-blue-600" />
          <span>Şablon hazırlanıyor...</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="pointer-events-auto flex max-w-sm items-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 shadow-lg dark:border-red-800/60 dark:bg-slate-900 dark:text-red-300"
        >
          <span className="min-w-0 flex-1 break-words">{error}</span>

          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="shrink-0 rounded-lg bg-blue-600 px-2 py-1 text-[11px] font-bold text-white transition-colors hover:bg-blue-700"
          >
            Tekrar dene
          </button>
        </div>
      )}
    </div>
  )
}

export default TemplatePlatformLoader
