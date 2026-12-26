import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  type DocumentPreviewTab,
  type DocumentSource,
  useGlobalDocumentPreviewStore
} from '../../store/globalDocumentPreviewStore'
import { useTabStore } from '../../store/tabStore'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { dialogs } from '../../components/ui/alertDialogContext'
import {
  buildBelgeOnizlemeSource,
  closeBelgeOnizlemeAppTab,
  parseBelgeOnizlemeParams,
  resolveActivePreviewTab,
  syncBelgeOnizlemeTabLabel
} from './index.utils'

/** editorState ve auto-resolved persistentDocumentId'yi dışarıda bırakarak
 *  tab kimlik ve görünüm parmak izini üretir. */
function selectTabIdentityFingerprint(tabs: DocumentPreviewTab[], activeTabId: string | null): string {
  return (
    tabs
      .map(
        (t) =>
          `${t.tabId}|${t.documentId}|${t.dosyaId}|${t.documentTitle ?? ''}|${t.scopeType ?? ''}|${t.scopeId ?? ''}|${t.scopeKey ?? ''}|${t.copyId ?? ''}|${t.allowDuplicateCopy ? 1 : 0}|${t.initialTemplateId ?? ''}|${t.stage ?? ''}`
      )
      .join(',') +
    '::' +
    (activeTabId ?? '')
  )
}

export interface UseBelgeOnizlemeScreenResult {
  isBalloon: boolean
  activeTab: DocumentPreviewTab | null
  urlDocId: string | null
  urlDosyaId: number | null
  urlSource: DocumentSource | undefined
  urlVersion: string | null
  expandFromBalloon: () => void
  handleClose: () => Promise<void>
  handleSwitchTab: (tabId: string) => void
  handleCloseInnerTab: (tabId: string) => Promise<void>
}

export function useBelgeOnizlemeScreen(): UseBelgeOnizlemeScreenResult {
  // tabs'i doğrudan izleme! editorState her formData değişiminde yeni obje alır;
  // fingerprint selector sadece kimlik alanları değişince yeni değer döndürür.
  const tabIdentityFingerprint = useGlobalDocumentPreviewStore(
    (s) => selectTabIdentityFingerprint(s.tabs, s.activeTabId)
  )
  const activeTabId = useGlobalDocumentPreviewStore((s) => s.activeTabId)
  const isBalloon = useGlobalDocumentPreviewStore((s) => s.isBalloon)
  const setIsBalloon = useGlobalDocumentPreviewStore((s) => s.setIsBalloon)
  const switchTab = useGlobalDocumentPreviewStore((s) => s.switchTab)
  const closeTab = useGlobalDocumentPreviewStore((s) => s.closeTab)
  const openDocument = useGlobalDocumentPreviewStore((s) => s.openDocument)
  const closeDocument = useGlobalDocumentPreviewStore((s) => s.closeDocument)

  // tabs referansını fingerprint değişince store'dan anlık oku ve sabit tut —
  // editorState güncellemelerinde ne abonelik tetiklenir ne yeni dizi referansı gelir.
  const tabsRef = useRef<DocumentPreviewTab[]>(useGlobalDocumentPreviewStore.getState().tabs)
  const prevFingerprintRef = useRef(tabIdentityFingerprint)
  if (prevFingerprintRef.current !== tabIdentityFingerprint) {
    prevFingerprintRef.current = tabIdentityFingerprint
    tabsRef.current = useGlobalDocumentPreviewStore.getState().tabs
  }
  const stableTabs = tabsRef.current
  const activeTabPath = useTabStore((s) => s.activeTabPath)
  const closeAppTab = useTabStore((s) => s.closeTab)
  const storeActiveDosyaId = useWorkspaceStore((s) => s.activeDosyaId)

  const { urlDocId, urlDosyaId, urlRaporId, urlSourceKind, urlTitle, urlVersion } = useMemo(
    () => parseBelgeOnizlemeParams(activeTabPath, storeActiveDosyaId),
    [activeTabPath, storeActiveDosyaId]
  )

  const urlSource = useMemo(
    () => buildBelgeOnizlemeSource(urlSourceKind, urlRaporId, urlDosyaId),
    [urlSourceKind, urlRaporId, urlDosyaId]
  )

  // Store boşken URL üzerinden doğrudan açılışta belge sekmesini otomatik yükle
  useEffect(() => {
    if (stableTabs.length === 0 && urlDocId) {
      openDocument({
        documentId: urlDocId,
        dosyaId: urlDosyaId,
        raporId: urlRaporId,
        source: urlSource,
        documentTitle: urlTitle
      })
    }
  }, [stableTabs.length, urlDocId, urlDosyaId, urlRaporId, urlSource, urlTitle, openDocument])

  const activeTab = useMemo(
    () => resolveActivePreviewTab(stableTabs, activeTabId, urlDocId),
    [stableTabs, activeTabId, urlDocId]
  )

  useEffect(() => {
    syncBelgeOnizlemeTabLabel(activeTabPath, activeTab)
  }, [activeTab, activeTabPath])

  const handleSwitchTab = useCallback(
    (tabId: string): void => {
      switchTab(tabId)
      const target = stableTabs.find((t) => t.tabId === tabId)
      syncBelgeOnizlemeTabLabel(activeTabPath, target)
    },
    [switchTab, stableTabs, activeTabPath]
  )

  const handleCloseInnerTab = useCallback(
    async (tabId: string): Promise<void> => {
      // isDirty kontrolü için store'dan anlık tabs oku (render tetiklemez)
      const liveTabs = useGlobalDocumentPreviewStore.getState().tabs
      const targetTab = liveTabs.find((t) => t.tabId === tabId)
      if (targetTab?.editorState?.isDirty) {
        const confirmed = await dialogs.confirm({
          title: 'Kaydedilmemiş Değişiklikler',
          message:
            'Belgede kaydedilmemiş değişiklikler var. Sekmeyi kapatmak istediğinize emin misiniz?',
          variant: 'warning',
          confirmText: 'Sekmeyi Kapat',
          cancelText: 'Vazgeç'
        })
        if (!confirmed) return
      }
      const isLastTab = liveTabs.length <= 1
      closeTab(tabId)
      if (isLastTab) {
        closeBelgeOnizlemeAppTab(activeTabPath, closeAppTab)
      }
    },
    [closeTab, activeTabPath, closeAppTab]
  )

  const handleClose = useCallback(async (): Promise<void> => {
    // isDirty kontrolü için store'dan anlık tabs oku (render tetiklemez)
    const liveTabs = useGlobalDocumentPreviewStore.getState().tabs
    if (liveTabs.some((t) => t.editorState?.isDirty)) {
      const confirmed = await dialogs.confirm({
        title: 'Kaydedilmemiş Değişiklikler',
        message:
          'Açık belgelerde kaydedilmemiş değişiklikler var. Önizlemeyi kapatmak istediğinize emin misiniz?',
        variant: 'warning',
        confirmText: 'Önizlemeyi Kapat',
        cancelText: 'Vazgeç'
      })
      if (!confirmed) return
    }
    closeDocument()
    closeBelgeOnizlemeAppTab(activeTabPath, closeAppTab)
  }, [closeDocument, activeTabPath, closeAppTab])

  const expandFromBalloon = useCallback((): void => {
    setIsBalloon(false)
  }, [setIsBalloon])

  return {
    isBalloon,
    activeTab,
    urlDocId,
    urlDosyaId,
    urlSource,
    urlVersion,
    expandFromBalloon,
    handleClose,
    handleSwitchTab,
    handleCloseInnerTab
  }
}
