import { describe, expect, it } from 'vitest'
import { calculateKdvTevkifat } from '../turkishCalculationUtils'

describe('calculateKdvTevkifat (P0.1)', () => {
  it('geçersiz veya katalogda olmayan oranda sessiz fallback yerine RangeError fırlatır', () => {
    expect(() =>
      calculateKdvTevkifat({
        tutar: 100000,
        kdvOrani: 20,
        tevkifatPay: 3,
        tevkifatPayda: 10,
        tutarTuru: 'HARIC'
      })
    ).toThrow(RangeError)
  })

  it('bilinmeyen ruleId verildiğinde RangeError fırlatır', () => {
    expect(() =>
      calculateKdvTevkifat({
        tutar: 100000,
        kdvOrani: 20,
        tevkifatPay: 5,
        tevkifatPayda: 10,
        tutarTuru: 'HARIC',
        ruleId: 'bilinmeyen_kural'
      })
    ).toThrow(RangeError)
  })

  it('geçerli ruleId ve oranla doğru hesaplama yapar', () => {
    const res = calculateKdvTevkifat({
      tutar: 100000,
      kdvOrani: 20,
      tevkifatPay: 4,
      tevkifatPayda: 10,
      tutarTuru: 'HARIC',
      ruleId: 'yapim_isleri',
      invoiceDate: '2027-01-01'
    })
    expect(res.matrah).toBe(100000)
    expect(res.hesaplananKdv).toBe(20000)
    expect(res.tevkifEdilenKdv).toBe(8000)
    expect(res.saticiyaOdenecekToplam).toBe(112000)
  })
})
