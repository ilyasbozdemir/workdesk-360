// @vitest-environment jsdom
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BirimDto, BirimPersonelDto } from '@temin360/direct-procurement-core'
import BirimlerScreen from '../index.screen'

const mockListBirimler = vi.fn()
const mockListBirimPersoneller = vi.fn()
const mockCreateBirim = vi.fn()
const mockUpdateBirim = vi.fn()
const mockDeleteBirim = vi.fn()
const mockAddPersonelToBirim = vi.fn()
const mockAssignPersonelToBirim = vi.fn()
const mockRemovePersonelFromBirim = vi.fn()
const mockConfirm = vi.fn()
const mockAlert = vi.fn()

vi.mock('../../../services/procurement/procurementClient', () => ({
  getProcurementClient: () => ({
    listBirimler: mockListBirimler,
    listBirimPersoneller: mockListBirimPersoneller,
    createBirim: mockCreateBirim,
    updateBirim: mockUpdateBirim,
    deleteBirim: mockDeleteBirim,
    addPersonelToBirim: mockAddPersonelToBirim,
    assignPersonelToBirim: mockAssignPersonelToBirim,
    removePersonelFromBirim: mockRemovePersonelFromBirim
  })
}))

vi.mock('../../ayarlar/index.hooks', () => ({
  useAyarlarHooks: () => ({ settings: {} })
}))

vi.mock('../../kurum/index.hooks', () => ({
  useKurumHooks: () => ({ kurumData: null, fetchKurum: vi.fn() })
}))

vi.mock('../../../components/ui/ExcelActions', () => ({
  ExcelActions: () => <div data-testid="excel-actions" />
}))

vi.mock('@renderer/components/ui/alertDialogContext', () => ({
  dialogs: {
    confirm: (...args: unknown[]) => mockConfirm(...args),
    alert: (...args: unknown[]) => mockAlert(...args)
  }
}))

const sampleBirimler: BirimDto[] = [
  {
    id: 1,
    birim_adi: 'Fen İşleri Müdürlüğü',
    antet_ek_satir: 'FEN İŞLERİ MÜDÜRLÜĞÜ',
    ihtiyac_yeri_eki: '[]',
    sunum_makami: 'Başkanlık Makamı',
    e_butce: '01',
    say2000i: '101',
    detsis_kodu: '11112222',
    dtvt_kodu: '11112222',
    ayrintili_bilgi_personel: 'Ahmet Yılmaz',
    ilgili_personel_id: 10,
    aktif_mi: 1,
    created_at: '2026-01-01T00:00:00Z',
    personel_sayisi: 2
  },
  {
    id: 2,
    birim_adi: 'Destek Hizmetleri',
    antet_ek_satir: 'DESTEK HİZMETLERİ',
    ihtiyac_yeri_eki: '[]',
    sunum_makami: 'Genel Sekreterlik',
    e_butce: '02',
    say2000i: '202',
    ayrintili_bilgi_personel: '',
    ilgili_personel_id: null,
    aktif_mi: 1,
    created_at: '2026-01-02T00:00:00Z',
    personel_sayisi: 0
  }
]

const samplePersoneller: BirimPersonelDto[] = [
  {
    id: 10,
    ad_soyad: 'Ahmet Yılmaz',
    unvan: 'Mühendis',
    gorev: 'Müdür',
    birim: 'Fen İşleri Müdürlüğü',
    birim_id: 1,
    sicil_no: 'S-10',
    telefon: '05550001122',
    eposta: 'ahmet@kurum.gov.tr',
    aktif_mi: 1
  }
]

function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false }
    }
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <BirimlerScreen isSubComponent />
    </QueryClientProvider>
  )
}

describe('BirimlerScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockListBirimPersoneller.mockResolvedValue({ success: true, data: samplePersoneller })
    mockConfirm.mockResolvedValue(false)
    mockAlert.mockResolvedValue(undefined)
  })

  it('renders empty state when no units exist', async () => {
    mockListBirimler.mockResolvedValue({ success: true, data: [] })
    renderScreen()

    expect(await screen.findByText('Kayıtlı Birim Bulunmuyor')).toBeTruthy()
    expect(screen.getByText('Manuel Yeni Birim Ekle')).toBeTruthy()
  })

  it('lists units and supports search and filter pills', async () => {
    mockListBirimler.mockResolvedValue({ success: true, data: sampleBirimler })
    renderScreen()

    expect(await screen.findByText('Fen İşleri Müdürlüğü')).toBeTruthy()
    expect(screen.getByText('Destek Hizmetleri')).toBeTruthy()
    expect(screen.getByText('2 Personel')).toBeTruthy()

    // Filter: Personelli
    fireEvent.click(screen.getByRole('button', { name: 'Personelli' }))
    expect(screen.getByText('Fen İşleri Müdürlüğü')).toBeTruthy()
    expect(screen.queryByText('Destek Hizmetleri')).toBeNull()

    // Filter: Tümü & Search
    fireEvent.click(screen.getByRole('button', { name: 'Tümü' }))
    const searchInput = screen.getByLabelText('Birim ara')
    fireEvent.change(searchInput, { target: { value: 'Destek' } })
    expect(screen.getByText('Destek Hizmetleri')).toBeTruthy()
    expect(screen.queryByText('Fen İşleri Müdürlüğü')).toBeNull()

    // No match
    fireEvent.change(searchInput, { target: { value: 'OlmayanBirim' } })
    expect(
      screen.getByText('Arama veya filtre kriterlerine uygun birim bulunamadı.')
    ).toBeTruthy()
  })

  it('uses dialogs.confirm before deleting a unit', async () => {
    mockListBirimler.mockResolvedValue({ success: true, data: sampleBirimler })
    mockDeleteBirim.mockResolvedValue({ success: true, data: { deleted: true } })
    renderScreen()

    await screen.findByText('Fen İşleri Müdürlüğü')
    const deleteButtons = screen.getAllByTitle('Sil')

    // Cancel flow
    mockConfirm.mockResolvedValueOnce(false)
    fireEvent.click(deleteButtons[0])
    await waitFor(() => {
      expect(mockConfirm).toHaveBeenCalledTimes(1)
    })
    expect(mockDeleteBirim).not.toHaveBeenCalled()

    // Confirm flow
    mockConfirm.mockResolvedValueOnce(true)
    fireEvent.click(deleteButtons[0])
    await waitFor(() => {
      expect(mockDeleteBirim).toHaveBeenCalledWith(1)
    })
  })
})
