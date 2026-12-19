import React, { useEffect, useState } from 'react'
import { useGlobalDocumentPreviewStore } from '../../store/globalDocumentPreviewStore'
import { DocumentPreviewModalV3 } from '../../screens/dosya/components/DocumentPreviewModalV3'
import { DocumentPreviewModalV3Sandbox } from '../../screens/dosya/components/DocumentPreviewModalV3Sandbox'
import { DocumentPreviewModalV4 } from '../../screens/dosya/components/DocumentPreviewModalV4'
import { DocumentPreviewModalV4Sandbox } from '../../screens/dosya/components/DocumentPreviewModalV4Sandbox'
import type { DocumentSource } from '../../screens/dosya/components/DocumentPreviewModalV3/types'
import {
  DocumentPreviewVersion,
  PREVIEW_VERSION_EVENT,
  getStoredDocumentPreviewVersion,
  parseDocumentPreviewVersion,
  setStoredDocumentPreviewVersion
} from '../../constants/documentPreviewVersion'

const PREVIEW_MODAL_BY_VERSION = {
  [DocumentPreviewVersion.V3]: DocumentPreviewModalV3,
  [DocumentPreviewVersion.V3_SANDBOX]: DocumentPreviewModalV3Sandbox,
  [DocumentPreviewVersion.V4]: DocumentPreviewModalV4,
  [DocumentPreviewVersion.V4_SANDBOX]: DocumentPreviewModalV4Sandbox
} as const

export interface GlobalDocumentPreviewHostProps {
  /** 'balloon': screenwrapper içinde yüzen balon modu; 'inline': BelgeOnizlemeScreen içi tam ekran modu */
  mode?: 'balloon' | 'inline'
  urlDocId?: string | null
  urlDosyaId?: number | null
  urlSource?: DocumentSource
  urlVersion?: string | null
  onCloseOverride?: () => void
  onSwitchTabOverride?: (tabId: string) => void
  onCloseTabOverride?: (tabId: string) => void
  showVersionSwitcher?: boolean
}

