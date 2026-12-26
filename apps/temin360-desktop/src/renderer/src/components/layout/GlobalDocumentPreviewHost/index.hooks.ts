import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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

/** editorState ve auto-resolved persistentDocumentId'yi dışarıda bırakıp
 *  sekme kimliği / görünüm alanlarından parmak izi üretir. */
function selectHostFingerprint(
  tabs: DocumentPreviewTab[],
  activeTabId: string | null,
  isOpen: boolean,
  isBalloon: boolean
): string {
  return (
    tabs
      .map(
        (t) =>
          `${t.tabId}|${t.documentId}|${t.dosyaId}|${t.documentTitle ?? ''}|${t.scopeType ?? ''}|${t.scopeId ?? ''}|${t.scopeKey ?? ''}|${t.copyId ?? ''}|${t.allowDuplicateCopy ? 1 : 0}|${t.initialTemplateId ?? ''}|${t.stage ?? ''}`
      )
      .join(',') +
    `::${activeTabId}::${isOpen}::${isBalloon}`
  )
}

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

  // Selector'sız useGlobalDocumentPreviewStore() yerine granüler selector'lar.
  // tabs dizisi editorState her değiştiğinde yeni referans alır;
  // fingerprint sadece sekme kimliği/açık-kapalı durumu değişince güncellenir.
  const hostFingerprint = useGlobalDocumentPreviewStore(
    (s) => selectHostFingerprint(s.tabs, s.activeTabId, s.isOpen, s.isBalloon)
  )
  const isOpen = useGlobalDocumentPreviewStore((s) => s.isOpen)
  const isBalloon = useGlobalDocumentPreviewStore((s) => s.isBalloon)
  const setIsBalloon = useGlobalDocumentPreviewStore((s) => s.setIsBalloon)
  const activeTabId = useGlobalDocumentPreviewStore((s) => s.activeTabId)
  const switchTab = useGlobalDocumentPreviewStore((s) => s.switchTab)
  const closeTab = useGlobalDocumentPreviewStore((s) => s.closeTab)
  const openDocument = useGlobalDocumentPreviewStore((s) => s.openDocument)
  const closeDocument = useGlobalDocumentPreviewStore((s) => s.closeDocument)

  // tabs referansını fingerprint değişince store'dan anlık oku ve sabit tut —
  // editorState güncellemelerinde ne abonelik tetiklenir ne yeni dizi referansı gelir.
  const tabsRef = useRef<DocumentPreviewTab[]>(useGlobalDocumentPreviewStore.getState().tabs)
  const prevHostFingerprintRef = useRef(hostFingerprint)
  if (prevHostFingerprintRef.current !== hostFingerprint) {
    prevHostFingerprintRef.current = hostFingerprint
    tabsRef.current = useGlobalDocumentPreviewStore.getState().tabs
  }
  const tabs = tabsRef.current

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
