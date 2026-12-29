// @vitest-environment jsdom
import React from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dialogs } from '../../../components/ui/alertDialogContext'
import { useAmbarScreenState } from '../hooks/useAmbarScreenState'
import type { Ambar, AmbarHareket, AmbarStok, TifKayit } from '../types/ambar.types'

const sampleAmbarlar: Ambar[] = [
  {
    id: 1,
    ambar_adi: 'Merkez Ambar',
    aciklama: 'Ana depo',
    adres: 'Atatürk Cad.',
    semt: 'Çankaya',
    posta_kodu: '06000',
    sehir: 'Ankara',
    telefon: '03120000000',
    faks: '',
    web_adresi: '',
    email: 'merkez@test.gov.tr',
    tasinir_kodu: '150.01',
    tasinir_adi: 'Tüketim',
    aktif_mi: 1,
    created_at: '2026-01-01'
  },
  {
    id: 2,
    ambar_adi: 'Fen İşleri Deposu',
    aciklama: 'Saha depo',
    adres: 'Sanayi Sitesi',
    semt: 'Bornova',
    posta_kodu: '35000',
    sehir: 'İzmir',
    telefon: '',
    faks: '',
    web_adresi: '',
    email: '',
    tasinir_kodu: '255.02',
    tasinir_adi: 'Demirbaş',
    aktif_mi: 1,
    created_at: '2026-01-02'
  }
]

const sampleStoklar: AmbarStok[] = [
  {
    id: 10,
    ambar_id: 1,
    ambar_adi: 'Merkez Ambar',
    kalem_adi: 'A4 Kağıt',
    tasinir_kodu: '150.01.01',
    toplam_miktar: 50,
    birim_fiyat: 100
  }
]

const sampleHareketler: AmbarHareket[] = [
  {
    id: 100,
    ambar_id: 1,
    ambar_adi: 'Merkez Ambar',
    hareket_turu: 'zimmet',
    kalem_adi: 'Monitör',
    miktar: 1,
    kisi_veya_birim: 'Ali Veli'
  }
]

const sampleTifler: TifKayit[] = [
  {
    id: 200,
    temin_dosya_id: 1,
    ambar_id: 1,
    ambar_adi: 'Merkez Ambar',
    fis_no: 'TIF-001',
    fis_turu: 'giris',
    durum: 'onaylandi'
  }
]

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  })
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