export function GlobalDocumentPreviewHost({
  mode = 'balloon',
  urlDocId = null,
  urlDosyaId = null,
  urlSource,
  urlVersion = null,
  onCloseOverride,
  onSwitchTabOverride,
  onCloseTabOverride,
  showVersionSwitcher = false
}: GlobalDocumentPreviewHostProps): React.JSX.Element | null {
  const [previewVersion, setPreviewVersion] = useState<DocumentPreviewVersion>(
    getStoredDocumentPreviewVersion
  )

  useEffect(() => {
    const onVersionChange = (event: Event): void => {
      const detail = (event as CustomEvent<string>).detail
      const parsed = parseDocumentPreviewVersion(detail)
      if (parsed) {
        setPreviewVersion(parsed)
      }
    }
    window.addEventListener(PREVIEW_VERSION_EVENT, onVersionChange)
    return () => {
      window.removeEventListener(PREVIEW_VERSION_EVENT, onVersionChange)
    }
  }, [])

  const {
    isOpen,
    isBalloon,
    setIsBalloon,
    tabs,
    activeTabId,
    switchTab,
    closeTab,
    openDocument,
    closeDocument
  } = useGlobalDocumentPreviewStore()

  // Balon modu (screenwrapper): yalnızca balon açıkken ve en az bir sekme varken render et
  if (mode === 'balloon' && (!isOpen || tabs.length === 0 || !isBalloon)) {
    return null
  }

  const effectiveVersion = parseDocumentPreviewVersion(urlVersion) ?? previewVersion
  const ActiveDocumentPreviewModal = PREVIEW_MODAL_BY_VERSION[effectiveVersion]

  const handleChangePreviewVersion = (next: DocumentPreviewVersion): void => {
    setPreviewVersion(next)
    setStoredDocumentPreviewVersion(next)
  }

  const versionSwitcher = showVersionSwitcher ? (
    <div className="fixed bottom-11 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-1 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-md p-0.5 text-[11px] font-semibold opacity-90 hover:opacity-100 transition-opacity">
      <button
        type="button"
        onClick={() => handleChangePreviewVersion(DocumentPreviewVersion.V3)}
        className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
          effectiveVersion === DocumentPreviewVersion.V3
            ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        V3
      </button>
      <button
        type="button"
        title="GEÇİCİ SANDBOX: Testler sonrasında silinecek (V3 kopyası)"
        onClick={() => handleChangePreviewVersion(DocumentPreviewVersion.V3_SANDBOX)}
        className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
          effectiveVersion === DocumentPreviewVersion.V3_SANDBOX
            ? 'bg-amber-600 text-white'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        V3 Sandbox · Geçici
      </button>
      <button
        type="button"
        onClick={() => handleChangePreviewVersion(DocumentPreviewVersion.V4)}
        className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
          effectiveVersion === DocumentPreviewVersion.V4
            ? 'bg-indigo-600 text-white'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        V4 (YENİ)
      </button>
      <button
        type="button"
        title="GEÇİCİ SANDBOX: Testler sonrasında silinecek (V4 kopyası)"
        onClick={() => handleChangePreviewVersion(DocumentPreviewVersion.V4_SANDBOX)}
        className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-colors ${
          effectiveVersion === DocumentPreviewVersion.V4_SANDBOX
            ? 'bg-emerald-600 text-white'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
      >
        V4 Sandbox · Geçici
      </button>
    </div>
  ) : null

  const activeTab =
    (activeTabId ? tabs.find((t) => t.tabId === activeTabId) : undefined) ||
    (urlDocId ? tabs.find((t) => t.documentId === urlDocId) : undefined) ||
    tabs[0] ||
    null

  const handleClose = onCloseOverride ?? closeDocument
  const handleSwitchTab = onSwitchTabOverride ?? switchTab
  const handleCloseTab = onCloseTabOverride ?? closeTab
  const handleToggleBalloon = (): void => {
    setIsBalloon(mode !== 'balloon')
  }

  if (!activeTab) {
    if (mode === 'inline' && urlDocId) {
      return (
        <>
          <ActiveDocumentPreviewModal
            isOpen={true}
            documentId={urlDocId}
            dosyaId={urlDosyaId}
            source={urlSource}
            isModal={false}
            onClose={handleClose}
            tabs={tabs}
            activeTabId={activeTabId}
            onSwitchTab={handleSwitchTab}
            onCloseTab={handleCloseTab}
            onAddTab={openDocument}
            isBalloon={false}
            onToggleBalloon={handleToggleBalloon}
          />
          {versionSwitcher}
        </>
      )
    }
    if (mode === 'inline') {
      return (
        <div className="h-full w-full flex items-center justify-center bg-slate-50 dark:bg-slate-900 text-slate-500 text-sm">
          Açık belge bulunamadı.
        </div>
      )
    }
    return null
  }

  const effectiveSource: DocumentSource | undefined =
    activeTab.source ||
    (activeTab.raporId
      ? { kind: 'ihtiyacRaporu', raporId: activeTab.raporId }
      : activeTab.dosyaId
        ? { kind: 'dosya', dosyaId: activeTab.dosyaId }
        : undefined)

  return (
    <>
      <ActiveDocumentPreviewModal
        key={`${activeTab.tabId}::${activeTab.dosyaId ?? 'none'}`}
        isOpen={mode === 'inline' ? true : isOpen}
        documentId={activeTab.documentId}
        persistentDocumentId={activeTab.persistentDocumentId}
        scopeType={activeTab.scopeType}
        scopeId={activeTab.scopeId}
        scopeKey={activeTab.scopeKey}
        allowDuplicateCopy={activeTab.allowDuplicateCopy}
        copyId={activeTab.copyId}
        dosyaId={activeTab.dosyaId}
        source={effectiveSource}
        initialTemplateId={activeTab.initialTemplateId || activeTab.documentId}
        currentStage={activeTab.stage || undefined}
        invitedFirms={activeTab.invitedFirms}
        selectedFirma={activeTab.selectedFirma}
        initialData={activeTab.initialData || undefined}
        onClose={handleClose}
        isModal={false}
        tabs={tabs}
        activeTabId={activeTab.tabId}
        onSwitchTab={handleSwitchTab}
        onCloseTab={handleCloseTab}
        onAddTab={openDocument}
        isBalloon={mode === 'balloon'}
        onToggleBalloon={handleToggleBalloon}
      />
      {versionSwitcher}
    </>
  )
}
