import { describe, expect, it, vi } from 'vitest'
import { evaluateDossierPricing } from '@temin360/direct-procurement-core'
import { fetchCanonicalDossierPricing, SqlExecutor } from '../dossierPriceSyncService'
import { resolveResenWinner } from '../winnerSyncService'

interface FixtureDossier {
  dosya: {
    id: number
    firma_id?: number | null
    hesaplama_esasi?: string
    yaklasik_maliyet?: number
    kdv?: number
  }
  kalemler: Array<{
    id: number
    sira_no?: number
    kalem_adi: string
    miktar: number | string | null | undefined
    kdv_orani?: number
  }>
  firmalar: Array<{
    id: number
    firma_id?: number | null
    unvan: string
    teklif_toplami_kurus?: number | null
    teklif_toplami_try_kurus?: number | null
    para_birimi?: string
    kur?: number | null
    teklif_durumu?: string
    aktif_mi?: number
  }>
  teklifler: Array<{
    id: number
    temin_kalem_id: number
    temin_firma_id: number
    birim_fiyat: number
  }>
}

function createFixtureExecutor(fixture: FixtureDossier): {
  executor: SqlExecutor
  runSpy: ReturnType<typeof vi.fn>
} {
  const { dosya, kalemler, firmalar, teklifler } = fixture
  const runSpy = vi.fn().mockResolvedValue({ success: true })

  const executor: SqlExecutor = {
    query: async (sql: string) => {
      const normalized = sql.replace(/\s+/g, ' ').trim()

      // P1 güvencesi: resolveResenWinner artık SQL SUM(birim_fiyat * miktar) ÇALIŞTIRMAMALI
      if (normalized.includes('SUM(kt.birim_fiyat * COALESCE(k.miktar, 1))')) {
        throw new Error('P1 ihlali: SQL içinde SUM(birim_fiyat * miktar) çalıştırıldı!')
      }

      if (normalized.includes('FROM DATA_TeminDosyasi')) {
        return {
          success: true,
          data: [
            {
              id: dosya.id,
              firma_id: dosya.firma_id ?? null,
              hesaplama_esasi: dosya.hesaplama_esasi ?? 'Ortalama fiyat esasına göre',
              yaklasik_maliyet_hesaplamasi: null,
              yaklasik_maliyet: dosya.yaklasik_maliyet ?? 0,
              kdv: dosya.kdv ?? 20,
              sablon_tercihleri: null,
              temin_usulu: '22/d'
            }
          ]
        }
      }

      if (normalized.includes('FROM DATA_TeminKalem WHERE temin_dosya_id = ?')) {
        return {
          success: true,
          data: kalemler.map((k, idx) => ({
            id: k.id,
            temin_dosya_id: dosya.id,
            sira_no: k.sira_no ?? idx + 1,
            kalem_adi: k.kalem_adi,
            miktar: k.miktar,
            birim: 'Adet',
            kdv_orani: k.kdv_orani ?? 20
          }))
        }
      }

      if (normalized.includes('FROM DATA_TeminKalemTeklif')) {
        return {
          success: true,
          data: teklifler.map((t) => ({
            id: t.id,
            temin_dosya_id: dosya.id,
            temin_kalem_id: t.temin_kalem_id,
            temin_firma_id: t.temin_firma_id,
            birim_fiyat: t.birim_fiyat,
            kdv_tutari: 0,
            teklif_verildi_mi: t.birim_fiyat > 0 ? 1 : 0
          }))
        }
      }

      if (normalized.includes('FROM DATA_TeminFirma df')) {
        return {
          success: true,
          data: firmalar.map((f) => ({
            id: f.id,
            temin_firma_id: f.id,
            firma_id: f.firma_id ?? f.id * 10,
            master_firma_id: f.firma_id ?? f.id * 10,
            unvan: f.unvan,
            resolved_unvan: f.unvan,
            vergi_no: `100000000${f.id}`,
            resolved_vergi_no: `100000000${f.id}`,
            telefon: '',
            resolved_telefon: '',
            email: '',
            resolved_email: '',
            yetkili: '',
            resolved_yetkili: '',
            yasaklilik_durumu: null,
            teklif_durumu: f.teklif_durumu ?? 'Teklif Verdi',
            kazandi_mi: f.teklif_durumu === 'Kazandı' ? 1 : 0,
            kazanan_mi: f.teklif_durumu === 'Kazandı' ? 1 : 0,
            teklif_verdi_mi: 1,
            teklif_toplami_kurus: f.teklif_toplami_kurus ?? null,
            teklif_toplami_try_kurus: f.teklif_toplami_try_kurus ?? null,
            teklif_toplami:
              f.teklif_toplami_kurus !== null && f.teklif_toplami_kurus !== undefined
                ? Math.round(f.teklif_toplami_kurus) / 100
                : 0,
            para_birimi: f.para_birimi ?? 'TRY',
            kur: f.kur === undefined ? 1 : f.kur,
            aktif_mi: f.aktif_mi ?? 1
          }))
        }
      }

      if (normalized.includes('FROM DATA_TeminBelgeSnapshot')) {
        return { success: true, data: [] }
      }

      return { success: true, data: [] }
    },
    run: runSpy,
    transaction: async () => ({ success: true, changes: 0 })
  }

  return { executor, runSpy }
}

