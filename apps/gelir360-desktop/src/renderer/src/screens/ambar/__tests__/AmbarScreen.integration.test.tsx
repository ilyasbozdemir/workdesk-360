// @vitest-environment jsdom
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dialogs } from '../../../components/ui/alertDialogContext'
import AmbarScreen from '../index.screen'
import type { Ambar, AmbarHareket, AmbarStok, TifKayit } from '../types/ambar.types'

vi.mock('../../../components/ui/ExcelActions', () => ({
  ExcelActions: ({ title }: { title: string }) => <div data-testid="excel-actions">{title}</div>
}))

const sampleAmbarlar: Ambar[] = [
  {
    id: 1,
    ambar_adi: 'Merkez Ambar',
    aciklama: 'Ana depo',
    adres: 'Atatürk Cad.',
    semt: 'Çankaya',
    posta_kodu: '06000',
    sehir: 'Ankara',
    telefon: '03121112233',
    faks: '',
    web_adresi: '',
    email: 'merkez@test.gov.tr',
    tasinir_kodu: '150.01',
    tasinir_adi: 'Tüketim Malları',
    aktif_mi: 1,
    created_at: '2026-01-01'
  },
  {
    id: 2,
    ambar_adi: 'Fen İşleri Deposu',
    aciklama: 'Yedek parça',
    adres: 'Sanayi Mah.',
    semt: 'Bornova',
    posta_kodu: '35000',
    sehir: 'İzmir',
    telefon: '',
    faks: '',
    web_adresi: '',
    email: '',
    tasinir_kodu: '255.02',
    tasinir_adi: 'Demirbaşlar',
    aktif_mi: 1,
    created_at: '2026-01-02'
  }
]

const sampleStoklar: AmbarStok[] = [
  {
    id: 10,
    ambar_id: 1,
    ambar_adi: 'Merkez Ambar',
    kalem_adi: 'A4 Fotokopi Kağıdı',
    tasinir_kodu: '150.01.01',
    olcu_birimi: 'Kutu',
    toplam_miktar: 40,
    birim_fiyat: 100,
    toplam_tutar: 4000
  }
]

const sampleHareketler: AmbarHareket[] = [
  {
    id: 100,
    ambar_id: 1,
    ambar_adi: 'Merkez Ambar',
    hareket_turu: 'zimmet',
    kalem_adi: 'Dizüstü Bilgisayar',
    miktar: 1,
    kisi_veya_birim: 'Ahmet Yılmaz',
    belge_no: 'ZMM-2026-01'
  }
]

const sampleTifler: TifKayit[] = [
  {
    id: 200,
    temin_dosya_id: 1,
    ambar_id: 1,
    ambar_adi: 'Merkez Ambar',
    fis_no: 'TIF-2026-009',
    fis_turu: 'giris',
    durum: 'onaylandi',
    dosya_no: 'DT-2026-01',
    dosya_adi: 'Kırtasiye Alımı',
    kalem_sayisi: 2,
    toplam_tutar: 4000
  }
]

function renderScreen() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  })
  return render(
    <QueryClientProvider client={client}>
      <AmbarScreen />
    </QueryClientProvider>
  )
}

describe('AmbarScreen (Integration & Regression)', () => {
  const invokeMock = vi.fn()

  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(dialogs, 'alert').mockResolvedValue(undefined)
    vi.spyOn(dialogs, 'confirm').mockResolvedValue(true)
    Object.defineProperty(window, 'electron', {
      configurable: true,
      value: { ipcRenderer: { invoke: invokeMock } }
    })

    invokeMock.mockImplementation(async (channel: string) => {
      switch (channel) {
        case 'ambar:list':
          return { success: true, data: sampleAmbarlar }
        case 'ambar:stok:list':
          return { success: true, data: sampleStoklar }
        case 'ambar:hareket:list':
          return { success: true, data: sampleHareketler }
        case 'ambar:tif:list':
          return { success: true, data: sampleTifler }
        case 'ambar:create':
          return { success: true, data: { lastInsertRowid: 3 } }
        default:
          return { success: true, data: {} }
      }
    })
  })

  it('header, depo sayacı ve ambar kartlarını hatasız render eder', async () => {
    renderScreen()

    expect(screen.getByText('Ambar & Stok Yönetimi (TİF)')).toBeTruthy()
    expect(screen.getByTestId('excel-actions').textContent).toBe('Ambarlar')

    expect((await screen.findAllByText('Merkez Ambar')).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Fen İşleri Deposu').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('2 / 2 Depo')).toBeTruthy()
  })

  it('arama metni header sayacını ve görünür kayıtları günceller', async () => {
    renderScreen()
    await screen.findAllByText('Merkez Ambar')

    const searchInput = screen.getByPlaceholderText('Ambar adı, kod, şehir ara...')
    fireEvent.change(searchInput, { target: { value: 'izmir' } })

    expect(screen.getByText('1 / 2 Depo')).toBeTruthy()
    expect(screen.getAllByText('Fen İşleri Deposu').length).toBeGreaterThanOrEqual(1)
  })

  it('sekmeler arası geçişte ilgili tab içeriğini gösterir', async () => {
    renderScreen()
    await screen.findAllByText('Merkez Ambar')

    fireEvent.click(screen.getByRole('button', { name: /Stok Durum Cetveli/i }))
    expect(await screen.findByText('A4 Fotokopi Kağıdı')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Hareketler & Zimmet/i }))
    expect(await screen.findByText('Dizüstü Bilgisayar')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Taşınır İşlem Fişleri/i }))
    expect(await screen.findByText('TIF-2026-009')).toBeTruthy()
  })

  it('header butonlarından Yeni Ambar ve Stok Hareket modallarını açıp kapatır', async () => {
    renderScreen()
    await screen.findAllByText('Merkez Ambar')

    fireEvent.click(screen.getByRole('button', { name: /Yeni Ambar Deposu/i }))
    expect(screen.getByText('Yeni Ambar Deposu Tanımla')).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText('Örn: Fen İşleri Yedek Parça Ambarı'), {
      target: { value: 'Ek Depo' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Ambar Kaydını Ekle' }))

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith(
        'ambar:create',
        expect.objectContaining({ ambar_adi: 'Ek Depo' })
      )
    )

    fireEvent.click(screen.getByRole('button', { name: /Stok Hareketi \/ Zimmet/i }))
    expect(screen.getByText('Stok Hareketi & Zimmet İşlemi')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'İptal' }))
    await waitFor(() =>
      expect(screen.queryByText('Stok Hareketi & Zimmet İşlemi')).toBeNull()
    )
  })
})
