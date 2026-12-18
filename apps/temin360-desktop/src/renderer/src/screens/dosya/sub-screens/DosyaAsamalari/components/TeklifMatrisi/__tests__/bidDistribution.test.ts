import { describe, expect, it } from 'vitest'
import Decimal from 'decimal.js'
import { computeUnitPriceFromRowTotal, distributeTotalAcrossItems } from '../bidDistribution'

describe('bidDistribution (Parçadan Bütüne / Bütünden Parçaya)', () => {
  it('satır toplamından birim fiyatı ROUND_HALF_UP 4 ondalıkla hesaplar', () => {
    expect(computeUnitPriceFromRowTotal(31, 3)).toBe(10.3333)
    expect(computeUnitPriceFromRowTotal(100, 4)).toBe(25)
    expect(computeUnitPriceFromRowTotal(0, 5)).toBe(0)
  })

  it('genel toplamı mevcut teklif ağırlıklarına göre kalemlere dağıtır', () => {
    const items = [
      { id: 1, miktar: 10 },
      { id: 2, miktar: 5 }
    ]
    // Mevcut toplam = 10*10 + 5*20 = 200 (%50 / %50)
    const unitPrices = distributeTotalAcrossItems(400, items, { 1: 10, 2: 20 })
    expect(unitPrices[1]).toBe(20)
    expect(unitPrices[2]).toBe(40)
  })

  it('mevcut fiyat yoksa eşit dağılımla genel toplamı kalemlere böler', () => {
    const items = [
      { id: 1, miktar: 2 },
      { id: 2, miktar: 4 }
    ]
    const unitPrices = distributeTotalAcrossItems(100, items, {})
    const sum = new Decimal(unitPrices[1])
      .times(2)
      .plus(new Decimal(unitPrices[2]).times(4))
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toNumber()
    expect(sum).toBe(100)
  })
})
