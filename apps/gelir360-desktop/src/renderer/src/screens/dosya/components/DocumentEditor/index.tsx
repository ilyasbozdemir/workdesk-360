import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronRight, Layers } from 'lucide-react'

import { EditorToolbar, type EditorToolbarDocumentBridge } from './components/EditorToolbar'
import { EditorSidebar } from './components/EditorSidebar'
import { DocumentCanvas } from './components/DocumentCanvas'
import { EditorStatusBar } from './components/EditorStatusBar'
import { PageNavigator } from './components/PageNavigator'
import { TemplatePlatformLoader } from './components/TemplatePlatformLoader'

import { useEditorState } from './hooks/useEditorState'
import { useEditorResponsive } from './hooks/useEditorResponsive'
import { isIhtiyacListesiHbsSupported } from './utils/hbsTemplateSupport'
import { useDocumentPreviewModal } from '../../hooks/useDocumentPreviewModal'
import { FloatingDocumentBubble } from '../DocumentPreviewModalV3/components/FloatingDocumentBubble'
import type { DocumentSource } from '../DocumentPreviewModalV3/types'

export interface DocumentEditorProps {
  documentId: string
  dosyaId?: number
  readOnly?: boolean
  /** Render edilecek şablon kimliği (şu an yalnızca ihtiyac-listesi HBS desteklenir). */
  templateId?: string
  /** Şablona aktarılacak ham veri. Verilmezse V3/DocumentEngine üzerinden dosyaId ile yüklenir. */
  data?: Record<string, unknown>
  persistentDocumentId?: string | null
  scopeType?: 'general' | 'firm' | 'custom'
  scopeId?: string | number | null
  scopeKey?: string | null
  allowDuplicateCopy?: boolean
  copyId?: string | null
  activeTabId?: string | null
  source?: DocumentSource
  invitedFirms?: unknown[]
  selectedFirma?: unknown
  currentStage?: number | string
  isBalloon?: boolean
  onToggleBalloon?: () => void
  onClose?: () => void
  onSave?: () => Promise<void>
}

const SIDEBAR_PERCENT_KEY = 'temin360_preview_sidebar_percent'

function loadSidebarPercent(): number {
  try {
    const saved = localStorage.getItem(SIDEBAR_PERCENT_KEY)
    if (saved) {
      const parsed = parseInt(saved, 10)
      if (parsed >= 20 && parsed <= 60) return parsed
    }
  } catch {
    // ignore storage errors
  }
  return 33
}

