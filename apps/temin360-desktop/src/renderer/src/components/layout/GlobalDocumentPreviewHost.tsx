import React, { useEffect, useState } from 'react'
import { useGlobalDocumentPreviewStore } from '../../store/globalDocumentPreviewStore'
import { DocumentPreviewModalV3 } from '../../screens/dosya/components/DocumentPreviewModalV3'
import { DocumentPreviewModalV3Sandbox } from '../../screens/dosya/components/DocumentPreviewModalV3Sandbox'
import { DocumentPreviewModalV4 } from '../../screens/dosya/components/DocumentPreviewModalV4'
import type { DocumentSource } from '../../screens/dosya/components/DocumentPreviewModalV3/types'
import {
  DocumentPreviewVersion,
  PREVIEW_VERSION_EVENT,
  getStoredDocumentPreviewVersion,
  parseDocumentPreviewVersion
} from '../../constants/documentPreviewVersion'

const PREVIEW_MODAL_BY_VERSION = {
  [DocumentPreviewVersion.V3]: DocumentPreviewModalV3,
  [DocumentPreviewVersion.V3_SANDBOX]: DocumentPreviewModalV3Sandbox,
  [DocumentPreviewVersion.V4]: DocumentPreviewModalV4
} as const

export function GlobalDocumentPreviewHost(): React.JSX.Element | null {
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

  const ActiveDocumentPreviewModal = PREVIEW_MODAL_BY_VERSION[previewVersion]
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

  // Belge önizleme çalışma alanı sekmesinde (BelgeOnizlemeScreen) sunulduğundan,
  // global host yalnızca yüzen balon (isBalloon) modunda görünür.
  if (!isOpen || tabs.length === 0 || !isBalloon) return null

  const activeTab = tabs.find((t) => t.tabId === activeTabId) || tabs[0]
  if (!activeTab) return null

  const effectiveSource: DocumentSource | undefined =
    activeTab.source ||
    (activeTab.raporId
      ? { kind: 'ihtiyacRaporu', raporId: activeTab.raporId }
      : activeTab.dosyaId
        ? { kind: 'dosya', dosyaId: activeTab.dosyaId }
        : undefined)

  return (
    <ActiveDocumentPreviewModal
      key={`${activeTab.tabId}::${activeTab.dosyaId ?? 'none'}`}
      isOpen={isOpen}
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
      onClose={closeDocument}
      isModal={false}
      tabs={tabs}
      activeTabId={activeTab.tabId}
      onSwitchTab={switchTab}
      onCloseTab={closeTab}
      onAddTab={openDocument}
      isBalloon={true}
      onToggleBalloon={() => setIsBalloon(false)}
    />
  )
}
