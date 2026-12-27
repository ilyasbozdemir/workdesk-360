import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import RotaYonetimiScreen from '../index.screen'

// Mock Workspace Store
vi.mock('@renderer/store/workspaceStore', () => ({
  useWorkspaceStore: () => ({ activeDosyaId: 101 })
}))

// Mock Settings Store
vi.mock('@renderer/store/settingsStore', () => {
  const storeData = { institutionName: 'TEST BELEDİYESİ BAŞKANLIĞI', logoLeft: null, logoRight: null }
  const fn: any = () => storeData
  fn.getState = () => storeData
  return { useSettingsStore: fn }
})

// Mock DocumentPreviewRotaSection
vi.mock('../../dosya/components/DocumentPreviewModalV3/components/DocumentPreviewRotaSection', () => ({
  DocumentPreviewRotaSection: (props: any) => (
    <div data-testid="mock-rota-section">
      <span>Mock Rota Section ({props.templateId})</span>
      <button
        type="button"
        onClick={() => props.setFormData((prev: any) => ({ ...prev, onaylayanPersonelAdi: 'Yeni Onaylayan' }))}
      >
        Onaylayan Değiştir
      </button>
    </div>
  )
}))

// Mock DocumentEngine and DocumentRenderer
vi.mock('@worksuite-360/document-engine', async () => {
  const actual = (await vi.importActual('@worksuite-360/document-engine')) as any
  return {
    ...actual,
    DocumentEngine: {
      ...actual.DocumentEngine,
      loadOrCreateDocument: vi.fn().mockResolvedValue({
        headerData: {
          kurumAdi: 'TEST BELEDİYESİ BAŞKANLIĞI',
          antetSatirlari: ['T.C.', 'TEST BELEDİYESİ BAŞKANLIĞI']
        },
        data: { konu: 'Örnek İş Adı', sunulacakMakamAdi: 'BAŞKANLIK MAKAMINA' }
      })
    },
    DocumentRenderer: (props: any) => (
      <div data-testid="mock-document-renderer">
        <span>Renderer Key: {props.templateKey}</span>
        <span>Onaylayan: {props.data?.onaylayanPersonelAdi || 'Yok'}</span>
        <span>Ölçek: {props.scale}</span>
      </div>
    )
  }
})

describe('RotaYonetimiScreen — Şablon Rota & Canlı Önizleme Testleri', () => {
  beforeEach(() => {
    ;(window as any).electron = {
      ipcRenderer: {
        invoke: vi.fn().mockResolvedValue({ success: true, data: [] })
      }
    }
  })

  it('1. RotaYonetimiScreen başlığı ve Rota Ayarları sekmesini varsayılan olarak render eder', async () => {
    render(<RotaYonetimiScreen />)

    expect(screen.getByText('Şablon Bazlı Belge Rota & Görevli Yönetimi')).toBeTruthy()
    expect(screen.getByText('SLOT ROTA SİSTEMİ')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Rota & Görevli Ayarları' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Canlı Belge Önizlemesi' })).toBeTruthy()

    // Varsayılan sekme Rota & Görevli Ayarları
    expect(screen.getByTestId('mock-rota-section')).toBeTruthy()
    expect(screen.queryByTestId('mock-document-renderer')).toBeNull()
  })

  it('2. Rota Ayarları ve Canlı Belge Önizlemesi sekmeleri arasında geçiş çalışır', async () => {
    render(<RotaYonetimiScreen />)

    const previewTab = screen.getByRole('tab', { name: 'Canlı Belge Önizlemesi' })
    const rotaTab = screen.getByRole('tab', { name: 'Rota & Görevli Ayarları' })

    // Önizleme sekmesine geç
    fireEvent.click(previewTab)
    const renderer = await screen.findByTestId('mock-document-renderer')
    expect(renderer).toBeTruthy()
    expect(screen.queryByTestId('mock-rota-section')).toBeNull()

    // Tekrar Rota sekmesine dön
    fireEvent.click(rotaTab)
    expect(screen.getByTestId('mock-rota-section')).toBeTruthy()
    expect(screen.queryByTestId('mock-document-renderer')).toBeNull()
  })

  it('3. Aramalı şablon select kutusu şablon listesini filtreler ve seçim yapar', async () => {
    render(<RotaYonetimiScreen />)

    const combobox = screen.getByRole('combobox', { name: 'Belge şablonu seç' })
    fireEvent.click(combobox)

    const searchInput = screen.getByPlaceholderText('Şablon ara...')
    expect(searchInput).toBeTruthy()

    fireEvent.change(searchInput, { target: { value: 'Muayene' } })
    const matches = screen.getAllByRole('option', { name: /Muayene/i })
    expect(matches.length).toBeGreaterThan(0)

    fireEvent.click(matches[0])
    expect(screen.queryByPlaceholderText('Şablon ara...')).toBeNull()
  })

  it('4. Önizleme ölçek butonları DocumentRenderer ölçeğini günceller', async () => {
    render(<RotaYonetimiScreen />)

    fireEvent.click(screen.getByRole('tab', { name: 'Canlı Belge Önizlemesi' }))
    await screen.findByTestId('mock-document-renderer')

    const scaleBtn = screen.getByText('%55')
    fireEvent.click(scaleBtn)

    await waitFor(() => {
      expect(screen.getByText(/Ölçek: 0\.55/i)).toBeTruthy()
    })
  })

  it('5. Rota editöründe yapılan değişiklikler DocumentRenderer önizleme verisine canlı aktarılır', async () => {
    const { DocumentEngine } = await import('@worksuite-360/document-engine')
    render(<RotaYonetimiScreen />)

    // Wait for initial async IPC and DocumentEngine loading effects to settle before editing form state
    await waitFor(() => {
      expect(window.electron.ipcRenderer.invoke).toHaveBeenCalled()
      expect(DocumentEngine.loadOrCreateDocument).toHaveBeenCalled()
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25))
    })

    const changeBtn = screen.getByText('Onaylayan Değiştir')
    fireEvent.click(changeBtn)

    fireEvent.click(screen.getByRole('tab', { name: 'Canlı Belge Önizlemesi' }))
    await screen.findByTestId('mock-document-renderer')

    await waitFor(() => {
      expect(screen.getByText('Onaylayan: Yeni Onaylayan')).toBeTruthy()
    })
  })
})
