// @vitest-environment jsdom
import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BkmybsMaliYonetimScreen from '../index.screen'

const mockLoadOverview = vi.fn()
const mockListDosyaFaturalar = vi.fn()
const mockNavigate = vi.fn()
const mockAddTab = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  useRouterState: () => ({ location: { search: '' } }),
  useNavigate: () => mockNavigate
}))

vi.mock('@renderer/services/procurement/procurementClient', () => ({
  getProcurementClient: () => ({
    loadMaliYonetimOverview: mockLoadOverview,
    listMaliYonetimDosyaFaturalar: mockListDosyaFaturalar,
    saveMaliYonetimFatura: vi.fn(),
    toggleMaliYonetimFaturaDurum: vi.fn(),
    deleteMaliYonetimFatura: vi.fn(),
    toggleMaliYonetimSozlesme: vi.fn(),
    toggleMaliYonetimDosyaLock: vi.fn()
  })
}))

vi.mock('@renderer/store/tabStore', () => ({
  useTabStore: () => ({ addTab: mockAddTab })
}))

vi.mock('@renderer/store/settingsStore', () => ({
  useSettingsStore: () => ({ institutionName: 'Test Kurumu' })
}))

vi.mock('@renderer/store/workspaceStore', () => ({
  useWorkspaceStore: Object.assign(
    (selector: (s: { activeDosyaId: number | null }) => unknown) =>
      selector({ activeDosyaId: null }),
    {
      getState: () => ({
        activeDosyaId: null,
        setActiveDosyaId: vi.fn()
      })
    }
  )
}))

vi.mock('@renderer/store/globalDocumentPreviewStore', () => ({
  useGlobalDocumentPreviewStore: {
    getState: () => ({ openDocument: vi.fn() })
  }
}))

vi.mock('@renderer/screens/system/MevzuatScreen', () => ({
  MevzuatScreen: () => <div data-testid="mevzuat-embed">Mevzuat</div>
}))

vi.mock('../components/tabs/DosyalarVeFaturalariTab', () => ({
  DosyalarVeFaturalariTab: () => <div data-testid="dosyalar-tab">Dosyalar Tab</div>
}))

describe('BkmybsMaliYonetimScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    ;(window as unknown as { electron?: unknown }).electron = {
      ipcRenderer: { invoke: vi.fn() }
    }
  })

  it('loads overview data via procurement IPC and renders default tab', async () => {
    mockLoadOverview.mockResolvedValue({
      success: true,
      data: {
        dosyalar: [
          {
            id: 1,
            temin_no: '2026/DT-001',
            konu: 'Kırtasiye Alımı',
            yaklasik_maliyet: 50000,
            net_odenen: 48000,
            odenek_kalemi: '03.2.1.01',
            kurumsal_kod: '46.06.01.05',
            fonksiyonel_kod: '01.3.1.00',
            finansman_kodu: '5',
            birim: 'Destek Hizmetleri',
            status: 'tamamlandi',
            durum_asama_id: 4,
            sozlesme_yapilacak_mi: 0,
            tur: 'mal',
            butce_yili: 2026,
            tarih: '2026-03-01'
          }
        ],
        snapshots: [],
        tanimOdenekler: [
          {
            id: 10,
            kurumsal_kod: '46.06.01.05',
            butce_kodu: '03.2.1.01',
            butce_kalemi: 'Kırtasiye ve Büro Malzemesi Alımları',
            butce_yili: 2026,
            yillik_odenek: 200000
          }
        ],
        kazananFirmalar: [
          {
            dosya_id: 1,
            unvan: 'Örnek Kırtasiye A.Ş.',
            vergi_no: '1234567890'
          }
        ]
      }
    })

    render(<BkmybsMaliYonetimScreen />)

    await waitFor(() => {
      expect(mockLoadOverview).toHaveBeenCalledTimes(1)
    })

    expect(await screen.findByText(/Kırtasiye ve Büro Malzemesi Alımları/i)).toBeTruthy()
  })

  it('handles empty overview response gracefully and switches tabs', async () => {
    mockLoadOverview.mockResolvedValue({
      success: true,
      data: {
        dosyalar: [],
        snapshots: [],
        tanimOdenekler: [],
        kazananFirmalar: []
      }
    })

    render(<BkmybsMaliYonetimScreen />)

    await waitFor(() => {
      expect(mockLoadOverview).toHaveBeenCalledTimes(1)
    })

    const dosyalarTabBtn = screen.getByRole('button', { name: /Dosyalar & Faturalar/i })
    fireEvent.click(dosyalarTabBtn)

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith({ to: '/bkmybs-mali-yonetim?tab=dosyalar' })
    })
    expect(screen.getByTestId('dosyalar-tab')).toBeTruthy()
  })
})
