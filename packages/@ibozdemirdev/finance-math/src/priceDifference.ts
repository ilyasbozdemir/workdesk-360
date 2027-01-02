import { roundKurus } from './rounding.js'

export interface PriceDifferenceComponent {
  key: string
  name: string
  weight: number | null
}

export interface PriceDifferenceParams {
  workAmount: number
  baseIndexes: Record<string, number>
  currentIndexes: Record<string, number>
  customComponents?: PriceDifferenceComponent[]
  customFixedCoefficient?: number
}

export interface PriceDifferenceResult {
  pn: number
  difference: number
  formattedDifference: string
}

/**
 * Genel endeks bazlı fiyat farkı hesabı:
 * F = An * (Pn - 1), Pn = a + ∑ [bi * (In_i / Io_i)]
 */
export function calculateIndexPriceDifference(params: PriceDifferenceParams): PriceDifferenceResult {
  const a = params.customFixedCoefficient ?? 0
  const components = params.customComponents ?? []

  const componentSum = components.reduce((sum, c) => {
    const w = c.weight ?? 0
    const io = params.baseIndexes[c.key]
    const inVal = params.currentIndexes[c.key]
    if (!io || io === 0 || inVal === undefined) return sum
    return sum + w * (inVal / io)
  }, 0)

  const fallbackSum =
    components.length === 0 && Object.keys(params.baseIndexes).length > 0
      ? Object.keys(params.baseIndexes).reduce((sum, key) => {
          const io = params.baseIndexes[key]
          const inVal = params.currentIndexes[key]
          if (!io || io === 0 || inVal === undefined) return sum
          return sum + inVal / io
        }, 0)
      : 0

  const pn = a + (components.length > 0 ? componentSum : fallbackSum)
  const difference = roundKurus(params.workAmount * (pn - 1))

  return {
    pn: Number(pn.toFixed(4)),
    difference,
    formattedDifference: new Intl.NumberFormat('tr-TR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(difference)
  }
}

export interface SimplePriceDifferenceInput {
  amount: number
  baseIndex: number
  currentIndex: number
  coefficient?: number
}

/**
 * Basit tek endeksli fiyat farkı hesabı: F = B * [A * (In / Io - 1)]
 */
export function calculateSimplePriceDifference(input: SimplePriceDifferenceInput): {
  priceDifference: number
  indexChangePercent: number
  totalAmount: number
} {
  const { amount, baseIndex, currentIndex, coefficient = 0.9 } = input
  if (baseIndex <= 0 || amount <= 0) {
    return { priceDifference: 0, indexChangePercent: 0, totalAmount: amount }
  }
  const indexChange = currentIndex / baseIndex - 1
  const priceDifference = roundKurus(amount * (coefficient * indexChange))
  const totalAmount = roundKurus(amount + priceDifference)
  const indexChangePercent = roundKurus(indexChange * 100)
  return { priceDifference, indexChangePercent, totalAmount }
}
