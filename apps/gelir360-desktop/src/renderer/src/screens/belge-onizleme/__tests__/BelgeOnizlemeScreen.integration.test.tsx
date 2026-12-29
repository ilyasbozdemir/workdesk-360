import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { APP_ROUTES } from '@renderer/constants/routeConstants'
import { AlertDialogProvider } from '../../../components/ui/AlertDialogProvider'
import { overlayManager } from '../../../services/overlay/overlayManager'
import { useGlobalDocumentPreviewStore } from '../../../store/globalDocumentPreviewStore'
import { useTabStore } from '../../../store/tabStore'
import { useWorkspaceStore } from '../../../store/workspaceStore'
import { BelgeOnizlemeScreen } from '../index.screen'

const capturedHostActions: {
  onClose?: () => void
  onCloseTab?: (tabId: string) => void
  onSwitchTab?: (tabId: string) => void
} = {}

vi.mock('../../../components/layout/GlobalDocumentPreviewHost', () => ({
  GlobalDocumentPreviewHost: (props: {
    mode?: string
    urlDocId?: string | null
    onCloseOverride?: () => void
    onSwitchTabOverride?: (tabId: string) => void
    onCloseTabOverride?: (tabId: string) => void
  }) => {
    capturedHostActions.onClose = props.onCloseOverride
    capturedHostActions.onCloseTab = props.onCloseTabOverride
    capturedHostActions.onSwitchTab = props.onSwitchTabOverride
    return (
      <div data-testid="integration-inline-host" data-doc-id={props.urlDocId ?? ''}>
        <button type="button" onClick={() => props.onCloseOverride?.()}>
          Önizlemeyi Kapat
        </button>
      </div>
    )
  }
}))

describe('BelgeOnizlemeScreen entegrasyon akışı', () => {
  beforeEach(() => {
    overlayManager.forceResetLocksIfNoOverlays()
    capturedHostActions.onClose = undefined
    capturedHostActions.onCloseTab = undefined
    capturedHostActions.onSwitchTab = undefined
    useGlobalDocumentPreviewStore.setState({
      isOpen: false,
      isBalloon: false,
      tabs: [],
      activeTabId: null
    })
    useWorkspaceStore.setState({ activeDosyaId: null })
  })

  afterEach(() => {
    overlayManager.forceResetLocksIfNoOverlays()
  })

  it('URL ile açılış, balon geçişi ve dirty belge kapatma onay diyaloğu uçtan uca çalışır', async () => {
    const previewPath = `${APP_ROUTES.BELGE_ONIZLEME}?doc=harcama-talimati&id=42&title=Harcama%20Talimat%C4%B1`
    useTabStore.setState({
      tabs: [
        {
          path: APP_ROUTES.DASHBOARD,
          label: 'Ana Sayfa',
          history: [APP_ROUTES.DASHBOARD],
          currentIndex: 0
        },
        {
          path: previewPath,
          label: 'Yeni Sekme',
          history: [previewPath],
          currentIndex: 0
        }
      ],
      activeTabPath: previewPath
    })

    render(
      <AlertDialogProvider>
        <BelgeOnizlemeScreen />
      </AlertDialogProvider>
    )

    // 1. Store boşken URL üzerinden belge sekmesi açılır ve uygulama sekmesi etiketlenir
    await waitFor(() => {
      expect(screen.getByTestId('integration-inline-host')).toBeTruthy()
      const tabs = useGlobalDocumentPreviewStore.getState().tabs
      expect(tabs).toHaveLength(1)
      expect(tabs[0].documentId).toBe('harcama-talimati')
    })

    const appTab = useTabStore.getState().tabs.find((t) => t.path === previewPath)
    expect(appTab?.label).toBe('📄 Harcama Talimatı')

    // 2. Balon moduna geçildiğinde BalloonView görünür, genişletince inline moda döner
    act(() => {
      useGlobalDocumentPreviewStore.getState().setIsBalloon(true)
    })
    expect(screen.getByText('Belge Yüzen Balon Modunda Açık')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Tam Boyuta Genişlet/i }))
    expect(useGlobalDocumentPreviewStore.getState().isBalloon).toBe(false)
    expect(screen.getByTestId('integration-inline-host')).toBeTruthy()

    // 3. Aktif sekme dirty işaretlenip kapatılmak istendiğinde Radix onay diyaloğu açılır
    act(() => {
      const currentTab = useGlobalDocumentPreviewStore.getState().tabs[0]
      useGlobalDocumentPreviewStore.setState({
        tabs: [
          {
            ...currentTab,
            editorState: {
              documentId: 'doc-42',
              baseVersion: 1,
              baseData: {},
              currentData: { konu: 'Düzenlendi' },
              dirtyFields: ['konu'],
              dirtyPatch: { konu: 'Düzenlendi' },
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
          }
        ]
      })
    })

    fireEvent.click(screen.getByRole('button', { name: 'Önizlemeyi Kapat' }))
    await waitFor(() => {
      expect(screen.getByText('Kaydedilmemiş Değişiklikler')).toBeTruthy()
    })

    // Vazgeç seçilirse belge ve sekme açık kalır
    fireEvent.click(screen.getByRole('button', { name: 'Vazgeç' }))
    await waitFor(() => {
      expect(screen.queryByText('Kaydedilmemiş Değişiklikler')).toBeNull()
    })
    expect(useGlobalDocumentPreviewStore.getState().tabs).toHaveLength(1)

    // Tekrar kapatıp onaylayınca belge ve üst uygulama sekmesi kapanır
    fireEvent.click(screen.getByRole('button', { name: 'Önizlemeyi Kapat' }))
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Önizlemeyi Kapat' })).toBeTruthy()
    })
    const dialogConfirmButtons = screen.getAllByRole('button', { name: 'Önizlemeyi Kapat' })
    fireEvent.click(dialogConfirmButtons[dialogConfirmButtons.length - 1])

    await waitFor(() => {
      expect(useGlobalDocumentPreviewStore.getState().isOpen).toBe(false)
      expect(useTabStore.getState().activeTabPath).toBe(APP_ROUTES.DASHBOARD)
    })
  })
})