describe('useAmbarScreenState', () => {
  const invokeMock = vi.fn()
  const alertMock = vi.spyOn(dialogs, 'alert')
  const confirmMock = vi.spyOn(dialogs, 'confirm')

  beforeEach(() => {
    vi.clearAllMocks()
    alertMock.mockResolvedValue(undefined)
    confirmMock.mockResolvedValue(true)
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
        case 'ambar:update':
          return { success: true, data: { updated: true } }
        case 'ambar:delete':
          return { success: true, data: { deleted: true } }
        case 'ambar:tif:delete':
          return { success: true, data: { deleted: true } }
        default:
          return { success: false, error: `Unexpected channel: ${channel}` }
      }
    })
  })

  it('sekme, arama ve ambar filtre state değerlerini birbirini bozmadan yönetir', async () => {
    const { result } = renderHook(() => useAmbarScreenState(), { wrapper: createWrapper() })

    await waitFor(() => expect(result.current.ambarlar).toHaveLength(2))

    act(() => {
      result.current.setActiveTab('stoklar')
      result.current.setSearchTerm('  FEN  ')
      result.current.setSelectedAmbarFilter(2)
    })

    expect(result.current.activeTab).toBe('stoklar')
    expect(result.current.selectedAmbarFilter).toBe(2)
    expect(result.current.filteredAmbarlar.map((a) => a.id)).toEqual([2])

    // Aramayı temizlemek sekme ve ambar filtresini etkilememeli
    act(() => result.current.setSearchTerm(''))
    expect(result.current.activeTab).toBe('stoklar')
    expect(result.current.selectedAmbarFilter).toBe(2)
    expect(result.current.filteredAmbarlar).toHaveLength(2)
  })

  it('yeni ambar ve düzenleme modallarını doğru initial form ile açar', async () => {
    const { result } = renderHook(() => useAmbarScreenState(), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.ambarlar).toHaveLength(2))

    act(() => result.current.openEditAmbar(sampleAmbarlar[0]))
    expect(result.current.isAmbarModalOpen).toBe(true)
    expect(result.current.editId).toBe(1)
    expect(result.current.form.ambar_adi).toBe('Merkez Ambar')
    expect(result.current.form.tasinir_kodu).toBe('150.01')

    act(() => result.current.openNewAmbar())
    expect(result.current.isAmbarModalOpen).toBe(true)
    expect(result.current.editId).toBeNull()
    expect(result.current.form.ambar_adi).toBe('')
  })

  it('handleSaveAmbar başarı, UNIQUE hatası ve genel hatayı doğru yönetir', async () => {
    const { result } = renderHook(() => useAmbarScreenState(), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.ambarlar).toHaveLength(2))

    // Başarılı ekleme
    act(() => result.current.openNewAmbar())
    await act(async () => {
      await result.current.handleSaveAmbar({ ...result.current.form, ambar_adi: 'Yeni Depo' }, null)
    })
    expect(invokeMock).toHaveBeenCalledWith(
      'ambar:create',
      expect.objectContaining({ ambar_adi: 'Yeni Depo' })
    )
    expect(result.current.isAmbarModalOpen).toBe(false)

    // UNIQUE hatası
    invokeMock.mockResolvedValueOnce({ success: false, error: 'UNIQUE constraint failed' })
    act(() => result.current.openNewAmbar())
    await act(async () => {
      await result.current.handleSaveAmbar(
        { ...result.current.form, ambar_adi: 'Merkez Ambar' },
        null
      )
    })
    expect(alertMock).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Bu ambar adı zaten kayıtlı!' })
    )
    expect(result.current.isAmbarModalOpen).toBe(true)

    // Genel güncelleme hatası
    invokeMock.mockResolvedValueOnce({ success: false, error: 'DB disk error' })
    await act(async () => {
      await result.current.handleSaveAmbar(
        { ...result.current.form, ambar_adi: 'Merkez Ambar' },
        1
      )
    })
    expect(alertMock).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Ambar güncellenirken hata oluştu!' })
    )
  })

  it('handleDeleteAmbar onaylandığında siler ve aktif detay görünümünü sıfırlar', async () => {
    const { result } = renderHook(() => useAmbarScreenState(), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.ambarlar).toHaveLength(2))

    act(() => result.current.setViewingAmbarId(1))
    expect(result.current.viewingAmbar?.id).toBe(1)

    // İptal edilirse silme çalışmamalı
    confirmMock.mockResolvedValueOnce(false)
    await act(async () => {
      await result.current.handleDeleteAmbar(1)
    })
    expect(invokeMock).not.toHaveBeenCalledWith('ambar:delete', 1)
    expect(result.current.viewingAmbar?.id).toBe(1)

    // Onaylanınca silinmeli ve detay görünümü kapanmalı
    confirmMock.mockResolvedValueOnce(true)
    await act(async () => {
      await result.current.handleDeleteAmbar(1)
    })
    expect(invokeMock).toHaveBeenCalledWith('ambar:delete', 1)
    expect(result.current.viewingAmbar).toBeNull()
  })

  it('handleDeleteTif ve stok hareket modal açma/kapatma handlerları doğru çalışır', async () => {
    const { result } = renderHook(() => useAmbarScreenState(), { wrapper: createWrapper() })
    await waitFor(() => expect(result.current.tifler).toHaveLength(1))

    await act(async () => {
      await result.current.handleDeleteTif(200)
    })
    expect(invokeMock).toHaveBeenCalledWith('ambar:tif:delete', 200)

    act(() => result.current.handleOpenHareketModal(sampleStoklar[0], 'cikis'))
    expect(result.current.isHareketModalOpen).toBe(true)
    expect(result.current.selectedStokForHareket?.id).toBe(10)
    expect(result.current.defaultHareketType).toBe('cikis')

    act(() => result.current.handleCloseHareketModal())
    expect(result.current.isHareketModalOpen).toBe(false)
    expect(result.current.selectedStokForHareket).toBeNull()
  })
})