export function DocumentEditor({
  documentId,
  dosyaId,
  readOnly = false,
  templateId,
  data,
  persistentDocumentId,
  scopeType,
  scopeId,
  scopeKey,
  allowDuplicateCopy,
  copyId,
  activeTabId,
  source,
  invitedFirms,
  selectedFirma,
  currentStage,
  isBalloon,
  onToggleBalloon,
  onClose,
  onSave
}: DocumentEditorProps): React.JSX.Element {
  const preview = useDocumentPreviewModal({
    isOpen: true,
    documentId,
    dosyaId: dosyaId ?? null,
    initialTemplateId: templateId || documentId,
    initialData: data,
    persistentDocumentId,
    scopeType,
    scopeId,
    scopeKey,
    allowDuplicateCopy,
    copyId,
    activeTabId,
    source,
    invitedFirms,
    selectedFirma,
    currentStage,
    onClose: onClose ?? (() => undefined)
  })

  const editor = useEditorState({
    documentId: preview.selectedDocId || documentId,
    dosyaId,
    readOnly,
    onSave: onSave ?? preview.handleSaveToDb
  })

  const responsive = useEditorResponsive()
  const [internalBalloon, setInternalBalloon] = useState(false)
  const balloonActive = isBalloon !== undefined ? isBalloon : internalBalloon
  const handleToggleBalloon = (): void => {
    if (onToggleBalloon) {
      onToggleBalloon()
    } else {
      setInternalBalloon((prev) => !prev)
    }
  }

  const [sidebarPercent, setSidebarPercent] = useState<number>(loadSidebarPercent)
  const bodyContainerRef = useRef<HTMLDivElement>(null)
  const isResizingRef = useRef(false)
  const resizeListenersRef = useRef<{
    move: ((event: MouseEvent) => void) | null
    up: (() => void) | null
  }>({ move: null, up: null })

  const cleanupResizeListeners = useCallback((): void => {
    isResizingRef.current = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    if (resizeListenersRef.current.move) {
      window.removeEventListener('mousemove', resizeListenersRef.current.move)
      resizeListenersRef.current.move = null
    }
    if (resizeListenersRef.current.up) {
      window.removeEventListener('mouseup', resizeListenersRef.current.up)
      resizeListenersRef.current.up = null
    }
  }, [])

  useEffect(() => {
    return (): void => {
      cleanupResizeListeners()
    }
  }, [cleanupResizeListeners])

  const handleMouseDownResize = useCallback(
    (e: React.MouseEvent): void => {
      e.preventDefault()
      cleanupResizeListeners()
      isResizingRef.current = true
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'

      const handleMouseMove = (moveEvent: MouseEvent): void => {
        if (!isResizingRef.current || !bodyContainerRef.current) return
        const rect = bodyContainerRef.current.getBoundingClientRect()
        if (rect.width <= 0) return
        const nextPercent = Math.round(
          Math.max(20, Math.min(60, ((moveEvent.clientX - rect.left) / rect.width) * 100))
        )
        setSidebarPercent(nextPercent)
        try {
          localStorage.setItem(SIDEBAR_PERCENT_KEY, String(nextPercent))
        } catch {
          // ignore storage errors
        }
      }

      const handleMouseUp = (): void => {
        cleanupResizeListeners()
      }

      resizeListenersRef.current = { move: handleMouseMove, up: handleMouseUp }
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)
    },
    [cleanupResizeListeners]
  )

  const activeTemplateId = (preview.selectedDocId || templateId || documentId || '').trim()
  const isHbsTemplateSupported = isIhtiyacListesiHbsSupported(activeTemplateId)

  const templateData = (data ?? preview.formData ?? {}) as Record<string, unknown>

  const [loadedTemplate, setLoadedTemplate] = useState<{
    templateId: string
    data: Record<string, unknown>
    html: string
  } | null>(null)

  const previewHtml =
    isHbsTemplateSupported &&
    loadedTemplate &&
    loadedTemplate.templateId === activeTemplateId &&
    loadedTemplate.data === templateData
      ? loadedTemplate.html
      : null

  const unsupportedTemplateId = isHbsTemplateSupported
    ? null
    : activeTemplateId || 'bilinmeyen-sablon'

  const handleTemplateLoaded = (html: string): void => {
    setLoadedTemplate({
      templateId: activeTemplateId,
      data: templateData,
      html
    })
  }

  const supportsLogos = preview.activeTemplateConf?.category !== '5-klasor-ve-kapaklar'
  const supportsOlur = Boolean(preview.activeTemplateConf?.capabilities?.supportsOlur)
  const formRecord = (preview.formData ?? {}) as Record<string, unknown>

  const toolbarBridge: EditorToolbarDocumentBridge = {
    docTitle: preview.docTitle,
    sidebarOpen: responsive.showSidebar,
    onToggleSidebar: responsive.toggleSidebar,
    onClose,
    isBalloon: balloonActive,
    onToggleBalloon: handleToggleBalloon,
    isEditingMode: preview.isEditingMode,
    onToggleEditingMode: () => preview.setIsEditingMode((prev) => !prev),
    orientation: preview.orientation,
    onChangeOrientation: preview.setOrientation,
    supportsLogos,
    showLogoLeft: preview.localShowLogoLeft,
    onToggleLogoLeft: () => preview.setLocalShowLogoLeft((prev) => !prev),
    showLogoRight: preview.localShowLogoRight,
    onToggleLogoRight: () => preview.setLocalShowLogoRight((prev) => !prev),
    supportsOlur,
    showOlur: formRecord.olurYazisi !== false,
    onToggleOlur: () =>
      preview.setFormData((prev) => ({
        ...(prev || {}),
        olurYazisi: (prev as Record<string, unknown> | undefined)?.olurYazisi === false
      })),
    kurumIci: formRecord.kurumIci !== false,
    onChangeKurumIci: (val) =>
      preview.setFormData((prev) => ({
        ...(prev || {}),
        kurumIci: val,
        _kurumIciManualOverride: true
      })),
    isDirty: preview.isDirty,
    isSaving: preview.isSaving,
    isPrinting: preview.isPrinting,
    isLocked: preview.isLocked,
    baseVersion: preview.baseVersion,
    onSave: onSave ?? preview.handleSaveToDb,
    onRefreshFromDb: preview.handleRefreshFromDb,
    onExportPdf: preview.handlePdf,
    onExportDocx: preview.handleDocx,
    onOpenPdfInNewTab: preview.handleOpenPdfInNewTab,
    onPrint: () => preview.handlePrint(),
    onToggleLock: preview.handleToggleLock,
    onCreateCopy: preview.handleCreateIndependentCopy
  }

  if (balloonActive) {
    return (
      <FloatingDocumentBubble
        documentTitle={preview.docTitle || templateId || documentId}
        onExpand={handleToggleBalloon}
        onClose={onClose ?? (() => undefined)}
        onPrint={() => {
          void preview.handlePrint()
        }}
        onPdf={() => {
          void preview.handlePdf()
        }}
        isPrinting={preview.isPrinting}
      />
    )
  }

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
      {/* Üst araç çubuğu: Excel Şerit (Ribbon) Sekmeleri & Araç Grupları */}
      <EditorToolbar editor={editor} readOnly={readOnly} bridge={toolbarBridge} />

      {/* Ana çalışma alanı: V3 tarzı boyutlandırılabilir sidebar + belge tuvali */}
      <div ref={bodyContainerRef} className="relative flex min-h-0 flex-1 overflow-hidden">
        <EditorSidebar
          editor={editor}
          sidebarOpen={responsive.showSidebar}
          setSidebarOpen={(open) => (open ? responsive.openSidebar() : responsive.closeSidebar())}
          sidebarPercent={sidebarPercent}
          setSidebarPercent={setSidebarPercent}
          selectedDocId={preview.selectedDocId}
          supportsOlur={preview.activeTemplateConf?.capabilities?.supportsOlur}
          supportsLogos={preview.activeTemplateConf?.category !== '5-klasor-ve-kapaklar'}
          templateCapabilities={preview.activeTemplateConf?.capabilities}
          onSelectTemplate={preview.setSelectedDocId}
          templateOptions={preview.templateOptions}
          isEditingMode={preview.isEditingMode}
          setIsEditingMode={preview.setIsEditingMode}
          orientation={preview.orientation}
          setOrientation={preview.setOrientation}
          formData={preview.formData}
          setFormData={preview.setFormData}
          localShowLogoLeft={preview.localShowLogoLeft}
          setLocalShowLogoLeft={preview.setLocalShowLogoLeft}
          localShowLogoRight={preview.localShowLogoRight}
          setLocalShowLogoRight={preview.setLocalShowLogoRight}
          stageInfo={preview.stageInfo}
          disableDocumentGuidance={preview.disableDocumentGuidance}
          sourceKind={source?.kind}
          nextTemplate={preview.nextTemplate}
          personelListesi={preview.personelListesi}
          birimListesi={preview.birimListesi}
        />

        {/* Sürüklenebilir ayırıcı çizgi */}
        {responsive.showSidebar && (
          <div
            onMouseDown={handleMouseDownResize}
            className="w-1.5 hover:w-2 bg-slate-200/90 dark:bg-slate-800/90 hover:bg-blue-500/80 dark:hover:bg-blue-500 cursor-col-resize transition-all shrink-0 z-10 flex items-center justify-center group select-none"
            title="Paneli genişletmek/daraltmak için sürükleyin"
          >
            <div className="w-0.5 h-8 bg-slate-400/80 dark:bg-slate-600 group-hover:bg-white rounded-full transition-colors" />
          </div>
        )}

        {/* Sol panel daraltıldığında dikey açma şeridi */}
        {!responsive.showSidebar && (
          <>
            <div className="w-10 shrink-0 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col items-center py-3 gap-3 z-10 transition-all select-none">
              <button
                type="button"
                onClick={responsive.openSidebar}
                title="Belge & Süreç Panelini Aç (Genişlet)"
                className="p-1.5 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </button>
              <div className="w-5 h-px bg-slate-200 dark:bg-slate-800" />
              <button
                type="button"
                onClick={responsive.openSidebar}
                className="text-[10px] font-bold text-slate-400 hover:text-blue-600 [writing-mode:vertical-lr] rotate-180 tracking-wider uppercase select-none transition-colors cursor-pointer py-2"
                title="Paneli Aç"
              >
                Belge &amp; Süreç Paneli
              </button>
            </div>

            <button
              type="button"
              onClick={responsive.openSidebar}
              className="absolute top-3 left-13 z-20 px-2.5 py-1.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-xs text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 flex items-center gap-1.5 cursor-pointer transition-all"
              title="Belge & Süreç Panelini Genişlet"
            >
              <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Belge &amp; Süreç Paneli</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </>
        )}

        {/* Belge alanı */}
        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-slate-100 dark:bg-slate-950">
          <DocumentCanvas
            editor={editor}
            previewHtml={previewHtml}
            unsupportedTemplateId={unsupportedTemplateId}
            orientation={preview.orientation}
          />
          <PageNavigator editor={editor} />

          {preview.isLoading && (
            <div className="pointer-events-none absolute right-4 top-4 z-40 flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold text-blue-700 shadow-lg dark:border-blue-800/60 dark:bg-slate-900 dark:text-blue-300">
              <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-blue-500/30 border-t-blue-600" />
              <span>Dosya verisi yükleniyor...</span>
            </div>
          )}

          {isHbsTemplateSupported && !preview.isLoading && (
            <TemplatePlatformLoader
              editor={editor}
              templateId={activeTemplateId}
              data={templateData}
              margins={editor.page.margins}
              onLoaded={handleTemplateLoaded}
            />
          )}
        </main>
      </div>

      {/* Alt durum çubuğu */}
      <EditorStatusBar editor={editor} />
    </div>
  )
}

export default DocumentEditor
