import { useCallback, useEffect, useMemo } from 'react'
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
  const {
    tabs,
    activeTabId,
    isBalloon,
    setIsBalloon,
    switchTab,
    closeTab,
    openDocument,
    closeDocument
  } = useGlobalDocumentPreviewStore()
  const { activeTabPath, closeTab: closeAppTab } = useTabStore()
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
    if (tabs.length === 0 && urlDocId) {
      openDocument({
        documentId: urlDocId,
        dosyaId: urlDosyaId,
        raporId: urlRaporId,
        source: urlSource,
        documentTitle: urlTitle
      })
    }
  }, [tabs.length, urlDocId, urlDosyaId, urlRaporId, urlSource, urlTitle, openDocument])

  const activeTab = useMemo(
    () => resolveActivePreviewTab(tabs, activeTabId, urlDocId),
    [tabs, activeTabId, urlDocId]
  )

  useEffect(() => {
    syncBelgeOnizlemeTabLabel(activeTabPath, activeTab)
  }, [activeTab, activeTabPath])

  const handleSwitchTab = useCallback(
    (tabId: string): void => {
      switchTab(tabId)
      const target = tabs.find((t) => t.tabId === tabId)
      syncBelgeOnizlemeTabLabel(activeTabPath, target)
    },
    [switchTab, tabs, activeTabPath]
  )

  const handleCloseInnerTab = useCallback(
    async (tabId: string): Promise<void> => {
      const targetTab = tabs.find((t) => t.tabId === tabId)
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
      const isLastTab = tabs.length <= 1
      closeTab(tabId)
      if (isLastTab) {
        closeBelgeOnizlemeAppTab(activeTabPath, closeAppTab)
      }
    },
    [tabs, closeTab, activeTabPath, closeAppTab]
  )

  const handleClose = useCallback(async (): Promise<void> => {
    if (tabs.some((t) => t.editorState?.isDirty)) {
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
  }, [tabs, closeDocument, activeTabPath, closeAppTab])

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
