import Decimal from 'decimal.js'

export interface DistributableBidItem {
  id: number
  miktar: number
  yaklasik_birim_fiyat?: number | null
}

/**
 * Satır toplam tutarından birim fiyat hesaplar (ROUND_HALF_UP, 4 ondalık).
 */
export function computeUnitPriceFromRowTotal(rowTotal: number, qty: number): number {
  if (!Number.isFinite(rowTotal) || rowTotal <= 0 || !Number.isFinite(qty) || qty <= 0) {
    return 0
  }
  return new Decimal(rowTotal)
    .div(new Decimal(qty))
    .toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
    .toNumber()
}

/**
 * Firma genel teklif toplamını kalemlere ağırlıklı olarak dağıtır (Bütünden Parçaya).
 * Öncelik: 1) Mevcut teklif satır ağırlığı, 2) Yaklaşık maliyet ağırlığı, 3) Eşit dağılım.
 */
export function distributeTotalAcrossItems(
  targetTotal: number,
  items: DistributableBidItem[],
  existingUnitPrices: Record<number, number> = {}
): Record<number, number> {
  const result: Record<number, number> = {}
  const activeItems = items.filter((k) => Number(k.miktar) > 0)
  if (activeItems.length === 0) return result

  if (!Number.isFinite(targetTotal) || targetTotal <= 0) {
    for (const k of activeItems) result[k.id] = 0
    return result
  }

  const targetDec = new Decimal(targetTotal).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)

  // Ağırlık kaynağı belirle
  const existingWeights = activeItems.map((k) => {
    const p = Number(existingUnitPrices[k.id] || 0)
    return p > 0 ? new Decimal(p).times(new Decimal(k.miktar)) : new Decimal(0)
  })
  const hasExisting = existingWeights.some((w) => w.gt(0))

  const approxWeights = activeItems.map((k) => {
    const p = Number(k.yaklasik_birim_fiyat || 0)
    return p > 0 ? new Decimal(p).times(new Decimal(k.miktar)) : new Decimal(0)
  })
  const hasApprox = approxWeights.some((w) => w.gt(0))

  const weights = hasExisting
    ? existingWeights
    : hasApprox
      ? approxWeights
      : activeItems.map(() => new Decimal(1))

  const totalWeight = weights.reduce((acc, w) => acc.plus(w), new Decimal(0))
  if (totalWeight.lte(0)) return result

  let allocatedLineSum = new Decimal(0)
  const lineTotals: Decimal[] = []

  for (let i = 0; i < activeItems.length; i++) {
    if (i === activeItems.length - 1) {
      const remainder = targetDec.minus(allocatedLineSum)
      lineTotals.push(remainder.gt(0) ? remainder : new Decimal(0))
    } else {
      const share = targetDec
        .times(weights[i])
        .div(totalWeight)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      lineTotals.push(share)
      allocatedLineSum = allocatedLineSum.plus(share)
    }
  }

  for (let i = 0; i < activeItems.length; i++) {
    const qtyDec = new Decimal(activeItems[i].miktar)
    result[activeItems[i].id] = lineTotals[i]
      .div(qtyDec)
      .toDecimalPlaces(4, Decimal.ROUND_HALF_UP)
      .toNumber()
  }

  return result
}
