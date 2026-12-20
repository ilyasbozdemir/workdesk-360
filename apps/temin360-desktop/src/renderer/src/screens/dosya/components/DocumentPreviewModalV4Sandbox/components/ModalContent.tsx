import React, { useMemo, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import type { IncomingPropsSummary, SandboxTemplateMeta } from '../types'
import { safeJson, writeClipboard } from '../utils'

interface JsonCodeViewProps {
  value: unknown
  maxHeightClass: string
}

function JsonCodeView({ value, maxHeightClass }: JsonCodeViewProps): React.JSX.Element {
  const lines = useMemo(() => safeJson(value).split('\n'), [value])

  return (
    <div
      className={`overflow-auto ${maxHeightClass} text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 font-mono`}
    >
      <div className="min-w-max py-2">
        {lines.map((line, idx) => (
          <div key={idx} className="flex hover:bg-slate-100/80 dark:hover:bg-slate-800/60">
            <span className="select-none w-12 shrink-0 px-2 text-right text-slate-400 dark:text-slate-500 border-r border-slate-200 dark:border-slate-800 tabular-nums">
              {idx + 1}
            </span>
            <span className="px-3 whitespace-pre">{line}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

interface SectionHeaderProps {
  title: string
  value: unknown
  onCopied: (label: string, ok: boolean) => void
}

function SectionHeader({ title, value, onCopied }: SectionHeaderProps): React.JSX.Element {
  const [done, setDone] = useState<boolean>(false)

  const handleCopy = async (): Promise<void> => {
    const ok = await writeClipboard(safeJson(value))
    onCopied(title, ok)
    if (ok) {
      setDone(true)
      setTimeout(() => setDone(false), 1200)
    }
  }

  return (
    <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 font-sans font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2">
      <span className="truncate">{title}</span>
      <button
        type="button"
        onClick={handleCopy}
        className="h-6 px-2 shrink-0 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
      >
        {done ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
        <span>{done ? 'Kopyalandı' : 'Kopyala'}</span>
      </button>
    </div>
  )
}

export interface ModalContentProps {
  isLoading: boolean
  loadError: string | null
  incomingPropsSummary: IncomingPropsSummary
  templateMetaSummary: SandboxTemplateMeta | null
  loadedRecord: Record<string, unknown> | null
  onCopied: (label: string, ok: boolean) => void
}

export function ModalContent({
  isLoading,
  loadError,
  incomingPropsSummary,
  templateMetaSummary,
  loadedRecord,
  onCopied
}: ModalContentProps): React.JSX.Element {
  return (
    <div className="flex-1 overflow-auto p-4 space-y-4 font-mono text-xs select-text">
      {isLoading && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200">
          DocumentEngine.loadOrCreateDocument() yükleniyor...
        </div>
      )}

      {loadError && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200">
          Hata: {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <SectionHeader
            title="1. Gelen Props (V4 Sandbox Parametreleri)"
            value={incomingPropsSummary}
            onCopied={onCopied}
          />
          <JsonCodeView value={incomingPropsSummary} maxHeightClass="max-h-[360px]" />
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <SectionHeader
            title="2. Şablon Tanımı (getTemplateDefinition)"
            value={templateMetaSummary}
            onCopied={onCopied}
          />
          <JsonCodeView value={templateMetaSummary} maxHeightClass="max-h-[360px]" />
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <SectionHeader
          title="3. DocumentEngine.loadOrCreateDocument() Ham Çıktısı (headerData, data, listeler)"
          value={loadedRecord}
          onCopied={onCopied}
        />
        <JsonCodeView value={loadedRecord} maxHeightClass="max-h-[600px]" />
      </section>
    </div>
  )
}
