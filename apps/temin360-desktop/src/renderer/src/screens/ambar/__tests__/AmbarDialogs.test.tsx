// @vitest-environment jsdom
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AmbarDialogs } from '../components/AmbarDialogs'
import { emptyAmbar } from '../components/AmbarFormModal'
import type { AmbarStok } from '../types/ambar.types'

function renderWithQuery(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

const sampleStok: AmbarStok = {
  id: 10,
  ambar_id: 2,
  ambar_adi: 'Bilgi İşlem Ambarı',
  tasinir_kodu: '255.02.01',
  kalem_adi: '24 inç Monitör',
  olcu_birimi: 'Adet',
  toplam_miktar: 5,
  birim_fiyat: 4500
}

describe('AmbarDialogs (AmbarFormModal + StokHareketModal)', () => {
  const invokeMock = vi.fn()

  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(window, 'electron', {
      configurable: true,
      value: { ipcRenderer: { invoke: invokeMock } }
    })
    invokeMock.mockImplementation(async (channel: string) => {
      if (channel === 'ambar:list') {
        return {
          success: true,
          data: [
            { id: 1, ambar_adi: 'Merkez Ambar', tasinir_kodu: '150.01' },
            { id: 2, ambar_adi: 'Bilgi İşlem Ambarı', tasinir_kodu: '255.02' }
          ]
        }
      }
      if (channel === 'ambar:hareket:create') {
        return { success: true, data: { lastInsertRowid: 99 } }
      }
      return { success: true, data: [] }
    })
  })

  it('AmbarFormModal yeni kayıt modunda açılır, gönderilir ve iptal edilebilir', async () => {
    const onSaveAmbar = vi.fn().mockResolvedValue(undefined)
    const onCloseAmbarModal = vi.fn()

    renderWithQuery(
      <AmbarDialogs
        isAmbarModalOpen={true}
        onCloseAmbarModal={onCloseAmbarModal}
        editId={null}
        initialForm={{ ...emptyAmbar }}
        onSaveAmbar={onSaveAmbar}
        isHareketModalOpen={false}
        onCloseHareketModal={vi.fn()}
        selectedStokForHareket={null}
        defaultHareketType="zimmet"
      />
    )

    expect(screen.getByText('Yeni Ambar Deposu Tanımla')).toBeTruthy()

    // Ek alanları aç/kapat
    fireEvent.click(screen.getByText('Adres, İletişim & Taşınır Bilgileri Göster'))
    expect(screen.getByPlaceholderText('Taşınır Kodu')).toBeTruthy()

    fireEvent.change(screen.getByPlaceholderText('Örn: Fen İşleri Yedek Parça Ambarı'), {
      target: { value: 'Yedek Parça Deposu' }
    })
    fireEvent.change(screen.getByPlaceholderText('Taşınır Kodu'), {
      target: { value: '150.05' }
    })

    fireEvent.click(screen.getByRole('button', { name: 'Ambar Kaydını Ekle' }))

    await waitFor(() =>
      expect(onSaveAmbar).toHaveBeenCalledWith(
        expect.objectContaining({
          ambar_adi: 'Yedek Parça Deposu',
          tasinir_kodu: '150.05'
        }),
        null
      )
    )

    fireEvent.click(screen.getByRole('button', { name: 'İptal' }))
    expect(onCloseAmbarModal).toHaveBeenCalledTimes(1)
  })

  it('AmbarFormModal düzenleme modunda initialForm verilerini doldurur ve ek alanları açık gösterir', async () => {
    const onSaveAmbar = vi.fn().mockResolvedValue(undefined)

    renderWithQuery(
      <AmbarDialogs
        isAmbarModalOpen={true}
        onCloseAmbarModal={vi.fn()}
        editId={7}
        initialForm={{
          ...emptyAmbar,
          ambar_adi: 'Eski Ambar',
          tasinir_kodu: '150.01',
          sehir: 'Ankara'
        }}
        onSaveAmbar={onSaveAmbar}
        isHareketModalOpen={false}
        onCloseHareketModal={vi.fn()}
        selectedStokForHareket={null}
        defaultHareketType="zimmet"
      />
    )

    expect(screen.getByText('Ambar Kartı Güncelle')).toBeTruthy()
    expect(
      (screen.getByPlaceholderText('Örn: Fen İşleri Yedek Parça Ambarı') as HTMLInputElement).value
    ).toBe('Eski Ambar')
    expect((screen.getByPlaceholderText('Şehir') as HTMLInputElement).value).toBe('Ankara')

    fireEvent.click(screen.getByRole('button', { name: 'Değişiklikleri Kaydet' }))
    await waitFor(() =>
      expect(onSaveAmbar).toHaveBeenCalledWith(
        expect.objectContaining({ ambar_adi: 'Eski Ambar', sehir: 'Ankara' }),
        7
      )
    )
  })

  it('StokHareketModal initialStok verilerini taşır, başarılı gönderimde IPC çağırır', async () => {
    const onCloseHareketModal = vi.fn()

    renderWithQuery(
      <AmbarDialogs
        isAmbarModalOpen={false}
        onCloseAmbarModal={vi.fn()}
        editId={null}
        initialForm={{ ...emptyAmbar }}
        onSaveAmbar={vi.fn()}
        isHareketModalOpen={true}
        onCloseHareketModal={onCloseHareketModal}
        selectedStokForHareket={sampleStok}
        defaultHareketType="cikis"
      />
    )

    expect(screen.getByText('Stok Hareketi & Zimmet İşlemi')).toBeTruthy()
    await screen.findByRole('option', { name: /Bilgi İşlem Ambarı/i })
    expect((screen.getByPlaceholderText('Örn: 24 inç Monitör') as HTMLInputElement).value).toBe(
      '24 inç Monitör'
    )
    expect((screen.getByPlaceholderText('150.01.01') as HTMLInputElement).value).toBe('255.02.01')

    fireEvent.change(screen.getByPlaceholderText('Örn: Ahmet Yılmaz (Bilgi İşlem)'), {
      target: { value: 'Ayşe Kaya' }
    })
    fireEvent.click(screen.getByRole('button', { name: 'Hareketi Kaydet' }))

    await waitFor(() =>
      expect(invokeMock).toHaveBeenCalledWith(
        'ambar:hareket:create',
        expect.objectContaining({
          ambar_id: 2,
          stok_id: 10,
          hareket_turu: 'cikis',
          kalem_adi: '24 inç Monitör',
          tasinir_kodu: '255.02.01',
          belge_turu: 'TIF_CIKIS',
          kisi_veya_birim: 'Ayşe Kaya'
        })
      )
    )

    expect(
      await screen.findByText('Stok hareketi başarıyla kaydedildi ve ambar bakiyesi güncellendi.')
    ).toBeTruthy()
  })

  it('StokHareketModal IPC hatasında hata mesajını gösterir ve modalı kapatmaz', async () => {
    const onCloseHareketModal = vi.fn()
    invokeMock.mockImplementation(async (channel: string) => {
      if (channel === 'ambar:list') {
        return {
          success: true,
          data: [
            { id: 1, ambar_adi: 'Merkez Ambar' },
            { id: 2, ambar_adi: 'Bilgi İşlem Ambarı' }
          ]
        }
      }
      if (channel === 'ambar:hareket:create') {
        return { success: false, error: 'Yetersiz stok bakiyesi' }
      }
      return { success: true, data: [] }
    })

    renderWithQuery(
      <AmbarDialogs
        isAmbarModalOpen={false}
        onCloseAmbarModal={vi.fn()}
        editId={null}
        initialForm={{ ...emptyAmbar }}
        onSaveAmbar={vi.fn()}
        isHareketModalOpen={true}
        onCloseHareketModal={onCloseHareketModal}
        selectedStokForHareket={sampleStok}
        defaultHareketType="zimmet"
      />
    )

    await screen.findByRole('option', { name: /Bilgi İşlem Ambarı/i })
    fireEvent.click(screen.getByRole('button', { name: 'Hareketi Kaydet' }))

    expect(await screen.findByText('Yetersiz stok bakiyesi')).toBeTruthy()
    expect(onCloseHareketModal).not.toHaveBeenCalled()
  })
})
