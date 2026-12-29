import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DocumentPreviewVersion,
  PREVIEW_VERSION_STORAGE_KEY
} from '../../../../constants/documentPreviewVersion'
import { useGlobalDocumentPreviewStore } from '../../../../store/globalDocumentPreviewStore'
import { GlobalDocumentPreviewHost } from '../index'

vi.mock('../../../../screens/dosya/components/DocumentPreviewModalV3/index.screen', () => ({
  DocumentPreviewModalV3: (props: Record<string, unknown>) => (
    <div data-testid="modal-v3" data-doc-id={String(props.documentId ?? '')} />
  )
}))

vi.mock('../../../../screens/dosya/components/DocumentPreviewModalV3Sandbox', () => ({
  DocumentPreviewModalV3Sandbox: (props: Record<string, unknown>) => (
    <div data-testid="modal-v3-sandbox" data-doc-id={String(props.documentId ?? '')} />
  )
}))

vi.mock('../../../../screens/dosya/components/DocumentEditor', () => ({
  DocumentEditor: (props: Record<string, unknown>) => (
    <div
      data-testid="modal-v4-editor"
      data-doc-id={String(props.documentId ?? '')}
      data-dosya-id={String(props.dosyaId ?? '')}
    />
  )
}))

vi.mock('../../../../screens/dosya/components/DocumentPreviewModalV4Sandbox/index.screen', () => ({
  DocumentPreviewModalV4Sandbox: (props: Record<string, unknown>) => (
    <div data-testid="modal-v4-sandbox" data-doc-id={String(props.documentId ?? '')} />
  )
}))

vi.mock('../../../../screens/dosya/components/DocumentPreviewModalV5Sandbox/index.screen', () => ({
  DocumentPreviewModalV5Sandbox: (props: Record<string, unknown>) => (
    <div data-testid="modal-v5-sandbox" data-doc-id={String(props.documentId ?? '')} />
  )
}))

describe('GlobalDocumentPreviewHost', () => {
  beforeEach(() => {
    localStorage.removeItem(PREVIEW_VERSION_STORAGE_KEY)
    useGlobalDocumentPreviewStore.setState({
      isOpen: false,
      isBalloon: false,
      tabs: [],
      activeTabId: null
    })
  })

  it('balloon modunda kapalıyken null döner, inline modunda sekme yokken EmptyPreviewState gösterir', () => {
    const { container, rerender } = render(<GlobalDocumentPreviewHost mode="balloon" />)
    expect(container.firstChild).toBeNull()

    rerender(<GlobalDocumentPreviewHost mode="inline" />)
    expect(screen.getByText('Açık belge bulunamadı.')).toBeTruthy()
  })

  it('aktif sekmede V4 (DocumentEditor) render eder ve version switcher ile sürümler arası geçiş yapar', () => {
    useGlobalDocumentPreviewStore.setState({
      isOpen: true,
      isBalloon: false,
      activeTabId: 'tab-1',
      tabs: [
        {
          tabId: 'tab-1',
          documentId: 'harcama-talimati',
          dosyaId: 88
        }
      ]
    })

    render(<GlobalDocumentPreviewHost mode="inline" showVersionSwitcher={true} />)

    const v4Editor = screen.getByTestId('modal-v4-editor')
    expect(v4Editor.getAttribute('data-doc-id')).toBe('harcama-talimati')
    expect(v4Editor.getAttribute('data-dosya-id')).toBe('88')

    fireEvent.click(screen.getByRole('button', { name: /V3 - Mevcut Sürüm/i }))
    expect(screen.getByTestId('modal-v3').getAttribute('data-doc-id')).toBe('harcama-talimati')
    expect(localStorage.getItem(PREVIEW_VERSION_STORAGE_KEY)).toBe(DocumentPreviewVersion.V3)

    fireEvent.click(screen.getByRole('button', { name: /V4 Sandbox/i }))
    expect(screen.getByTestId('modal-v4-sandbox')).toBeTruthy()
    expect(localStorage.getItem(PREVIEW_VERSION_STORAGE_KEY)).toBe(
      DocumentPreviewVersion.V4_SANDBOX
    )

    fireEvent.click(screen.getByRole('button', { name: /V5 Sandbox/i }))
    expect(screen.getByTestId('modal-v5-sandbox')).toBeTruthy()
    expect(localStorage.getItem(PREVIEW_VERSION_STORAGE_KEY)).toBe(
      DocumentPreviewVersion.V5_SANDBOX
    )
  })
})
