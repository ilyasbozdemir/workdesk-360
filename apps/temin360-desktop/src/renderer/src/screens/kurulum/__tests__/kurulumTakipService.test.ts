import { describe, it, expect, vi, beforeEach } from 'vitest'
import { IPC_PROCUREMENT_CHANNELS } from '@temin360/direct-procurement-core'
import {
  syncAndFetchKurulumTakip,
  dismissKurulumInDatabase,
  completeKurulumInDatabase
} from '../kurulumTakipService'

describe('kurulumTakipService — Veritabanı Tablo Takip ve Kurulum Durumu', () => {
  let invokeMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    invokeMock = vi.fn().mockImplementation((channel: string) => {
      if (channel === IPC_PROCUREMENT_CHANNELS.KURULUM_SYNC_AND_FETCH_TAKIP) {
        return Promise.resolve({
          success: true,
          data: {
            isNewWorkspace: true,
            isSetupCompleted: false,
            isSetupDismissed: false,
            items: [
              {
                adim_kodu: 'kurum',
                adim_adi: 'Kurum & Antet',
                tablo_adi: 'TANIM_Kurum',
                kayit_sayisi: 1,
                durum: 'tamamlandi',
                ozet_bilgi: 'Ankara Valiliği (Ankara/Çankaya)'
              },
              {
                adim_kodu: 'birimler',
                adim_adi: 'Harcama Birimleri',
                tablo_adi: 'TANIM_Birim',
                kayit_sayisi: 2,
                durum: 'tamamlandi',
                ozet_bilgi: '2 Birim'
              },
              {
                adim_kodu: 'personeller',
                adim_adi: 'Personel Kadrosu',
                tablo_adi: 'TANIM_Personel',
                kayit_sayisi: 2,
                durum: 'tamamlandi',
                ozet_bilgi: '2 Personel'
              },
              {
                adim_kodu: 'rota',
                adim_adi: 'Varsayılan Onay Rotası',
                tablo_adi: 'settings (rota)',
                kayit_sayisi: 1,
                durum: 'tamamlandi',
                ozet_bilgi: 'Varsayılan imza ve onay rotası yapılandırıldı'
              },
              {
                adim_kodu: 'tamamlandi',
                adim_adi: 'Genel Kurulum Durumu',
                tablo_adi: 'settings',
                kayit_sayisi: 0,
                durum: 'bekliyor',
                ozet_bilgi: 'Kurulum bekleniyor'
              }
            ]
          }
        })
      }
      if (channel === IPC_PROCUREMENT_CHANNELS.KURULUM_DISMISS) {
        return Promise.resolve({ success: true, data: { dismissed: true } })
      }
      if (channel === IPC_PROCUREMENT_CHANNELS.KURULUM_COMPLETE) {
        return Promise.resolve({ success: true, data: { completed: true } })
      }
      return Promise.resolve({ success: true })
    })

    window.electron = {
      ipcRenderer: {
        invoke: invokeMock
      }
    } as any
  })

  it('1. syncAndFetchKurulumTakip IPC üzerinden SYS_KurulumTakip kayıtlarını derlemeli', async () => {
    const result = await syncAndFetchKurulumTakip()

    expect(invokeMock).toHaveBeenCalledWith(IPC_PROCUREMENT_CHANNELS.KURULUM_SYNC_AND_FETCH_TAKIP)
    expect(result.isNewWorkspace).toBe(true)
    expect(result.isSetupCompleted).toBe(false)
    expect(result.items.length).toBe(5)

    const kurumItem = result.items.find((i) => i.adim_kodu === 'kurum')
    expect(kurumItem?.tablo_adi).toBe('TANIM_Kurum')
    expect(kurumItem?.durum).toBe('tamamlandi')
    expect(kurumItem?.ozet_bilgi).toContain('Ankara Valiliği')

    const birimItem = result.items.find((i) => i.adim_kodu === 'birimler')
    expect(birimItem?.kayit_sayisi).toBe(2)

    const personelItem = result.items.find((i) => i.adim_kodu === 'personeller')
    expect(personelItem?.kayit_sayisi).toBe(2)
  })

  it('2. dismissKurulumInDatabase KURULUM_DISMISS kanalını çağırmalı', async () => {
    const success = await dismissKurulumInDatabase()
    expect(success).toBe(true)
    expect(invokeMock).toHaveBeenCalledWith(IPC_PROCUREMENT_CHANNELS.KURULUM_DISMISS)
  })

  it('3. completeKurulumInDatabase KURULUM_COMPLETE kanalını çağırmalı', async () => {
    const success = await completeKurulumInDatabase()
    expect(success).toBe(true)
    expect(invokeMock).toHaveBeenCalledWith(IPC_PROCUREMENT_CHANNELS.KURULUM_COMPLETE)
  })
})
