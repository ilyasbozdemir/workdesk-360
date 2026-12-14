import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { Money, denetleYuzde10Siniri, md22dLimiti } from '@temin360/direct-procurement-core'
import { calculateKikKotaFromData } from '../bkmybsDataService'
import { denetleButceYuzdeOnSiniri } from '../../../utils/ihale/yapimVePersonelUtils'
import { calculateInvoiceFinancials } from '../../../screens/bkmybs-mali-yonetim/utils/invoiceFinancials'
import { syncDossierCommissionSnapshots } from '../../commission/syncCommissionSnapshots'

describe('P0 Core Finansal Tutarlılık ve Snapshot Kilit Koruması', () => {
  it('calculateKikKotaFromData core md22dLimiti (2025/1 ve 2026/1) ve muhafazakar %10 tavanını kullanır', () => {
    const tertipler = [{ baslangicOdenegi: 1000000.09 } as any]
    const dosyalar = [{ yaklasik_maliyet: 50000, status: 'devam_ediyor', birim: 'Fen İşleri' }]

    const kota2025 = calculateKikKotaFromData(tertipler, dosyalar, 'buyuksehir', '2025-06-15')
    expect(kota2025.esikDeger).toBe(Number(md22dLimiti('2025-06-15', 'buyuksehir').kurus) / 100)
    expect(kota2025.esikDeger).toBe(800366)

    const kota2026Diger = calculateKikKotaFromData(tertipler, dosyalar, 'diger', '2026-03-01')
    expect(kota2026Diger.esikDeger).toBe(Number(md22dLimiti('2026-03-01', 'diger').kurus) / 100)
    expect(kota2026Diger.esikDeger).toBe(340391)

    // %10 tavanı core'un aşağı yuvarlama (floor) kuralıyla eşleşmeli: 1000000.09 / 10 = 100000.00 (kuruş altı aşağı)
    const expectedCore = denetleYuzde10Siniri({
      kategori: 'mal',
      odenek: Money.fromTL('1000000.09'),
      mevcutHarcama: Money.fromTL('50000.00'),
      yeniAlim: Money.ZERO
    })
    expect(kota2025.yuzde10TavanTutari).toBe(Number(expectedCore.azamiTutar.kurus) / 100)
    expect(kota2025.kalanKotaTutari).toBe(Number(expectedCore.kalanKapasite.kurus) / 100)
  })

  it('denetleButceYuzdeOnSiniri core denetleYuzde10Siniri ile birebir aynı sonucu verir', () => {
    const res = denetleButceYuzdeOnSiniri({
      yillikToplamOdenek: 1000000,
      oncekiHarcananToplam22d: 85000,
      buAlimTutari: 20000
    })
    expect(res.yuzdeOnTavanTutari).toBe(100000)
    expect(res.yeniToplamHarcama).toBe(105000)
    expect(res.limitAsildiMi).toBe(true)
    expect(res.uyariSeviyesi).toBe('ASILDI')
  })

  it('calculateInvoiceFinancials core Money ile kuruş hassasiyetinde hesap yapar', () => {
    const res = calculateInvoiceFinancials(12000, 20, '5/10', false, true, false)
    expect(res.matrah).toBe(10000)
    expect(res.kdvTutari).toBe(2000)
    expect(res.tevkifatTutari).toBe(1000)
    expect(res.odemeDamgaVergisi).toBe(94.8)
    expect(res.kararPulu).toBe(0)
    expect(res.toplamKesinti).toBe(1094.8)
    expect(res.netOdenecek).toBe(10905.2)
  })

  describe('syncDossierCommissionSnapshots kilitli snapshot koruması', () => {
    const originalElectron = (globalThis as any).window?.electron

    beforeEach(() => {
      ;(globalThis as any).window = (globalThis as any).window || {}
    })

    afterEach(() => {
      if ((globalThis as any).window) {
        ;(globalThis as any).window.electron = originalElectron
      }
    })

    it('kilitli snapshot (snapshot.locked: true) kayıtlarını güncellemez, kilitsiz snapshotları günceller', async () => {
      const updates: Array<{ id: number; json: Record<string, any> }> = []
      const invoke = vi.fn(async (channel: string, sql: string, params: any[]) => {
        if (channel === 'db:query' && sql.includes('FROM DATA_TeminKomisyon')) {
          return {
            success: true,
            data: [
              {
                ad_soyad: 'Ahmet ARI',
                unvan: 'Yeni Harcama Yetkilisi Unvanı',
                gorev: 'Harcama Yetkilisi',
                komisyon_turu: 'Yaklaşık Maliyet'
              }
            ]
          }
        }
        if (channel === 'db:query' && sql.includes('FROM DATA_TeminBelgeSnapshot')) {
          return {
            success: true,
            data: [
              {
                id: 101,
                veri_json: JSON.stringify({
                  snapshot: { locked: true },
                  harcamaYetkilisiAdi: 'Eski Yetkili',
                  harcamaYetkilisiUnvan: 'Tarihsel Unvan'
                })
              },
              {
                id: 102,
                veri_json: JSON.stringify({
                  snapshot: { locked: false },
                  harcamaYetkilisiAdi: 'Eski Yetkili',
                  harcamaYetkilisiUnvan: 'Eski Unvan'
                })
              }
            ]
          }
        }
        if (channel === 'db:run' && sql.includes('UPDATE DATA_TeminBelgeSnapshot')) {
          updates.push({ id: params[1], json: JSON.parse(params[0]) })
          return { success: true, changes: 1 }
        }
        return { success: true, data: [] }
      })

      ;(globalThis as any).window.electron = { ipcRenderer: { invoke } }

      await syncDossierCommissionSnapshots(42)

      // Yalnızca kilitsiz snapshot (102) güncellenmiş, kilitli snapshot (101) korunmuş olmalı
      expect(updates).toHaveLength(1)
      expect(updates[0].id).toBe(102)
      expect(updates[0].json.harcamaYetkilisiAdi).toBe('Ahmet ARI')
      expect(updates[0].json.harcamaYetkilisiUnvan).toBe('Yeni Harcama Yetkilisi Unvanı')
      expect(updates[0].json.harcamaYetkilisiUnvani).toBe('Yeni Harcama Yetkilisi Unvanı')
    })
  })
})
