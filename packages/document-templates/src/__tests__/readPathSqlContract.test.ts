import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { resolveAntetAndBirim } from '../previewData/resolveAntetAndBirim'
import { InstitutionalHeaderProvider } from '../header'

const WRITE_SQL_RE = /^\s*(UPDATE|INSERT|DELETE|REPLACE|CREATE|DROP|ALTER)\b/i

describe('D — Read-path SQL sözleşmesi: önizleme/çözümleme zinciri DB yazmaz', () => {
  beforeEach(() => {
    InstitutionalHeaderProvider.clearCache()
    InstitutionalHeaderProvider.setEvrakSayisiResolver(null)
  })

  afterEach(() => {
    InstitutionalHeaderProvider.setEvrakSayisiResolver(null)
    InstitutionalHeaderProvider.clearCache()
  })

  it('resolveAntetAndBirim eksik evrak sayısını çözerken UPDATE/INSERT üretmez', async () => {
    const executed: string[] = []
    const queryExecutor = async (sql: string, _params: any[]): Promise<any[]> => {
      executed.push(sql)
      if (sql.includes('FROM TANIM_Kurum')) {
        return [
          {
            id: 1,
            kurum_adi: 'Test Belediyesi',
            kurum_anteti: '["T.C.","TEST BELEDİYESİ"]',
            detsis_kodu: '96904102',
          },
        ]
      }
      if (sql.includes('SELECT id, temin_no, evrak_sayisi')) {
        return [
          {
            id: 5,
            temin_no: '2026/12',
            evrak_sayisi: '',
            tur: 'mal',
            butce_yili: 2026,
          },
        ]
      }
      return []
    }

    const baseData: Record<string, any> = {}
    await resolveAntetAndBirim(
      baseData,
      {},
      {},
      { id: 5, dosya_acilis_tarihi: '2026-01-10' },
      [],
      queryExecutor,
    )

    expect(baseData.evrakSayisi).toBe('96904102-934.01-2026/12')
    expect(baseData.evrakNo).toBe('96904102-934.01-2026/12')
    expect(executed.length).toBeGreaterThan(0)
    expect(executed.filter((sql) => WRITE_SQL_RE.test(sql))).toEqual([])
    expect(executed.some((sql) => /UPDATE\s+DATA_TeminDosyasi/i.test(sql))).toBe(false)
  })

  it('InstitutionalHeaderProvider.resolve mevcut resmi/kullanıcı evrak sayısını korur ve DB yazmaz', async () => {
    const preservedValues = [
      '96904102-934.01-0042',
      'Z-96904102-934.01-2026/42',
      'Özel Evrak No 77',
    ]

    for (let i = 0; i < preservedValues.length; i++) {
      const dosyaId = 101 + i
      const executed: string[] = []
      const queryExecutor = async (sql: string): Promise<any[]> => {
        executed.push(sql)
        if (sql.includes('SELECT key, value FROM settings')) return []
        if (sql.includes('FROM DATA_TeminDosyasi d')) {
          return [
            {
              id: dosyaId,
              temin_no: '2026/42',
              evrak_sayisi: preservedValues[i],
              konu: 'Test',
              butce_yili: 2026,
              birim_adi: 'Fen İşleri Müdürlüğü',
            },
          ]
        }
        if (sql.includes('FROM TANIM_Kurum')) {
          return [
            {
              id: 1,
              kurum_adi: 'Test Belediyesi',
              kurum_anteti: '["T.C.","TEST BELEDİYESİ"]',
            },
          ]
        }
        return []
      }

      const resolved = await InstitutionalHeaderProvider.resolve(dosyaId, queryExecutor)

      expect(resolved.evrakSayisi).toBe(preservedValues[i].replace(/^Z-/i, ''))
      expect(executed.filter((sql) => WRITE_SQL_RE.test(sql))).toEqual([])
    }
  })

  it('InstitutionalHeaderProvider.resolve yalnızca eski otomatik yyyy/n kopyasında resolver çalıştırır, UPDATE yine yoktur', async () => {
    const executed: string[] = []
    const resolverSpy = async () => {
      executed.push('RESOLVER_CALLED')
      return '96904102-934.01-0042'
    }
    InstitutionalHeaderProvider.setEvrakSayisiResolver(resolverSpy)

    const queryExecutor = async (sql: string): Promise<any[]> => {
      executed.push(sql)
      if (sql.includes('SELECT key, value FROM settings')) return []
      if (sql.includes('FROM DATA_TeminDosyasi d')) {
        return [
          {
            id: 104,
            temin_no: '2026/42',
            evrak_sayisi: '2026/42',
            konu: 'Test',
            butce_yili: 2026,
            birim_adi: 'Fen İşleri Müdürlüğü',
          },
        ]
      }
      if (sql.includes('FROM TANIM_Kurum')) {
        return [
          {
            id: 1,
            kurum_adi: 'Test Belediyesi',
            kurum_anteti: '["T.C.","TEST BELEDİYESİ"]',
          },
        ]
      }
      return []
    }

    const resolved = await InstitutionalHeaderProvider.resolve(104, queryExecutor)

    expect(executed).toContain('RESOLVER_CALLED')
    expect(resolved.evrakSayisi).toBe('96904102-934.01-0042')
    expect(executed.filter((sql) => WRITE_SQL_RE.test(sql))).toEqual([])
  })
})
