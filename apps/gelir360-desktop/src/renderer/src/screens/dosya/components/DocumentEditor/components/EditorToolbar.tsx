import React, { useState } from 'react'
import { ChevronDown, ChevronUp, FileText, Layers, Menu, Redo2, Save, Undo2, X } from 'lucide-react'
import type { DocumentEditorState, EditorRibbonTabId } from '../types/editor.types'
import { EditorRibbonPanels, type EditorToolbarDocumentBridge } from './EditorRibbonPanels'

export type { EditorToolbarDocumentBridge }

export interface EditorToolbarProps {
  editor: DocumentEditorState
  readOnly?: boolean
  bridge?: EditorToolbarDocumentBridge
}

const RIBBON_TABS: Array<{ id: EditorRibbonTabId; label: string; isFileTab?: boolean }> = [
  { id: 'dosya', label: 'Dosya', isFileTab: true },
  { id: 'giris', label: 'Giriş' },
  { id: 'ekle', label: 'Ekle' },
  { id: 'sayfa-duzeni', label: 'Sayfa Düzeni' },
  { id: 'gorunum', label: 'Görünüm' }
]

export function EditorToolbar({
  editor,
  readOnly = false,
  bridge
}: EditorToolbarProps): React.JSX.Element {
  const { formatting, saveActions, editor: tiptapEditor } = editor
  const [activeTab, setActiveTab] = useState<EditorRibbonTabId>('giris')
  const [ribbonCollapsed, setRibbonCollapsed] = useState(false)

  const isSaving = saveActions.saveStatus === 'saving' || Boolean(bridge?.isSaving)
  const isDirty = saveActions.isDirty || Boolean(bridge?.isDirty)
  const canSave = !readOnly && isDirty && !isSaving

  const handleTriggerSave = (): void => {
    if (readOnly || !canSave) return
    if (saveActions.isDirty) {
      void saveActions.save()
      return
    }
    if (bridge?.onSave) {
      void bridge.onSave()
    }
  }

  const handleSelectTab = (tabId: EditorRibbonTabId): void => {
    if (activeTab === tabId) {
      if (ribbonCollapsed) {
        setRibbonCollapsed(false)
      }
      return
    }
    setActiveTab(tabId)
    setRibbonCollapsed(false)
  }

  const statusLabel = isSaving
    ? 'Kaydediliyor...'
    : saveActions.saveStatus === 'error'
      ? 'Kayıt hatası'
      : isDirty
        ? 'Kaydedilmemiş değişiklikler'
        : saveActions.saveStatus === 'saved'
          ? 'Kaydedildi'
          : 'Hazır'

  const statusClasses =
    saveActions.saveStatus === 'error'
      ? 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300'
      : isDirty
        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
        : isSaving
          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'

  return (
    <header className="flex w-full shrink-0 select-none flex-col border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      {/* Üst Satır: Excel Tarzı Hızlı Erişim + Şerit Sekmeleri (Tab Bar) + Durum & Kaydet */}
      <div className="flex items-end justify-between gap-2 border-b border-slate-200/90 bg-slate-100/85 px-2 pt-1.5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex min-w-0 items-end gap-1">
          {bridge?.onToggleSidebar && (
            <button
              type="button"
              data-action-id="ribbon.quick.toggle-sidebar"
              onClick={bridge.onToggleSidebar}
              className="mb-1 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              title="Belge panelini aç/kapat"
              aria-label="Belge panelini aç/kapat"
            >
              <Menu className="h-4 w-4" />
            </button>
          )}

          {/* Hızlı Erişim Araç Çubuğu (Quick Access) */}
          <div className="mb-1 hidden items-center gap-0.5 border-r border-slate-300/80 pr-1.5 sm:flex dark:border-slate-700">
            <button
              type="button"
              data-action-id="ribbon.quick.save"
              disabled={!canSave}
              onClick={handleTriggerSave}
              title="Hızlı Kaydet"
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-600 transition-colors hover:bg-slate-200/80 disabled:cursor-not-allowed disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Save className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-action-id="ribbon.quick.undo"
              disabled={
                readOnly ||
                !tiptapEditor ||
                tiptapEditor.isDestroyed ||
                !tiptapEditor.view ||
                tiptapEditor.view.isDestroyed ||
                (() => {
                  try {
                    return !tiptapEditor.can().undo()
                  } catch {
                    return true
                  }
                })()
              }
              onClick={formatting.undo}
              title="Geri al"
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-600 transition-colors hover:bg-slate-200/80 disabled:cursor-not-allowed disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              data-action-id="ribbon.quick.redo"
              disabled={
                readOnly ||
                !tiptapEditor ||
                tiptapEditor.isDestroyed ||
                !tiptapEditor.view ||
                tiptapEditor.view.isDestroyed ||
                (() => {
                  try {
                    return !tiptapEditor.can().redo()
                  } catch {
                    return true
                  }
                })()
              }
              onClick={formatting.redo}
              title="Yinele"
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-slate-600 transition-colors hover:bg-slate-200/80 disabled:cursor-not-allowed disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Excel Tarzı Şerit Sekmeleri */}
          <nav
            role="tablist"
            aria-label="Editör şerit sekmeleri"
            className="flex items-end gap-0.5 overflow-x-auto"
          >
            {RIBBON_TABS.map((tab) => {
              const isActive = activeTab === tab.id && !ribbonCollapsed
              if (tab.isFileTab) {
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.id}
                    onClick={() => handleSelectTab(tab.id)}
                    onDoubleClick={() => setRibbonCollapsed((prev) => !prev)}
                    className={`mb-1 mr-1 cursor-pointer rounded-md px-2.5 py-1 text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-emerald-700 text-white shadow-2xs dark:bg-emerald-600'
                        : 'bg-emerald-600/90 text-white hover:bg-emerald-700 dark:bg-emerald-700/80 dark:hover:bg-emerald-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              }

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => handleSelectTab(tab.id)}
                  onDoubleClick={() => setRibbonCollapsed((prev) => !prev)}
                  className={`relative cursor-pointer whitespace-nowrap rounded-t-md border-x border-t-2 px-3 py-1.5 text-xs transition-all ${
                    isActive
                      ? '-mb-px z-10 border-x-slate-200 border-t-blue-600 bg-white font-bold text-blue-700 dark:border-x-slate-800 dark:border-t-blue-400 dark:bg-slate-950 dark:text-blue-300'
                      : 'border-transparent font-semibold text-slate-600 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Sağ: Belge Başlığı + Kayıt Durumu + Kaydet + Şerit Daralt + Kapat */}
        <div className="mb-1 flex shrink-0 items-center gap-1.5">
          {bridge?.docTitle && (
            <span
              className="hidden max-w-48 items-center gap-1 truncate rounded-md border border-slate-200/80 bg-white/80 px-2 py-0.5 text-[11px] font-bold text-slate-700 md:inline-flex dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200"
              title={bridge.docTitle}
            >
              <FileText className="h-3 w-3 shrink-0 text-blue-600 dark:text-blue-400" />
              <span className="truncate">{bridge.docTitle}</span>
              {typeof bridge.baseVersion === 'number' && bridge.baseVersion > 0 && (
                <span className="ml-0.5 rounded bg-slate-100 px-1 font-mono text-[9px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  v{bridge.baseVersion}
                </span>
              )}
            </span>
          )}

          <span
            className={`hidden items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-bold sm:inline-flex ${statusClasses}`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {statusLabel}
          </span>

          <button
            type="button"
            data-action-id="ribbon.header.save"
            className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md bg-blue-600 px-2.5 text-xs font-bold text-white shadow-2xs transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
            disabled={!canSave}
            onClick={handleTriggerSave}
          >
            <Save className="h-3.5 w-3.5" />
            <span>Kaydet</span>
          </button>

          {bridge?.onToggleBalloon && (
            <button
              type="button"
              data-action-id="ribbon.header.balloon"
              onClick={bridge.onToggleBalloon}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700 dark:text-slate-400 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
              title="Yüzen Balon Moduna Al (Ekranın köşesine küçült)"
              aria-label="Yüzen Balon Moduna Al"
            >
              <Layers className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            data-action-id="ribbon.header.toggle-collapse"
            onClick={() => setRibbonCollapsed((prev) => !prev)}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            title={ribbonCollapsed ? 'Şeridi genişlet' : 'Şeridi daralt'}
            aria-label={ribbonCollapsed ? 'Şeridi genişlet' : 'Şeridi daralt'}
          >
            {ribbonCollapsed ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>

          {bridge?.onClose && (
            <button
              type="button"
              data-action-id="ribbon.header.close"
              onClick={bridge.onClose}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
              title="Editörü kapat"
              aria-label="Editörü kapat"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Alt Satır: Excel Şerit Komut Grupları (Ribbon Command Deck) */}
      {!ribbonCollapsed && (
        <div
          role="tabpanel"
          aria-label={`${activeTab} şerit araçları`}
          className="bg-white dark:bg-slate-950"
        >
          <EditorRibbonPanels
            activeTab={activeTab}
            editor={editor}
            readOnly={readOnly}
            canSave={canSave}
            onTriggerSave={handleTriggerSave}
            bridge={bridge}
          />
        </div>
      )}
    </header>
  )
}

export default EditorToolbar