function buildBidsMap(teklifler: FixtureDossier['teklifler']): Record<string, number> {
  const bids: Record<string, number> = {}
  for (const t of [...teklifler].sort((a, b) => a.id - b.id)) {
    bids[`${t.temin_kalem_id}_${t.temin_firma_id}`] = t.birim_fiyat
  }
  return bids
}

async function runAllThree(fixture: FixtureDossier) {
  const { executor, runSpy } = createFixtureExecutor(fixture)
  const bids = buildBidsMap(fixture.teklifler)

  const domainEval = evaluateDossierPricing({
    items: fixture.kalemler.map((k) => ({ id: k.id, miktar: k.miktar })),
    firms: fixture.firmalar.map((f) => ({
      id: f.id,
      firma_id: f.firma_id ?? f.id * 10,
      unvan: f.unvan,
      para_birimi: f.para_birimi ?? 'TRY',
      kur: f.kur === undefined ? 1 : f.kur,
      teklif_toplami_kurus: f.teklif_toplami_kurus ?? null,
      teklif_toplami_try_kurus: f.teklif_toplami_try_kurus ?? null,
      teklif_durumu: f.teklif_durumu ?? 'Teklif Verdi'
    })),
    bids,
    hesaplamaEsasi: fixture.dosya.hesaplama_esasi ?? 'Ortalama fiyat esasına göre'
  })

  const canonical = await fetchCanonicalDossierPricing(fixture.dosya.id, executor)
  const resen = await resolveResenWinner(fixture.dosya.id, executor, false)

  return { domainEval, canonical, resen, runSpy }
}

