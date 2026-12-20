import React from 'react'
import { Copy, Layers, RefreshCw, X } from 'lucide-react'
import type { TemplateDefinition } from '@temin360/document-templates'
import type { DocumentRenderEngineType } from '@worksuite-360/document-engine'
import type { DocumentPreviewTabV4Sandbox, TemplateOption } from '../types'

export interface ModalHeaderProps {
  templateDef?: TemplateDefinition
  effectiveTemplateKey: string
  templateOptions: TemplateOption[]
  onTemplateChange: (key: string | null) => void
  selectedEngine: DocumentRenderEngineType
  onEngineChange: (engine: DocumentRenderEngineType) => void
  onCopyAll: () => void
  onReload: () => void
  isLoading: boolean
  onClose: () => void
  tabs?: DocumentPreviewTabV4Sandbox[]
  activeTabId?: string | null
  onTabSwitch?: (tabId: string) => void
  onCloseTab?: (tabId: string) => void
  onToggleBalloon?: () => void
}

export function ModalHeader({
  templateDef,
  effectiveTemplateKey,
  templateOptions,
  onTemplateChange,
  selectedEngine,
  onEngineChange,
  onCopyAll,
  onReload,
  isLoading,
  onClose,
  tabs,
  activeTabId,
  onTabSwitch,
  onCloseTab,
  onToggleBalloon
}: ModalHeaderProps): React.JSX.Element {
  return (
    <>
      {tabs && tabs.length > 0 && onTabSwitch && onCloseTab && (
        <div className="h-9 shrink-0 bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 px-3 flex items-center gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const isActive = tab.tabId === activeTabId
            return (
              <div
                key={tab.tabId}
                onClick={() => onTabSwitch(tab.tabId)}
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
            {templateDef?.title || effectiveTemplateKey}
          </h2>
          <select
            value={templateDef?.id || effectiveTemplateKey}
            onChange={(e) => onTemplateChange(e.target.value)}
            className="h-8 max-w-[240px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 text-xs text-slate-800 dark:text-slate-100"
          >
            {templateOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.title}
              </option>
            ))}
          </select>
          <select
            value={selectedEngine}
            onChange={(e) => onEngineChange(e.target.value as DocumentRenderEngineType)}
            title="DocumentEngine Render Provider"
            className="h-8 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/50 px-2 text-xs font-semibold text-indigo-800 dark:text-indigo-200"
          >
            <option value="react">Provider: React</option>
            <option value="hbs">Provider: HBS</option>
            <option value="mustache">Provider: Mustache</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {onToggleBalloon && (
            <button
              type="button"
              onClick={onToggleBalloon}
              title="Yüzen Balon Moduna Al (Ekranın köşesine küçült)"
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Balon</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCopyAll}
            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Tümünü Kopyala</span>
          </button>

          <button
            type="button"
            onClick={onReload}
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
    </>
  )
}
