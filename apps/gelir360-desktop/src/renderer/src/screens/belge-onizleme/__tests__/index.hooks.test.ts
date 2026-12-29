import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { APP_ROUTES } from '@renderer/constants/routeConstants'
import { dialogs } from '../../../components/ui/alertDialogContext'
import {
  type DocumentPreviewTab,
  useGlobalDocumentPreviewStore
} from '../../../store/globalDocumentPreviewStore'
import { type TabItem, useTabStore } from '../../../store/tabStore'
import { useWorkspaceStore } from '../../../store/workspaceStore'
import { useBelgeOnizlemeScreen } from '../index.hooks'
import {
  buildBelgeOnizlemeSource,
  parseBelgeOnizlemeParams,
  resolveActivePreviewTab
} from '../index.utils'

function createSampleTab(overrides: Partial<DocumentPreviewTab> = {}): DocumentPreviewTab {
  return {
    tabId: 'tab-1',
    documentId: 'ihtiyac-listesi',
    documentTitle: 'İhtiyaç Listesi',
    dosyaId: 101,
    initialTemplateId: 'ihtiyac-listesi',
    ...overrides
  }
}

function createAppTab(path: string, label: string): TabItem {
  return { path, label, history: [path], currentIndex: 0 }
}

function resetStores(): void {
  useGlobalDocumentPreviewStore.setState({
    isOpen: false,
    isBalloon: false,
    tabs: [],
    activeTabId: null
  })
  useTabStore.setState({
    tabs: [createAppTab(APP_ROUTES.DASHBOARD, 'Ana Sayfa')],
    activeTabPath: APP_ROUTES.DASHBOARD
  })
  useWorkspaceStore.setState({ activeDosyaId: null })
}

