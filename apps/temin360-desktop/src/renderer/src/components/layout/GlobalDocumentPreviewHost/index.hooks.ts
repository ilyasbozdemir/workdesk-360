import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  DocumentPreviewVersion,
  PREVIEW_VERSION_EVENT,
  getStoredDocumentPreviewVersion,
  parseDocumentPreviewVersion,
  setStoredDocumentPreviewVersion
} from '../../../constants/documentPreviewVersion'
import {
  type DocumentPreviewTab,
  type DocumentSource,
  useGlobalDocumentPreviewStore
} from '../../../store/globalDocumentPreviewStore'
import {
  resolveHostActiveTab,
  resolveHostEffectiveSource,
  shouldHideBalloonHost
} from './index.utils'

export interface UseGlobalDocumentPreviewHostParams {
  mode: 'balloon' | 'inline'
  urlDocId: string | null
  urlVersion: string | null
  onCloseOverride?: () => void
  onSwitchTabOverride?: (tabId: string) => void
  onCloseTabOverride?: (tabId: string) => void
}

export interface UseGlobalDocumentPreviewHostResult {
  hidden: boolean
  effectiveVersion: DocumentPreviewVersion
  activeTab: DocumentPreviewTab | null
  effectiveSource: DocumentSource | undefined
  tabs: DocumentPreviewTab[]
  activeTabId: string | null
  isOpen: boolean
  handleChangePreviewVersion: (next: DocumentPreviewVersion) => void
  handleClose: () => void
  handleSwitchTab: (tabId: string) => void
  handleCloseTab: (tabId: string) => void
  handleToggleBalloon: () => void
  openDocument: ReturnType<typeof useGlobalDocumentPreviewStore.getState>['openDocument']
}

export function useGlobalDocumentPreviewHost({
  mode,
  urlDocId,
  urlVersion,
  onCloseOverride,
  onSwitchTabOverride,
  onCloseTabOverride
}: UseGlobalDocumentPreviewHostParams): UseGlobalDocumentPreviewHostResult {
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

  const hidden = shouldHideBalloonHost(mode, isOpen, tabs.length, isBalloon)
  const effectiveVersion = parseDocumentPreviewVersion(urlVersion) ?? previewVersion

  const activeTab = useMemo(
    () => resolveHostActiveTab(tabs, activeTabId, urlDocId),
    [tabs, activeTabId, urlDocId]
  )

  const effectiveSource = useMemo(() => resolveHostEffectiveSource(activeTab), [activeTab])

  const handleChangePreviewVersion = useCallback((next: DocumentPreviewVersion): void => {
    setPreviewVersion(next)
    setStoredDocumentPreviewVersion(next)
  }, [])

  const handleClose = onCloseOverride ?? closeDocument
  const handleSwitchTab = onSwitchTabOverride ?? switchTab
  const handleCloseTab = onCloseTabOverride ?? closeTab

  const handleToggleBalloon = useCallback((): void => {
    setIsBalloon(mode !== 'balloon')
  }, [mode, setIsBalloon])

  return {
    hidden,
    effectiveVersion,
    activeTab,
    effectiveSource,
    tabs,
    activeTabId,
    isOpen,
    handleChangePreviewVersion,
    handleClose,
    handleSwitchTab,
    handleCloseTab,
    handleToggleBalloon,
    openDocument
  }
}