describe('P1 Tek Hesaplama Otoritesi Eşdeğerliği (evaluateDossierPricing === fetchCanonicalDossierPricing === resolveResenWinner)', () => {
  it('1. Ondalıklı miktar (2.55 x 10.15 + 1.3333 x 30.00): üç yol da aynı sonucu verir', async () => {
    const fixture: FixtureDossier = {
      dosya: { id: 1, hesaplama_esasi: 'Ortalama fiyat esasına göre' },
      kalemler: [
        { id: 101, kalem_adi: 'Kablo (m)', miktar: 2.55 },
        { id: 102, kalem_adi: 'Boya (kg)', miktar: 1.3333 }
      ],
      firmalar: [
        { id: 1, unvan: 'Firma A' },
        { id: 2, unvan: 'Firma B' }
      ],
      teklifler: [
        { id: 1, temin_kalem_id: 101, temin_firma_id: 1, birim_fiyat: 10.15 },
        { id: 2, temin_kalem_id: 101, temin_firma_id: 2, birim_fiyat: 10.2 },
        { id: 3, temin_kalem_id: 102, temin_firma_id: 1, birim_fiyat: 30.0 },
        { id: 4, temin_kalem_id: 102, temin_firma_id: 2, birim_fiyat: 30.05 }
      ]
    }

    const { domainEval, canonical, resen, runSpy } = await runAllThree(fixture)

    expect(domainEval.firms[0].calculatedTotal).toBe(65.88)
    expect(canonical.firmalar[0].teklif_toplami).toBe(65.88)
    expect(resen.winner?.temin_firma_id).toBe(1)
    expect(resen.winner?.calculated_teklif).toBe(65.88)
    expect(domainEval.approximateCost.computedTotal).toBe(65.98)
    expect(canonical.toplamYaklasikMaliyet).toBe(65.98)
    expect(runSpy).not.toHaveBeenCalled()
  })

  it('2. Boş miktar (null, "", 0): üç yol da sessizce 1 yapmaz ve validationIssues üretir', async () => {
    const fixture: FixtureDossier = {
      dosya: { id: 2, hesaplama_esasi: 'Ortalama fiyat esasına göre' },
      kalemler: [
        { id: 201, kalem_adi: 'Kalem NULL', miktar: null },
        { id: 202, kalem_adi: 'Kalem Boş String', miktar: '' },
        { id: 203, kalem_adi: 'Kalem Sıfır', miktar: 0 }
      ],
      firmalar: [
        { id: 1, unvan: 'Firma A' },
        { id: 2, unvan: 'Firma B' }
      ],
      teklifler: [
        { id: 1, temin_kalem_id: 201, temin_firma_id: 1, birim_fiyat: 100 },
        { id: 2, temin_kalem_id: 202, temin_firma_id: 1, birim_fiyat: 200 },
        { id: 3, temin_kalem_id: 203, temin_firma_id: 1, birim_fiyat: 300 },
        { id: 4, temin_kalem_id: 201, temin_firma_id: 2, birim_fiyat: 120 },
        { id: 5, temin_kalem_id: 202, temin_firma_id: 2, birim_fiyat: 220 },
        { id: 6, temin_kalem_id: 203, temin_firma_id: 2, birim_fiyat: 320 }
      ]
    }

    const { domainEval, canonical, resen, runSpy } = await runAllThree(fixture)

    expect(domainEval.firms[0].calculatedTotal).toBe(0)
    expect(canonical.firmalar[0].teklif_toplami).toBe(0)
    expect(canonical.validationIssues?.map((i) => i.code)).toEqual([
      'INVALID_QUANTITY_NULL',
      'INVALID_QUANTITY_EMPTY',
      'INVALID_QUANTITY_ZERO'
    ])
    expect(resen.winner).toBeNull()
    expect(canonical.kazananFirma).toBeNull()
    expect(runSpy).not.toHaveBeenCalled()
  })

  it('3. Dövizli teklif (100 USD x 35 = 3.500 TL vs 2.000 TL) ve eksik kur: üç yol da TRY firmasını seçer', async () => {
    const validFx: FixtureDossier = {
      dosya: { id: 3, hesaplama_esasi: 'En Düşük fiyat esasına göre' },
      kalemler: [{ id: 301, kalem_adi: 'Sunucu', miktar: 1 }],
      firmalar: [
        { id: 1, unvan: 'Firma USD', para_birimi: 'USD', kur: 35.0 },
        { id: 2, unvan: 'Firma TRY', para_birimi: 'TRY', kur: 1.0 }
      ],
      teklifler: [
        { id: 1, temin_kalem_id: 301, temin_firma_id: 1, birim_fiyat: 100 },
        { id: 2, temin_kalem_id: 301, temin_firma_id: 2, birim_fiyat: 2000 }
      ]
    }

    const r1 = await runAllThree(validFx)
    expect(r1.domainEval.winner.firmaId).toBe(2)
    expect(r1.canonical.kazananFirma?.temin_firma_id).toBe(2)
    expect(r1.resen.winner?.temin_firma_id).toBe(2)
    expect(r1.canonical.kazananTeklifToplami).toBe(2000)
    expect(r1.resen.winner?.calculated_teklif).toBe(2000)
    expect(r1.runSpy).not.toHaveBeenCalled()

    // Eksik kur (null) durumunda USD firması kazanan olamaz!
    const missingKur: FixtureDossier = {
      ...validFx,
      firmalar: [
        { id: 1, unvan: 'Firma USD Eksik Kur', para_birimi: 'USD', kur: null },
        { id: 2, unvan: 'Firma TRY', para_birimi: 'TRY', kur: 1.0 }
      ]
    }
    const r2 = await runAllThree(missingKur)
    expect(r2.domainEval.winner.firmaId).toBe(2)
    expect(r2.canonical.kazananFirma?.temin_firma_id).toBe(2)
    expect(r2.resen.winner?.temin_firma_id).toBe(2)
    expect(r2.canonical.validationIssues?.some((i) => i.code === 'INVALID_EXCHANGE_RATE')).toBe(true)
  })

  it('4. Yakın teklifler (10.004 vs 10.001, miktar 1): üç yol da aynı kazananı ve eşitliği bildirir', async () => {
    const fixture: FixtureDossier = {
      dosya: { id: 4, hesaplama_esasi: 'En Düşük fiyat esasına göre' },
      kalemler: [{ id: 401, kalem_adi: 'Vida', miktar: 1 }],
      firmalar: [
        { id: 1, unvan: 'Firma A (10.004)' },
        { id: 2, unvan: 'Firma B (10.001)' }
      ],
      teklifler: [
        { id: 1, temin_kalem_id: 401, temin_firma_id: 1, birim_fiyat: 10.004 },
        { id: 2, temin_kalem_id: 401, temin_firma_id: 2, birim_fiyat: 10.001 }
      ]
    }

    const { domainEval, canonical, resen, runSpy } = await runAllThree(fixture)

    expect(domainEval.winner.firmaId).toBe(1)
    expect(canonical.kazananFirma?.temin_firma_id).toBe(1)
    expect(resen.winner?.temin_firma_id).toBe(1)
    expect(domainEval.winner.tiedFirmaIds).toEqual([2])
    expect(canonical.tiedFirmaIds).toEqual([2])
    expect(canonical.hasTie).toBe(true)
    expect(resen.tiedFirmaIds).toEqual([2])
    expect(resen.hasTie).toBe(true)
    expect(runSpy).not.toHaveBeenCalled()
  })

  it('5. 10,00 / 10,00 / 10,01 x 1.000 (Ortalama): üç yol da 10.003,33 TL ve eşitliği üretir', async () => {
    const fixture: FixtureDossier = {
      dosya: { id: 5, hesaplama_esasi: 'Ortalama fiyat esasına göre' },
      kalemler: [{ id: 501, kalem_adi: 'Karton Kutu', miktar: 1000 }],
      firmalar: [
        { id: 1, unvan: 'Firma A (10,00)' },
        { id: 2, unvan: 'Firma B (10,00)' },
        { id: 3, unvan: 'Firma C (10,01)' }
      ],
      teklifler: [
        { id: 1, temin_kalem_id: 501, temin_firma_id: 1, birim_fiyat: 10.0 },
        { id: 2, temin_kalem_id: 501, temin_firma_id: 2, birim_fiyat: 10.0 },
        { id: 3, temin_kalem_id: 501, temin_firma_id: 3, birim_fiyat: 10.01 }
      ]
    }

    const { domainEval, canonical, resen, runSpy } = await runAllThree(fixture)

    expect(domainEval.approximateCost.computedTotal).toBe(10003.33)
    expect(canonical.toplamYaklasikMaliyet).toBe(10003.33)
    expect(domainEval.winner.firmaId).toBe(1)
    expect(canonical.kazananFirma?.temin_firma_id).toBe(1)
    expect(resen.winner?.temin_firma_id).toBe(1)
    expect(canonical.tiedFirmaIds).toEqual([2])
    expect(resen.tiedFirmaIds).toEqual([2])
    expect(runSpy).not.toHaveBeenCalled()
  })

  it('6. Medyan fiyat esası (10,00 / 10,01 x 1.000): CanonicalPricingBasis ve fetchCanonicalDossierPricing uyumlu', async () => {
    const fixture: FixtureDossier = {
      dosya: { id: 6, hesaplama_esasi: 'Medyan fiyat esasına göre' },
      kalemler: [{ id: 601, kalem_adi: 'Dosya Klasörü', miktar: 1000 }],
      firmalar: [
        { id: 1, unvan: 'Firma A (10,00)' },
        { id: 2, unvan: 'Firma B (10,01)' }
      ],
      teklifler: [
        { id: 1, temin_kalem_id: 601, temin_firma_id: 1, birim_fiyat: 10.0 },
        { id: 2, temin_kalem_id: 601, temin_firma_id: 2, birim_fiyat: 10.01 }
      ]
    }

    const { domainEval, canonical, resen, runSpy } = await runAllThree(fixture)

    expect(canonical.hesaplamaEsasi).toBe('Medyan fiyat esasına göre')
    expect(domainEval.pricingBasis).toBe('medyan')
    expect(domainEval.approximateCost.computedTotal).toBe(10005)
    expect(canonical.toplamYaklasikMaliyet).toBe(10005)
    expect(resen.winner?.temin_firma_id).toBe(1)
    expect(runSpy).not.toHaveBeenCalled()
  })
})