describe('belge-onizleme helpers & useBelgeOnizlemeScreen', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    resetStores()
  })

  it('parseBelgeOnizlemeParams ve buildBelgeOnizlemeSource url/store kaynaklarını doğru çözer', () => {
    const parsedDosya = parseBelgeOnizlemeParams(
      `${APP_ROUTES.BELGE_ONIZLEME}?doc=harcama-talimati&id=55&title=Harcama%20Talimat%C4%B1&v=v4`,
      null
    )
    expect(parsedDosya).toEqual({
      urlDocId: 'harcama-talimati',
      urlDosyaId: 55,
      urlRaporId: null,
      urlSourceKind: 'dosya',
      urlTitle: 'Harcama Talimatı',
      urlVersion: 'v4'
    })
    expect(
      buildBelgeOnizlemeSource(
        parsedDosya.urlSourceKind,
        parsedDosya.urlRaporId,
        parsedDosya.urlDosyaId
      )
    ).toEqual({ kind: 'dosya', dosyaId: 55 })

    const parsedRapor = parseBelgeOnizlemeParams(
      `${APP_ROUTES.BELGE_ONIZLEME}?documentId=yaklasik-maliyet&raporId=19`,
      200
    )
    expect(parsedRapor.urlDocId).toBe('yaklasik-maliyet')
    expect(parsedRapor.urlDosyaId).toBe(200)
    expect(parsedRapor.urlSourceKind).toBe('ihtiyacRaporu')
    expect(
      buildBelgeOnizlemeSource(
        parsedRapor.urlSourceKind,
        parsedRapor.urlRaporId,
        parsedRapor.urlDosyaId
      )
    ).toEqual({ kind: 'ihtiyacRaporu', raporId: 19 })
  })

  it('resolveActivePreviewTab activeTabId, urlDocId ve ilk sekme önceliğini uygular', () => {
    const tab1 = createSampleTab({ tabId: 't1', documentId: 'ihtiyac-listesi' })
    const tab2 = createSampleTab({ tabId: 't2', documentId: 'onay-belgesi' })
    expect(resolveActivePreviewTab([tab1, tab2], 't2', 'ihtiyac-listesi')).toBe(tab2)
    expect(resolveActivePreviewTab([tab1, tab2], 'yok', 'onay-belgesi')).toBe(tab2)
    expect(resolveActivePreviewTab([tab1, tab2], null, 'bilinmeyen')).toBe(tab1)
    expect(resolveActivePreviewTab([], null, null)).toBeNull()
  })

  it('store boşken URL parametrelerinden belgeyi otomatik açar ve sekme etiketini günceller', () => {
    const previewPath = `${APP_ROUTES.BELGE_ONIZLEME}?doc=harcama-talimati&id=77&title=Harcama%20Talimat%C4%B1`
    useTabStore.setState({
      tabs: [
        createAppTab(APP_ROUTES.DASHBOARD, 'Ana Sayfa'),
        createAppTab(previewPath, 'Önizleme')
      ],
      activeTabPath: previewPath
    })

    const { result } = renderHook(() => useBelgeOnizlemeScreen())

    expect(result.current.activeTab?.documentId).toBe('harcama-talimati')
    expect(result.current.activeTab?.dosyaId).toBe(77)
    expect(useGlobalDocumentPreviewStore.getState().tabs).toHaveLength(1)

    const appTab = useTabStore.getState().tabs.find((t) => t.path === previewPath)
    expect(appTab?.label).toBe('📄 Harcama Talimatı')
  })

  it('dirty belgede handleCloseInnerTab dialogs.confirm onayı ister ve iptalde kapatmaz', async () => {
    const previewPath = `${APP_ROUTES.BELGE_ONIZLEME}?doc=ihtiyac-listesi`
    useTabStore.setState({
      tabs: [
        createAppTab(APP_ROUTES.DASHBOARD, 'Ana Sayfa'),
        createAppTab(previewPath, '📄 İhtiyaç Listesi')
      ],
      activeTabPath: previewPath
    })
    const dirtyTab = createSampleTab({
      tabId: 'tab-dirty',
      editorState: {
        documentId: 'doc-1',
        baseVersion: 1,
        baseData: {},
        currentData: { konu: 'Değişti' },
        dirtyFields: ['konu'],
        dirtyPatch: { konu: 'Değişti' },
        removedKeys: [],
        isDirty: true,
        isSaving: false,
        saveError: null,
        lastSavedAt: null,
        isLocked: false,
        conflictState: null,
        orientation: 'portrait',
        localShowLogoLeft: true,
        localShowLogoRight: false
      }
    })
    useGlobalDocumentPreviewStore.setState({
      isOpen: true,
      tabs: [dirtyTab],
      activeTabId: 'tab-dirty'
    })

    const confirmSpy = vi.spyOn(dialogs, 'confirm').mockResolvedValueOnce(false)
    const { result } = renderHook(() => useBelgeOnizlemeScreen())

    await act(async () => {
      await result.current.handleCloseInnerTab('tab-dirty')
    })

    expect(confirmSpy).toHaveBeenCalledTimes(1)
    expect(useGlobalDocumentPreviewStore.getState().tabs).toHaveLength(1)

    confirmSpy.mockResolvedValueOnce(true)
    await act(async () => {
      await result.current.handleCloseInnerTab('tab-dirty')
    })

    expect(useGlobalDocumentPreviewStore.getState().tabs).toHaveLength(0)
    expect(useTabStore.getState().activeTabPath).toBe(APP_ROUTES.DASHBOARD)
  })

  it('expandFromBalloon isBalloon bayrağını false yapar ve handleClose temiz belgeyi onaysız kapatır', async () => {
    const previewPath = `${APP_ROUTES.BELGE_ONIZLEME}?doc=ihtiyac-listesi`
    useTabStore.setState({
      tabs: [
        createAppTab(APP_ROUTES.DASHBOARD, 'Ana Sayfa'),
        createAppTab(previewPath, '📄 İhtiyaç Listesi')
      ],
      activeTabPath: previewPath
    })
    useGlobalDocumentPreviewStore.setState({
      isOpen: true,
      isBalloon: true,
      tabs: [createSampleTab({ tabId: 'tab-clean' })],
      activeTabId: 'tab-clean'
    })

    const confirmSpy = vi.spyOn(dialogs, 'confirm')
    const { result } = renderHook(() => useBelgeOnizlemeScreen())

    act(() => {
      result.current.expandFromBalloon()
    })
    expect(useGlobalDocumentPreviewStore.getState().isBalloon).toBe(false)

    await act(async () => {
      await result.current.handleClose()
    })
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(useGlobalDocumentPreviewStore.getState().isOpen).toBe(false)
    expect(useTabStore.getState().tabs).toHaveLength(1)
  })
})
