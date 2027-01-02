import { describe, expect, it } from 'vitest'
import {
  calculateIndexPriceDifference,
  calculateSimplePriceDifference,
  faturaNoOlustur,
  hesaplaFatura,
  hesaplaKesinti,
  hesaplaSatirVeKdvGruplari,
  hesaplaTevkifat,
  parseFaturaNoParts,
  roundKurus
} from '../index.js'

describe('@ibozdemirdev/finance-math', () => {
  it('rounds kurus accurately', () => {
    expect(roundKurus(0.1 + 0.2)).toBe(0.3)
  })

  it('calculates percentage, per-mille deductions and withholding', () => {
    expect(hesaplaKesinti(10000, '9,48', 'binde')).toBe(94.8)
    expect(hesaplaKesinti(1000, '20', 'yuzde')).toBe(200)
    expect(hesaplaTevkifat(200, 5, 10)).toBe(100)
  })

  it('calculates invoice lines, VAT groups, and invoice numbers', () => {
    const inv = hesaplaFatura([{ miktar: 2, birimFiyat: 100, kdvOrani: 20 }])
    expect(inv.matrah.toNumber()).toBe(200)
    expect(inv.kdv.toNumber()).toBe(40)
    expect(inv.genelToplam.toNumber()).toBe(240)

    const grouped = hesaplaSatirVeKdvGruplari([{ miktar: 1, birimFiyat: 120, kdvOrani: 20 }], true)
    expect(grouped.toplamMatrah.toNumber()).toBe(100)
    expect(grouped.toplamKdv.toNumber()).toBe(20)

    const no = faturaNoOlustur('abc', 2027, 42)
    expect(no).toBe('ABC2027000000042')
    expect(parseFaturaNoParts(no)).toEqual({ seri: 'ABC', yil: '2027', sira: '000000042' })
  })

  it('calculates index-based and simple price differences', () => {
    const res = calculateIndexPriceDifference({
      workAmount: 100000,
      baseIndexes: { b1: 100 },
      currentIndexes: { b1: 120 },
      customFixedCoefficient: 0.1,
      customComponents: [{ key: 'b1', name: 'Endeks', weight: 0.9 }]
    })
    expect(res.pn).toBe(1.18)
    expect(res.difference).toBe(18000)

    const simple = calculateSimplePriceDifference({
      amount: 100000,
      baseIndex: 100,
      currentIndex: 110,
      coefficient: 0.9
    })
    expect(simple.priceDifference).toBe(9000)
    expect(simple.totalAmount).toBe(109000)
  })
})
