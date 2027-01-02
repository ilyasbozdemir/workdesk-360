/**
 * Sayıyı 2 ondalıklı standart mali kuruş hassasiyetine güvenle yuvarlar.
 */
export function roundKurus(num: number): number {
  if (isNaN(num) || !isFinite(num)) return 0
  return Math.round((num + Number.EPSILON) * 100) / 100
}

/**
 * Sayıyı belirtilen basamak hassasiyetine göre yuvarlar.
 */
export function roundToPrecision(num: number, decimals: number = 2): number {
  if (isNaN(num) || !isFinite(num)) return 0
  const factor = Math.pow(10, decimals)
  return Math.round((num + Number.EPSILON) * factor) / factor
}
