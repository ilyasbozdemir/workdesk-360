import React, { useEffect, useMemo, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { DocumentEngine } from '@worksuite-360/document-engine'
import {
  getAllTemplateDefinitions,
  getTemplateDefinition,
  resolveTemplateKey
} from '@temin360/document-templates'

export interface DocumentPreviewTabV4Sandbox {
  tabId: string
  documentId: string
  documentTitle?: string | null
  dosyaId?: number | null
  editorState?: {
    isDirty?: boolean
  }
}

export interface DocumentPreviewModalV4SandboxProps {
  isOpen: boolean
  documentId?: string | null
  persistentDocumentId?: string | null
  scopeType?: 'general' | 'firm' | 'custom'
  scopeId?: string | number | null
  scopeKey?: string | null
  dosyaId?: number | null
  initialTemplateId?: string
  source?: unknown
  currentStage?: number | string
  invitedFirms?: unknown[]
  selectedFirma?: unknown
  initialData?: Record<string, unknown>
  onClose: () => void
  isModal?: boolean
  tabs?: DocumentPreviewTabV4Sandbox[]
  activeTabId?: string | null
  onSwitchTab?: (tabId: string) => void
  onCloseTab?: (tabId: string) => void
  [extraProp: string]: unknown
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? 'null'
  } catch (err) {
    return `<<JSON stringify error: ${err instanceof Error ? err.message : String(err)}>>`
  }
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

/**
 * TODO(cleanup): GEÇİCİ V4 SANDBOX — Testler sonrasında bu klasör silinecek.
 *
 * DocumentPreviewModalV4'ten bağımsız kopyadır; değişiklikler V4'ü etkilemez.
 * Deneme ve geliştirme tamamlandığında istenmeyen kopya güvenle silinebilir.
 */
export function DocumentPreviewModalV4Sandbox(
  props: DocumentPreviewModalV4SandboxProps
): React.JSX.Element | null {
  const {
    isOpen,
    documentId,
    persistentDocumentId,
    scopeType,
    scopeId,
    scopeKey,
    dosyaId,
    initialTemplateId,
    source,
    currentStage,
    invitedFirms,
    selectedFirma,
    initialData,
    onClose,
    isModal = false,
    tabs,
    activeTabId,
    onSwitchTab,
    onCloseTab
  } = props

  const [overrideTemplateKey, setOverrideTemplateKey] = useState<string | null>(null)
  const [reloadTick, setReloadTick] = useState<number>(0)
  const [loadState, setLoadState] = useState<{
    key: string
    record: Record<string, unknown> | null
    error: string | null
  }>({
    key: '',
    record: null,
    error: null
  })

  const templateOptions = useMemo(
    () =>
      getAllTemplateDefinitions().map((def) => ({
        id: def.id,
        title: def.title || def.name || def.id
      })),
    []
  )

  const initialKey =
    resolveTemplateKey(initialTemplateId || documentId || 'ihtiyac-listesi') || 'ihtiyac_listesi'
  const effectiveTemplateKey = overrideTemplateKey ?? initialKey
  const canonicalKey = resolveTemplateKey(effectiveTemplateKey) || 'ihtiyac_listesi'
  const templateDef = getTemplateDefinition(effectiveTemplateKey)

  const requestKey = `${canonicalKey}::${dosyaId ?? 0}::${
    persistentDocumentId ?? ''
  }::${scopeType ?? ''}::${String(scopeId ?? '')}::${scopeKey ?? ''}::${reloadTick}`

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false

    DocumentEngine.loadOrCreateDocument<Record<string, unknown>>({
      dosyaId: dosyaId || 0,
      templateKey: canonicalKey,
      documentId: persistentDocumentId || undefined,
      scopeType,
      scopeId,
      scopeKey,
      context: {
        invitedFirms,
        selectedFirma
      }
    })
      .then((record) => {
        if (!cancelled) {
          setLoadState({
            key: requestKey,
            record: record as unknown as Record<string, unknown>,
            error: null
          })
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadState({
            key: requestKey,
            record: null,
            error: err instanceof Error ? err.message : String(err)
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    isOpen,
    requestKey,
    dosyaId,
    canonicalKey,
    persistentDocumentId,
    scopeType,
    scopeId,
    scopeKey,
    invitedFirms,
    selectedFirma
  ])

  if (!isOpen) return null

  const isLoading = loadState.key !== requestKey
  const loadedRecord = loadState.key === requestKey ? loadState.record : null
  const loadError = loadState.key === requestKey ? loadState.error : null

  const incomingPropsSummary = {
    dosyaId,
    documentId,
    initialTemplateId,
    canonicalKey,
    persistentDocumentId,
    scopeType,
    scopeId,
    scopeKey,
    selectedFirma,
    invitedFirms,
    initialData,
    source,
    currentStage,
    activeTabId,
    tabCount: tabs?.length ?? 0
  }

  const templateMetaSummary = templateDef
    ? {
        id: templateDef.id,
        name: templateDef.name,
        title: templateDef.title,
        category: templateDef.category,
        orientation: templateDef.orientation,
        kikKodu: templateDef.kikKodu,
        standartFormKodu: templateDef.standartFormKodu,
        capabilities: templateDef.capabilities,
        mappingKeys: templateDef.dataMapping ? Object.keys(templateDef.dataMapping) : []
      }
    : null

  const shell = (
    <div
      className={
        isModal
          ? 'bg-white dark:bg-slate-900 w-full max-w-[95vw] h-[95vh] rounded-2xl shadow-2xl flex flex-col border border-slate-200 dark:border-slate-800 overflow-hidden'
          : 'absolute inset-0 z-40 w-full h-full flex flex-col bg-slate-100 dark:bg-slate-950 overflow-hidden'
      }
      onClick={(e) => isModal && e.stopPropagation()}
    >
      {tabs && tabs.length > 0 && onSwitchTab && onCloseTab && (
        <div className="h-9 shrink-0 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = tab.tabId === activeTabId
            return (
              <div
                key={tab.tabId}
                onClick={() => {
                  setOverrideTemplateKey(null)
                  onSwitchTab(tab.tabId)
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs border cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-300 dark:border-slate-700 font-semibold'
                    : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-white/60 dark:hover:bg-slate-900/60'
                }`}
              >
                <span className="truncate max-w-[180px]">
                  {tab.documentTitle || tab.documentId}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onCloseTab(tab.tabId)
                  }}
                  className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700"
                  title="Sekmeyi kapat"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )
          })}
        </div>
      )}

      <header className="shrink-0 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-600 text-white">
            V4 SANDBOX · GEÇİCİ
          </span>
          <span className="hidden sm:inline px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/60">
            Test sonrası silinecek
          </span>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
            {templateDef?.title || canonicalKey}
          </h2>
          <select
            value={templateDef?.id || effectiveTemplateKey}
            onChange={(e) => setOverrideTemplateKey(e.target.value)}
            className="h-8 max-w-[240px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 text-xs text-slate-800 dark:text-slate-100"
          >
            {templateOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={isLoading}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Yenile</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>Kapat</span>
          </button>
        </div>
      </header>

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
            <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 font-sans font-semibold text-slate-700 dark:text-slate-200">
              1. Gelen Props (V4 Sandbox Parametreleri)
            </div>
            <JsonCodeView value={incomingPropsSummary} maxHeightClass="max-h-[360px]" />
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 font-sans font-semibold text-slate-700 dark:text-slate-200">
              2. Şablon Tanımı (getTemplateDefinition)
            </div>
            <JsonCodeView value={templateMetaSummary} maxHeightClass="max-h-[360px]" />
          </section>
        </div>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 font-sans font-semibold text-slate-700 dark:text-slate-200">
            3. DocumentEngine.loadOrCreateDocument() Ham Çıktısı (headerData, data, listeler)
          </div>
          <JsonCodeView value={loadedRecord} maxHeightClass="max-h-[600px]" />
        </section>
      </div>
    </div>
  )

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-200 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {shell}
      </div>
    )
  }

  return shell
}

export default DocumentPreviewModalV4Sandbox
