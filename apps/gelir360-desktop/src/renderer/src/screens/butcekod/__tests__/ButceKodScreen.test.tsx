import React from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ButceKodDto } from '@temin360/direct-procurement-core'
import ButceKodScreen from '../index.screen'

const mockClient = {
  listButceKodlar: vi.fn(),
  createButceKod: vi.fn(),
  updateButceKod: vi.fn(),
  deleteButceKod: vi.fn()
}

vi.mock('../../../services/procurement/procurementClient', () => ({
  getProcurementClient: () => mockClient
}))

const mockConfirm = vi.fn()
const mockAlert = vi.fn()

vi.mock('@renderer/components/ui/alertDialogContext', () => ({
  dialogs: {
    confirm: (...args: unknown[]) => mockConfirm(...args),
    alert: (...args: unknown[]) => mockAlert(...args)
  }
}))

const mockCopy = vi.fn()
vi.mock('../../../utils/copyToClipboard', () => ({
  copyToClipboard: (...args: unknown[]) => mockCopy(...args)
}))

vi.mock('../../../components/ui/ExcelActions', () => ({
  ExcelActions: () => <div data-testid="excel-actions" />
}))

const SAMPLE_DATA: ButceKodDto[] = [
  {
    id: 1,
    kod: '03',
    duzey_1: '03',
    duzey_2: null,
    duzey_3: null,
    duzey_4: null,
    duzey: 1,
    hesap_kodu: '03',
    hesap_adi: 'Mal ve Hizmet Alım Giderleri',
    butce_turu: 'Genel',
    aciklama: 'Ana grup',
    aktif_mi: 1
  },
  {
    id: 2,
    kod: '03.2.1.01',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.1',
    duzey_4: '03.2.1.01',
    duzey: 4,
    hesap_kodu: '630.03.02.01.01',
    hesap_adi: 'Kırtasiye Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Kağıt, kalem, toner',
    aktif_mi: 1
  },
  {
    id: 3,
    kod: '03.5.1.04',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.1',
    duzey_4: '03.5.1.04',
    duzey: 4,
    hesap_kodu: '630.03.05.01.04',
    hesap_adi: 'İnternet Erişim Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Kurumsal internet',
    aktif_mi: 1
  },
  {
    id: 4,
    kod: '06.1.1.01',
    duzey_1: '06',
    duzey_2: '06.1',
    duzey_3: '06.1.1',
    duzey_4: '06.1.1.01',
    duzey: 4,
    hesap_kodu: '630.06.01.01.01',
    hesap_adi: 'Hizmet Binası Yapım Giderleri',
    butce_turu: 'Yapım İşi',
    aciklama: 'Yeni bina',
    aktif_mi: 1
  },
  {
    id: 5,
    kod: '06.5.1.01',
    duzey_1: '06',
    duzey_2: '06.5',
    duzey_3: '06.5.1',
    duzey_4: '06.5.1.01',
    duzey: 4,
    hesap_kodu: '630.06.05.01.01',
    hesap_adi: 'Müşavirlik ve Danışmanlık Giderleri',
    butce_turu: 'Danışmanlık',
    aciklama: 'Proje ve etüt',
    aktif_mi: 1
  }
]

function renderScreen(): ReturnType<typeof render> {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false }
    }
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <ButceKodScreen />
    </QueryClientProvider>
  )
}

describe('ButceKodScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockClient.listButceKodlar.mockResolvedValue({ success: true, data: SAMPLE_DATA })
    mockClient.createButceKod.mockResolvedValue({ success: true, data: { id: 99 } })
    mockClient.updateButceKod.mockResolvedValue({ success: true, data: { id: 2 } })
    mockClient.deleteButceKod.mockResolvedValue({ success: true, data: { id: 2 } })
    mockConfirm.mockResolvedValue(true)
    mockAlert.mockResolvedValue(undefined)
    mockCopy.mockResolvedValue(undefined)
  })

  it('loads data via IPC client and filters by tabs and search', async () => {
    renderScreen()

    await waitFor(() => {
      expect(screen.getByText('Kırtasiye Alımları')).toBeTruthy()
    })
    expect(mockClient.listButceKodlar).toHaveBeenCalledTimes(1)

    // Filter upper levels (duzey !== 4)
    fireEvent.click(screen.getByRole('button', { name: 'I - III. Düzey' }))
    expect(screen.getByText('Mal ve Hizmet Alım Giderleri')).toBeTruthy()
    expect(screen.queryByText('Kırtasiye Alımları')).toBeNull()

    // Filter level 4
    fireEvent.click(screen.getByRole('button', { name: /IV\. Düzey/ }))
    expect(screen.getByText('Kırtasiye Alımları')).toBeTruthy()
    expect(screen.queryByText('Mal ve Hizmet Alım Giderleri')).toBeNull()

    // Filter hizmet
    fireEvent.click(screen.getByRole('button', { name: /Hizmet Alımı/ }))
    expect(screen.getByText('İnternet Erişim Giderleri')).toBeTruthy()
    expect(screen.queryByText('Kırtasiye Alımları')).toBeNull()

    // Back to all and search
    fireEvent.click(screen.getByRole('button', { name: /Tümü/ }))
    fireEvent.change(
      screen.getByPlaceholderText('Tertip Kodu, Hesap Adı veya Açıklama ara...'),
      { target: { value: 'Müşavirlik' } }
    )
    expect(screen.getByText('Müşavirlik ve Danışmanlık Giderleri')).toBeTruthy()
    expect(screen.queryByText('Kırtasiye Alımları')).toBeNull()
  })

  it('creates a new budget code via modal', async () => {
    renderScreen()
    await waitFor(() => {
      expect(screen.getByText('Kırtasiye Alımları')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: /Yeni Bütçe Kodu Ekle/ }))

    fireEvent.change(screen.getByPlaceholderText('Veya tam tertip kodu girin: Örn: 03.2.1.01'), {
      target: { value: '03.9.1.01' }
    })
    fireEvent.change(screen.getByPlaceholderText('Örn: Kırtasiye ve Büro Malzemesi Alımları'), {
      target: { value: 'Yeni Test Kalemi' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Kaydet' }))

    await waitFor(() => {
      expect(mockClient.createButceKod).toHaveBeenCalledWith(
        expect.objectContaining({
          kod: '03.9.1.01',
          hesap_adi: 'Yeni Test Kalemi',
          duzey: 4,
          duzey_1: '03',
          duzey_2: '03.9',
          duzey_3: '03.9.1',
          duzey_4: '03.9.1.01'
        })
      )
    })
  })

  it('confirms deletion and calls deleteButceKod and supports copy', async () => {
    renderScreen()
    await waitFor(() => {
      expect(screen.getByText('Kırtasiye Alımları')).toBeTruthy()
    })

    const copyButtons = screen.getAllByTitle('Kodu Kopyala')
    fireEvent.click(copyButtons[1])
    await waitFor(() => {
      expect(mockCopy).toHaveBeenCalledWith('03.2.1.01')
    })

    const deleteButtons = screen.getAllByTitle('Sil')
    fireEvent.click(deleteButtons[1])
    await waitFor(() => {
      expect(mockConfirm).toHaveBeenCalledTimes(1)
      expect(mockClient.deleteButceKod).toHaveBeenCalledWith(2)
    })
  })
})
