import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS } from '@temin360/direct-procurement-core'
import { fetchHakedisDosyaData, fetchHakedisDosyaKalemleri } from '../index.utils'

describe('hakedis data loaders (direct-procurement-core IPC)', () => {
  const invokeMock = vi.fn()

  beforeEach(() => {
    invokeMock.mockReset()
    vi.stubGlobal('window', {
      electron: {
        ipcRenderer: {
          invoke: invokeMock
        }
      }
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fetchHakedisDosyaData loads dossier and contractor via core IPC channels', async () => {
    invokeMock.mockImplementation((channel: string) => {
      if (channel === IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_DOSYA_SCREEN_BUNDLE) {
        return Promise.resolve({
          success: true,
          data: {
            dosya: {
              id: 42,
              dosya_no: '2026/DT-42',
              konu: 'Çatı Onarım İşi',
              sozlesme_bedeli: 250000
            },
            birimAdi: 'Destek Hizmetleri',
            kalemler: [],
            firmalar: []
          }
        })
      }
      if (channel === IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_KABUL_DOSYA_SUMMARY) {
        return Promise.resolve({
          success: true,
          data: { unvan: 'Anadolu İnşaat Ltd. Şti.' }
        })
      }
      return Promise.reject(new Error(`Unexpected channel: ${channel}`))
    })

    const result = await fetchHakedisDosyaData(42)

    expect(result).toEqual({
      dosyaId: 42,
      dosyaNo: '2026/DT-42',
      isAdi: 'Çatı Onarım İşi',
      yukleniciFirma: 'Anadolu İnşaat Ltd. Şti.',
      sozlesmeBedeli: 250000
    })
    expect(invokeMock).toHaveBeenCalledWith(
      IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_DOSYA_SCREEN_BUNDLE,
      { dosyaId: 42 }
    )
    expect(invokeMock).toHaveBeenCalledWith(
      IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_KABUL_DOSYA_SUMMARY,
      { dosyaId: 42 }
    )
    expect(invokeMock).not.toHaveBeenCalledWith('db:query', expect.anything(), expect.anything())
  })

  it('fetchHakedisDosyaData returns null when dossier does not exist', async () => {
    invokeMock.mockImplementation((channel: string) => {
      if (channel === IPC_PROCUREMENT_CHANNELS.DOSYA_DETAIL_GET_DOSYA_SCREEN_BUNDLE) {
        return Promise.resolve({
          success: true,
          data: { dosya: null, birimAdi: '', kalemler: [], firmalar: [] }
        })
      }
      return Promise.resolve({ success: true, data: null })
    })

    await expect(fetchHakedisDosyaData(999)).resolves.toBeNull()
  })

  it('fetchHakedisDosyaKalemleri loads items via FETCH_DOSSIER_ITEM_BUNDLE', async () => {
    invokeMock.mockResolvedValue({
      success: true,
      data: {
        items: [
          {
            id: 10,
            kalem_adi: 'Sıva İşçiliği',
            aciklama: 'Dış cephe sıva',
            birim: 'm²',
            miktar: 120,
            birim_fiyat: 350
          },
          {
            id: 11,
            kalem_adi: 'Boya',
            aciklama: '',
            birim: '',
            miktar: 0
          }
        ],
        units: [],
        libraryItems: [],
        snapRows: [],
        quoteCount: 0
      }
    })

    const result = await fetchHakedisDosyaKalemleri(42)

    expect(result).toEqual([
      {
        id: 'kalem-10',
        pozNo: 'POZ-1',
        aciklama: 'Dış cephe sıva',
        birim: 'm²',
        sozlesmeMiktar: 120,
        birimFiyat: 350,
        oncekiMetraj: 0,
        buHakedisMetraj: 120
      },
      {
        id: 'kalem-11',
        pozNo: 'POZ-2',
        aciklama: 'Boya',
        birim: 'Adet',
        sozlesmeMiktar: 1,
        birimFiyat: 100,
        oncekiMetraj: 0,
        buHakedisMetraj: 1
      }
    ])
    expect(invokeMock).toHaveBeenCalledWith(
      IPC_PROCUREMENT_CHANNELS.FETCH_DOSSIER_ITEM_BUNDLE,
      42
    )
    expect(invokeMock).not.toHaveBeenCalledWith('db:query', expect.anything(), expect.anything())
  })
})
