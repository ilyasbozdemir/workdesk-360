// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { EditorToolbar } from '../components/EditorToolbar'
import type { DocumentEditorState } from '../types/editor.types'
import { OFFICIAL_PAGE_MARGINS } from '../utils/pageMargins'

function createMockEditorState(overrides?: Partial<DocumentEditorState>): DocumentEditorState {
  return {
    editor: null,
    document: {
      documentId: 'ihtiyac-listesi',
      dosyaId: 275,
      readOnly: false
    },
    page: {
      currentPage: 1,
      totalPages: 1,
      zoom: 100,
      margins: { ...OFFICIAL_PAGE_MARGINS }
    },
    formatting: {
      toggleBold: vi.fn(),
      toggleItalic: vi.fn(),
      toggleUnderline: vi.fn(),
      toggleStrike: vi.fn(),
      toggleBulletList: vi.fn(),
      toggleOrderedList: vi.fn(),
      toggleBlockquote: vi.fn(),
      setParagraph: vi.fn(),
      setHeading: vi.fn(),
      clearFormatting: vi.fn(),
      insertTable: vi.fn(),
      addTableRowAfter: vi.fn(),
      deleteTableRow: vi.fn(),
      addTableColumnAfter: vi.fn(),
      deleteTableColumn: vi.fn(),
      deleteTable: vi.fn(),
      insertHorizontalRule: vi.fn(),
      setTextAlign: vi.fn(),
      undo: vi.fn(),
      redo: vi.fn()
    },
    pageActions: {
      setZoom: vi.fn(),
      goToPage: vi.fn(),
      setMargins: vi.fn(),
      setMarginSide: vi.fn(),
      applyMarginPreset: vi.fn()
    },
    saveActions: {
      save: vi.fn(async () => undefined),
      isDirty: false,
      saveStatus: 'idle',
      lastSavedAt: null,
      error: null
    },
    isReady: true,
    ...overrides
  }
}

describe('EditorToolbar (Excel Ribbon)', () => {
  it('varsayılan olarak Giriş sekmesini ve tüm Excel şerit sekmelerini gösterir', () => {
    const state = createMockEditorState()
    render(<EditorToolbar editor={state} />)

    expect(screen.getByRole('tab', { name: 'Dosya' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Giriş' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: 'Ekle' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Sayfa Düzeni' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Görünüm' })).toBeTruthy()

    expect(screen.getByText('Yazı Tipi & Stil')).toBeTruthy()
    expect(screen.getByText('Hizalama')).toBeTruthy()
  })

  it('Sayfa Düzeni ve Görünüm sekmelerinde kenar boşluğu ve zoom işlemlerini tetikler', () => {
    const state = createMockEditorState()
    const onChangeOrientation = vi.fn()

    render(
      <EditorToolbar
        editor={state}
        bridge={{
          docTitle: 'İhtiyaç Listesi',
          orientation: 'portrait',
          onChangeOrientation
        }}
      />
    )

    fireEvent.click(screen.getByRole('tab', { name: 'Sayfa Düzeni' }))
    fireEvent.click(screen.getByText('Dar (10 mm)'))
    expect(state.pageActions.applyMarginPreset).toHaveBeenCalledWith('dar')

    fireEvent.click(screen.getByText('Yatay'))
    expect(onChangeOrientation).toHaveBeenCalledWith('landscape')

    fireEvent.click(screen.getByRole('tab', { name: 'Görünüm' }))
    fireEvent.click(screen.getByText('%125'))
    expect(state.pageActions.setZoom).toHaveBeenCalledWith(125)
  })

  it('Dosya sekmesinde dışa aktarma ve kaydetme köprüsünü çalıştırır ve şerit daraltılabilir', () => {
    const state = createMockEditorState()
    const onSave = vi.fn(async () => undefined)
    const onExportPdf = vi.fn(async () => undefined)

    render(
      <EditorToolbar
        editor={state}
        bridge={{
          isDirty: true,
          onSave,
          onExportPdf
        }}
      />
    )

    fireEvent.click(screen.getByRole('tab', { name: 'Dosya' }))
    fireEvent.click(screen.getByText('PDF İndir'))
    expect(onExportPdf).toHaveBeenCalledTimes(1)

    // Üst sağ Kaydet butonu bridge.isDirty aktifken bridge.onSave çağırır
    const saveButtons = screen.getAllByText('Kaydet')
    fireEvent.click(saveButtons[0])
    expect(onSave).toHaveBeenCalledTimes(1)

    // Şeridi daralt ve tekrar sekme tıklamasıyla aç
    fireEvent.click(screen.getByLabelText('Şeridi daralt'))
    expect(screen.queryByRole('tabpanel')).toBeNull()

    fireEvent.click(screen.getByRole('tab', { name: 'Dosya' }))
    expect(screen.getByRole('tabpanel')).toBeTruthy()
  })
})
