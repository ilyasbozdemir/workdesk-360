import React, { useMemo, useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import type { IncomingPropsSummary, SandboxTemplateMeta } from '../types'
import { safeJson, writeClipboard } from '../utils'
import { buildProjectedDocumentData } from '../../DocumentPreviewModalV3/hooks/helpers/previewExportUtils'
import { resolveTemplateKey } from '@temin360/document-templates'
import {
  DocumentEngine,
  projectHbsTemplateData,
  type DocumentRenderEngineType,
  type HbsTemplateFieldDefinition
} from '@worksuite-360/document-engine'
import { computeSandboxConsoleAudit } from '../../../utils/sandboxConsoleDebug'
import ihtiyacListesiManifest from '../../../../../../../../../../packages/template-platform/src/templates/ihtiyac-listesi/manifest.json'

function escapeDebugRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function DebugJsonLine({
  line,
  search
}: {
  line: string
  search: string
}): React.JSX.Element {
  const tokens = line.split(
    /("(?:\\.|[^"\\])*"(?=\s*:)|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g
  )
  const searchLower = search.trim().toLocaleLowerCase()
  return (
    <>
      {tokens.map((token, i) => {
        const isKey =
          /^"(?:\\.|[^"\\])*"$/.test(token) && /^\s*:/.test(tokens[i + 1] ?? '')
        const isString = token.startsWith('"')
        const isBoolean = /^(true|false)$/.test(token)
        const isNull = token === 'null'
        const isNumber = /^-?\d/.test(token)
        const color = isKey
          ? 'text-sky-700 dark:text-sky-300'
          : isString
            ? 'text-emerald-700 dark:text-emerald-300'
            : isBoolean
              ? 'text-violet-700 dark:text-violet-300'
              : isNull
                ? 'text-rose-600 dark:text-rose-300'
                : isNumber
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-slate-500 dark:text-slate-400'
        if (!searchLower) {
          return (
            <span key={i} className={color}>
              {token}
            </span>
          )
        }
        const pieces = token.split(
          new RegExp(`(${escapeDebugRegex(searchLower)})`, 'gi')
        )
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

interface InlineJsonDebugSectionProps {
  value: unknown
  onCopied: (label: string, ok: boolean) => void
}

function InlineJsonDebugSection({
  value,
  onCopied
}: InlineJsonDebugSectionProps): React.JSX.Element {
  const [search, setSearch] = useState<string>('')
  const [done, setDone] = useState<boolean>(false)
  const jsonText = useMemo(() => safeJson(value), [value])
  const lines = useMemo(() => jsonText.split('\n'), [jsonText])

  const handleCopy = async (): Promise<void> => {
    const ok = await writeClipboard(jsonText)
    onCopied('4. DocumentPreviewCanvas · JSON Debug', ok)
    if (ok) {
      setDone(true)
      setTimeout(() => setDone(false), 1200)
    }
  }

  const handleDownload = (): void => {
    const url = URL.createObjectURL(
      new Blob([jsonText], { type: 'application/json' })
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'document-template-data.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1117] overflow-hidden">
      <div className="px-3 py-2 bg-slate-50 dark:bg-[#161b22] border-b border-slate-200 dark:border-slate-700 font-sans font-semibold text-slate-700 dark:text-slate-200 flex flex-wrap items-center justify-between gap-2">
        <span className="truncate">
          4. DocumentPreviewCanvas · JSON Debug (buildProjectedDocumentData → şablona giden veri)
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="h-6 px-2 shrink-0 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            {done ? (
              <Check className="w-3 h-3 text-emerald-600" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
            <span>{done ? 'Kopyalandı' : 'JSON Kopyala'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="h-6 px-2 shrink-0 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>JSON İndir</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1117] px-3 py-2 font-sans">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="JSON'da ara (alan adı veya değer)..."
          className="min-w-0 flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-900 dark:text-white outline-none focus:border-indigo-500"
        />
        <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
          {lines.length} satır
        </span>
      </div>

      <div className="overflow-auto max-h-[380px] bg-slate-50/40 dark:bg-[#0d1117] text-[11px] leading-relaxed font-mono">
        <div className="min-w-max py-2">
          {lines.map((line, idx) => (
            <div
              key={idx}
              className="flex hover:bg-slate-200/50 dark:hover:bg-white/5"
            >
              <span className="select-none w-12 shrink-0 px-2 text-right text-slate-400 dark:text-slate-600 border-r border-slate-200 dark:border-slate-800 tabular-nums">
                {idx + 1}
              </span>
              <span className="px-3 whitespace-pre">
                <DebugJsonLine line={line} search={search} />
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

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
  selectedEngine: DocumentRenderEngineType
  onCopied: (label: string, ok: boolean) => void
}

export function ModalContent({
  isLoading,
  loadError,
  incomingPropsSummary,
  templateMetaSummary,
  loadedRecord,
  selectedEngine,
  onCopied
}: ModalContentProps): React.JSX.Element {
  const audit = useMemo(
    () =>
      computeSandboxConsoleAudit({
        label: 'V5 SANDBOX',
        props: incomingPropsSummary as unknown as Record<string, unknown>,
        template: templateMetaSummary,
        record: loadedRecord
      }),
    [incomingPropsSummary, templateMetaSummary, loadedRecord]
  )

  const engineOutput = useMemo(() => {
    if (!loadedRecord) return null
    const rawData =
      loadedRecord.data && typeof loadedRecord.data === 'object'
        ? (loadedRecord.data as Record<string, unknown>)
        : loadedRecord
    const headerData =
      loadedRecord.headerData && typeof loadedRecord.headerData === 'object'
        ? (loadedRecord.headerData as Record<string, unknown>)
        : null
    const templateKey = String(
      loadedRecord.templateKey || templateMetaSummary?.id || 'ihtiyac_listesi'
    )

    if (selectedEngine === 'hbs' || selectedEngine === 'mustache') {
      const fields = (ihtiyacListesiManifest.fields ?? []) as HbsTemplateFieldDefinition[]
      return {
        engine: selectedEngine,
        ...projectHbsTemplateData({ data: rawData, headerData, fields })
      }
    }

    try {
      return DocumentEngine.projectForEngine({
        templateKey,
        data: rawData,
        headerData,
        engine: 'react'
      })
    } catch {
      return {
        engine: 'react' as const,
        projectedData: rawData
      }
    }
  }, [loadedRecord, templateMetaSummary, selectedEngine])

  const projectedDebugData = useMemo(() => {
    if (!loadedRecord) return null
    const rawFormData =
      loadedRecord.data && typeof loadedRecord.data === 'object'
        ? (loadedRecord.data as Record<string, unknown>)
        : loadedRecord
    const templateKey =
      resolveTemplateKey(
        String(loadedRecord.templateKey || templateMetaSummary?.id || 'ihtiyac_listesi')
      ) || 'ihtiyac_listesi'
    const orientation =
      templateMetaSummary?.orientation === 'landscape' ? 'landscape' : 'portrait'
    return buildProjectedDocumentData({
      templateKey,
      formData: rawFormData,
      localShowLogoLeft: true,
      localShowLogoRight: false,
      orientation
    })
  }, [loadedRecord, templateMetaSummary])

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

      {audit && (
        <section className="rounded-xl border border-amber-300/80 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 overflow-hidden">
          <div className="px-3 py-2 border-b border-amber-200 dark:border-amber-800/80 font-sans font-semibold text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
            <span className="truncate">{audit.title}</span>
            <button
              type="button"
              onClick={() => {
                void writeClipboard(audit.warnings.join('\n')).then((ok) =>
                  onCopied('Teşhis Uyarıları', ok)
                )
              }}
              className="h-6 px-2 shrink-0 rounded-md border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 hover:bg-amber-100/60 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer text-amber-900 dark:text-amber-200"
            >
              <Copy className="w-3 h-3" />
              <span>Uyarıları Kopyala</span>
            </button>
          </div>
          {audit.warnings.length > 0 ? (
            <ul className="p-3 space-y-1 max-h-[200px] overflow-auto text-[11px] text-amber-950 dark:text-amber-100">
              {audit.warnings.map((w, idx) => (
                <li key={idx} className="flex gap-2">
                  <span className="shrink-0 font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                    [{idx + 1}/{audit.warnings.length}]
                  </span>
                  <span className="break-all">{w}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="px-3 py-2 text-[11px] text-emerald-700 dark:text-emerald-300">
              Çakışma / tekrar uyarısı yok.
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <SectionHeader
            title="1. Gelen Props (V5 Sandbox Parametreleri)"
            value={incomingPropsSummary}
            onCopied={onCopied}
          />
          <JsonCodeView value={incomingPropsSummary} maxHeightClass="max-h-[300px]" />
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <SectionHeader
            title="2. Şablon Tanımı (getTemplateDefinition)"
            value={templateMetaSummary}
            onCopied={onCopied}
          />
          <JsonCodeView value={templateMetaSummary} maxHeightClass="max-h-[300px]" />
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <SectionHeader
            title="3. DocumentEngine.loadOrCreateDocument() Ham Çıktısı"
            value={loadedRecord}
            onCopied={onCopied}
          />
          <JsonCodeView value={loadedRecord} maxHeightClass="max-h-[420px]" />
        </section>

        <InlineJsonDebugSection value={projectedDebugData} onCopied={onCopied} />
      </div>

      {engineOutput && (
        <section className="rounded-xl border border-emerald-300/80 dark:border-emerald-800 bg-white dark:bg-slate-900 overflow-hidden">
          <SectionHeader
            title={`5. Provider Çıktısı (${engineOutput.engine.toUpperCase()})${
              engineOutput.missingRequired
                ? ` · ${engineOutput.presentFields?.length ?? 0} dolu, ${engineOutput.missingRequired.length} eksik zorunlu, ${engineOutput.missingOptional?.length ?? 0} eksik opsiyonel`
                : ''
            }`}
            value={engineOutput}
            onCopied={onCopied}
          />
          {engineOutput.missingRequired && (
            <div className="px-3 py-2 border-b border-emerald-200/70 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 font-sans text-[11px] flex flex-wrap gap-3">
              <span className="text-emerald-800 dark:text-emerald-300">
                Dolu: <strong>{engineOutput.presentFields?.length ?? 0}</strong>
              </span>
              <span className="text-rose-700 dark:text-rose-300">
                Eksik Zorunlu:{' '}
                <strong>
                  {engineOutput.missingRequired.length > 0
                    ? engineOutput.missingRequired.join(', ')
                    : 'yok'}
                </strong>
              </span>
              <span className="text-amber-700 dark:text-amber-300">
                Eksik Opsiyonel:{' '}
                <strong>
                  {(engineOutput.missingOptional?.length ?? 0) > 0
                    ? engineOutput.missingOptional?.join(', ')
                    : 'yok'}
                </strong>
              </span>
            </div>
          )}
          <JsonCodeView value={engineOutput.projectedData} maxHeightClass="max-h-[380px]" />
        </section>
      )}
    </div>
  )
}
