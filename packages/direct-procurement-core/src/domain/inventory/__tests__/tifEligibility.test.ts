import { describe, expect, it } from 'vitest'
import { validateTifEligibility } from '../tifEligibility'

describe('validateTifEligibility', () => {
  it('mal alımında ambar, ad, miktar ve taşınır kodu doluysa onaylar', () => {
    const res = validateTifEligibility({
      procurementType: 'mal',
      ambarId: 1,
      items: [
        {
          kalem_adi: 'A4 Fotokopi Kağıdı',
          tipi: 'Mal',
          tasinir_kodu: '150.01.01',
          miktar: 10
        }
      ]
    })
    expect(res.eligible).toBe(true)
    expect(res.issues).toHaveLength(0)
  })

  it.each(['hizmet', 'Hizmet', 'lisans', 'yapim_isi', 'Yapım', 'danismanlik'])(
    '%s türündeki dosya için TİF üretimini engeller',
    (procurementType) => {
      const res = validateTifEligibility({
        procurementType,
        ambarId: 1,
        items: [{ kalem_adi: 'Test', tasinir_kodu: '150.01.01', miktar: 1 }]
      })
      expect(res.eligible).toBe(false)
      expect(res.issues.some((i) => i.code === 'NON_GOODS_PROCUREMENT')).toBe(true)
    }
  )

  it('mal dosyasında hizmet/lisans/yapım kalemi varsa TİF üretimini engeller', () => {
    const res = validateTifEligibility({
      procurementType: 'mal',
      ambarId: 1,
      items: [{ kalem_adi: 'Yıllık Lisans', tipi: 'Lisans', tasinir_kodu: '260.01', miktar: 1 }]
    })
    expect(res.eligible).toBe(false)
    expect(res.issues.some((i) => i.code === 'NON_GOODS_ITEM')).toBe(true)
  })

  it('taşınır kodu veya ambar eksik olduğunda TİF üretimini engeller', () => {
    const res = validateTifEligibility({
      procurementType: 'mal',
      ambarId: '',
      items: [{ kalem_adi: 'Klasör', tipi: 'Mal', tasinir_kodu: '   ', miktar: 5 }]
    })
    expect(res.eligible).toBe(false)
    expect(res.issues.some((i) => i.code === 'MISSING_AMBAR')).toBe(true)
    expect(res.issues.some((i) => i.code === 'MISSING_TASINIR_KODU')).toBe(true)
  })
})
