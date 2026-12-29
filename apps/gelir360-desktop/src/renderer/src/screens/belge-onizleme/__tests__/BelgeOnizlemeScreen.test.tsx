import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BelgeOnizlemeScreen } from '../index.screen'
import * as hooks from '../index.hooks'

const mockHostSpy = vi.fn()

vi.mock('../../../components/layout/GlobalDocumentPreviewHost', () => ({
  GlobalDocumentPreviewHost: (props: Record<string, unknown>) => {
    mockHostSpy(props)
    return (
      <div
        data-testid="mock-global-preview-host"
        data-mode={String(props.mode)}
        data-doc-id={String(props.urlDocId ?? '')}
        data-version-switcher={String(props.showVersionSwitcher)}
      />
    )
  }
}))

describe('BelgeOnizlemeScreen', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    mockHostSpy.mockClear()
  })

  it('isBalloon true iken BalloonView gösterir ve Tam Boyuta Genişlet tıklamasında expandFromBalloon çağırır', () => {
    const expandFromBalloon = vi.fn()
    vi.spyOn(hooks, 'useBelgeOnizlemeScreen').mockReturnValue({
      isBalloon: true,
      activeTab: {
        tabId: 't1',
        documentId: 'onay-belgesi',
        documentTitle: 'Harcama Onay Belgesi',
        dosyaId: 12
      },
      urlDocId: 'onay-belgesi',
      urlDosyaId: 12,
      urlSource: { kind: 'dosya', dosyaId: 12 },
      urlVersion: null,
      expandFromBalloon,
      handleClose: vi.fn().mockResolvedValue(undefined),
      handleSwitchTab: vi.fn(),
      handleCloseInnerTab: vi.fn().mockResolvedValue(undefined)
    })

    render(<BelgeOnizlemeScreen />)

    expect(screen.getByText('Belge Yüzen Balon Modunda Açık')).toBeTruthy()
    expect(screen.getByText(/Harcama Onay Belgesi/)).toBeTruthy()
    expect(screen.queryByTestId('mock-global-preview-host')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Tam Boyuta Genişlet/i }))
    expect(expandFromBalloon).toHaveBeenCalledTimes(1)
  })

  it('isBalloon false iken InlineView üzerinden GlobalDocumentPreviewHost bileşenini inline modda render eder', () => {
    const handleClose = vi.fn().mockResolvedValue(undefined)
    const handleSwitchTab = vi.fn()
    const handleCloseInnerTab = vi.fn().mockResolvedValue(undefined)

    vi.spyOn(hooks, 'useBelgeOnizlemeScreen').mockReturnValue({
      isBalloon: false,
      activeTab: null,
      urlDocId: 'ihtiyac-listesi',
      urlDosyaId: 44,
      urlSource: { kind: 'dosya', dosyaId: 44 },
      urlVersion: 'v4',
      expandFromBalloon: vi.fn(),
      handleClose,
      handleSwitchTab,
      handleCloseInnerTab
    })

    render(<BelgeOnizlemeScreen />)

    const host = screen.getByTestId('mock-global-preview-host')
    expect(host.getAttribute('data-mode')).toBe('inline')
    expect(host.getAttribute('data-doc-id')).toBe('ihtiyac-listesi')
    expect(host.getAttribute('data-version-switcher')).toBe('true')
    expect(mockHostSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'inline',
        urlDocId: 'ihtiyac-listesi',
        urlDosyaId: 44,
        urlVersion: 'v4',
        onCloseOverride: handleClose,
        onSwitchTabOverride: handleSwitchTab,
        onCloseTabOverride: handleCloseInnerTab,
        showVersionSwitcher: true
      })
    )
  })
})
