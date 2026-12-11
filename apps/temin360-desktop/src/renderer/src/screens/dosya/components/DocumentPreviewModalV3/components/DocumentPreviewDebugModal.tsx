import React, { useMemo, useState } from 'react'
import { copyToClipboard } from '../../../../../utils/copyToClipboard'
import {
  DEBUG_SECTION_LABELS,
  type DebugSectionKey
} from '../utils/debugSanitizer'

function escapeDebugRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** JSON sözdizimi renklendirmesi. Veriyi değiştirmez; yalnızca metni biçimlendirir. */
function DebugJsonLine({ line, search }: { line: string; search: string }): React.JSX.Element {
  const tokens = line.split(
    /("(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g
  )
  const searchLower = search.trim().toLocaleLowerCase()
  return (
    <>
      {tokens.map((token, i) => {
        const isKey = /^"(?:\\.|[^"\\])*"$/.test(token) && /^\s*:/.test(tokens[i + 1] ?? '')
        const isString = token.startsWith('"')
        const isBoolean = /^(true|false)$/.test(token)
        const isNull = token === 'null'
        const isNumber = /^-?\d/.test(token)
        const color = isKey
          ? 'text-sky-300'
          : isString
            ? 'text-emerald-300'
            : isBoolean
              ? 'text-violet-300'
              : isNull
                ? 'text-rose-300'
                : isNumber
                  ? 'text-amber-300'
                  : 'text-slate-400'
        if (!searchLower)
          return (
            <span key={i} className={color}>
              {token}
            </span>
          )
        const pieces = token.split(new RegExp(`(${escapeDebugRegex(searchLower)})`, 'gi'))
        return (
          <span key={i} className={color}>
            {pieces.map((piece, j) =>
              piece.toLocaleLowerCase() === searchLower ? (
                <mark key={j} className="rounded bg-yellow-300 text-slate-950">
                  {piece}
                </mark>
              ) : (
                <React.Fragment key={j}>{piece}</React.Fragment>
              )
            )}
          </span>
        )
      })}
    </>
  )
}

interface DocumentPreviewDebugModalProps {
  isOpen: boolean
  onClose: () => void
  debugJson: string
  debugSearch: string
  setDebugSearch: (val: string) => void
}

export function DocumentPreviewDebugModal({
  isOpen,
  onClose,
  debugJson,
  debugSearch,
  setDebugSearch
}: DocumentPreviewDebugModalProps): React.JSX.Element | null {
  const [activeSection, setActiveSection] = useState<'all' | DebugSectionKey>('all')

  const parsed = useMemo(() => {
    try {
      return JSON.parse(debugJson) as {
        sections?: Partial<Record<DebugSectionKey, Record<string, unknown>>>
      }
    } catch {
      return null
    }
  }, [debugJson])

  const sectionKeys = Object.keys(DEBUG_SECTION_LABELS) as DebugSectionKey[]
  const visibleJson = useMemo(() => {
    if (activeSection === 'all' || !parsed?.sections) return debugJson
    return JSON.stringify(parsed.sections[activeSection] ?? {}, null, 2)
  }, [activeSection, parsed, debugJson])

  if (!isOpen) return null

  return (
    <div
      className="absolute inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="DocumentPreviewCanvas JSON Debug"
        className="flex h-full max-h-[850px] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0d1117] text-slate-200 shadow-2xl"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose()
        }}
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-[#161b22] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">DocumentPreviewCanvas · JSON Debug</h2>
            <p className="mt-1 text-xs text-slate-400">
              Gelen prop değerleri · Salt okunur · React güncellemeleriyle yenilenir
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700"
              onClick={() => void copyToClipboard(visibleJson)}
            >
              JSON Kopyala
            </button>
            <button
              type="button"
              className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700"
              onClick={() => {
                const url = URL.createObjectURL(new Blob([visibleJson], { type: 'application/json' }))
                const link = document.createElement('a')
                link.href = url
                link.download =
                  activeSection === 'all'
                    ? 'document-preview-debug.json'
                    : `document-preview-debug-${activeSection}.json`
                link.click()
                URL.revokeObjectURL(url)
              }}
            >
              JSON İndir
            </button>
            <button
              type="button"
              aria-label="Debug penceresini kapat"
              className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500"
              onClick={onClose}
            >
              Kapat ✕
            </button>
          </div>
        </header>
        <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-3">
          <label htmlFor="document-debug-search" className="shrink-0 text-xs text-slate-400">
            JSON'da ara
          </label>
          <input
            id="document-debug-search"
            type="search"
            value={debugSearch}
            onChange={(event) => setDebugSearch(event.target.value)}
            placeholder="Alan adı veya değer..."
            className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400"
          />
          <span className="shrink-0 text-xs text-slate-500">
            {visibleJson.split('\n').length} satır
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 px-5 py-2.5">
          {(['all', ...sectionKeys] as const).map((key) => {
            const isActive = activeSection === key
            const count =
              key === 'all'
                ? undefined
                : Object.keys(parsed?.sections?.[key] ?? {}).length
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveSection(key)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  isActive
                    ? 'bg-indigo-500 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {key === 'all' ? 'Tümü' : DEBUG_SECTION_LABELS[key]}
                {count !== undefined && (
                  <span className={`ml-1.5 ${isActive ? 'text-indigo-100' : 'text-slate-500'}`}>
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-5 py-4 font-mono text-[12px] leading-6">
          <pre className="min-w-max whitespace-pre">
            {visibleJson.split('\n').map((line, index) => (
              <div key={index} className="flex gap-5 hover:bg-white/5">
                <span className="w-10 shrink-0 select-none text-right text-slate-600">
                  {index + 1}
                </span>
                <span>
                  <DebugJsonLine line={line} search={debugSearch} />
                </span>
              </div>
            ))}
          </pre>
        </div>
        <footer className="border-t border-slate-800 bg-[#161b22] px-5 py-2 text-xs text-slate-400">
          Veriler yalnızca görüntülenir; formData ve diğer prop'lar değiştirilmez.
        </footer>
      </section>
    </div>
  )
}

