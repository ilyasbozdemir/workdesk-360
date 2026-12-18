// ─── Yardımcı Fatura ve Mali Kesinti Hesaplama Fonksiyonu ─────────────────────
// 5018 & 4734 Kamu Mali Yönetimi ve Damga Vergisi Kanunu Standartları
// Kuruş hassasiyeti için @temin360/direct-procurement-core Money kullanılır.

import { Money } from '@temin360/direct-procurement-core'

export interface InvoiceFinancialsResult {
  matrah: number
  kdvTutari: number
  tevkifatTutari: number
  odemeDamgaVergisi: number
  sozlesmeDamgaVergisi: number
  damgaVergisi: number
  kararPulu: number
  toplamKesinti: number
  netOdenecek: number
}

const TEVKIFAT_RATES: Record<string, [number, number]> = {
  '2/10': [2, 10],
  '3/10': [3, 10],
  '4/10': [4, 10],
  '5/10': [5, 10],
  '7/10': [7, 10],
  '9/10': [9, 10],
  Tam: [1, 1]
}

const toTL = (m: Money): number => Number(m.kurus) / 100

/**
 * Geçersiz finansal girdileri (NaN, Infinity, negatif) sessizce 0'a çekmek yerine
 * açık RangeError fırlatarak hatalı mali hesaplamayı durdurur.
 * Geçerli sıfır ve küsuratlı değerler kuruş hassasiyetiyle korunur.
 */
function assertValidMoney(amount: number, label: string): Money {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    throw new RangeError(`Geçersiz finansal tutar (${label}): sonlu bir sayı olmalıdır (gelen: ${String(amount)}).`)
  }
  if (amount < 0) {
    throw new RangeError(`Geçersiz finansal tutar (${label}): negatif olamaz (gelen: ${amount}).`)
  }
  if (amount === 0) {
    return Money.ZERO
  }
  return Money.fromTL(amount.toFixed(2))
}

function assertValidKdvOrani(kdvOrani: number): number {
  if (typeof kdvOrani !== 'number' || !Number.isFinite(kdvOrani) || kdvOrani < 0 || kdvOrani > 100) {
    throw new RangeError(
      `Geçersiz KDV oranı: 0 ile 100 arasında sonlu bir sayı olmalıdır (gelen: ${String(kdvOrani)}).`
    )
  }
  return kdvOrani
}

/**
 * KDV DAHİL fatura/ödeme tutarından matrah, KDV, tevkifat ve damga vergisi kesintilerini hesaplar.
 * Küsuratlı KDV oranlarını (örn. %1,5, %8,5) 100x ölçekleyerek kayıpsız işler.
 */
export function calculateInvoiceFinancials(
  brutTutar: number,
  kdvOrani: number,
  tevkifatOrani: string = 'Yok',
  kararPuluUygula: boolean = false,
  damgaVergisiUygula: boolean = true,
  sozlesmeDamgaVergisiUygula: boolean = false
): InvoiceFinancialsResult {
  const brutMoney = assertValidMoney(brutTutar, 'brutTutar')
  const safeKdv = assertValidKdvOrani(kdvOrani)
  const kdvPaydaScaled = Math.round((100 + safeKdv) * 100)
  const matrahMoney = brutMoney.isZero()
    ? Money.ZERO
    : brutMoney.mulRate(10000, kdvPaydaScaled, 'yariYukari')
  const kdvMoney = brutMoney.minus(matrahMoney)

  // Tevkifat Hesaplama
  const tevkifatRate = TEVKIFAT_RATES[tevkifatOrani]
  const tevkifatMoney = tevkifatRate
    ? kdvMoney.mulRate(tevkifatRate[0], tevkifatRate[1], 'yariYukari')
    : Money.ZERO

  // 1) Ödeme Emri / Fatura Damga Vergisi (488 S.K. Tablo IV/1-a binde 9,48 - KDV hariç matrah üzerinden)
  const odemeDamgaMoney = damgaVergisiUygula
    ? matrahMoney.mulRate(948, 100000, 'yariYukari')
    : Money.ZERO
  // 2) Sözleşme Damga Vergisi (488 S.K. Tablo I/A-1 binde 9,48 - Dosyada sözleşme varsa tahsil edilir)
  const sozlesmeDamgaMoney = sozlesmeDamgaVergisiUygula
    ? matrahMoney.mulRate(948, 100000, 'yariYukari')
    : Money.ZERO
  const damgaMoney = odemeDamgaMoney.plus(sozlesmeDamgaMoney)
  // Karar Pulu (binde 5,69 - matrah üzerinden; Doğrudan Teminde uygulanmaz)
  const kararPuluMoney = kararPuluUygula
    ? matrahMoney.mulRate(569, 100000, 'yariYukari')
    : Money.ZERO

  const toplamKesintiMoney = damgaMoney.plus(kararPuluMoney).plus(tevkifatMoney)
  const netOdenecekMoney = brutMoney.minus(toplamKesintiMoney)

  return {
    matrah: toTL(matrahMoney),
    kdvTutari: toTL(kdvMoney),
    tevkifatTutari: toTL(tevkifatMoney),
    odemeDamgaVergisi: toTL(odemeDamgaMoney),
    sozlesmeDamgaVergisi: toTL(sozlesmeDamgaMoney),
    damgaVergisi: toTL(damgaMoney),
    kararPulu: toTL(kararPuluMoney),
    toplamKesinti: toTL(toplamKesintiMoney),
    netOdenecek: toTL(netOdenecekMoney)
  }
}

/**
 * KDV HARİÇ matrah (brüt hak ediş/sözleşme tutarı) üzerinden KDV, tevkifat, damga vergisi ve net ödenecek tutarı hesaplar.
 * MİF/ÖEB üretim ekranları ve BKMYBS servisi tarafından kullanılır.
 */
export function calculateKdvExclusiveInvoiceFinancials(
  matrahTutar: number,
  kdvOrani: number,
  tevkifatOrani: string = 'Yok',
  kararPuluUygula: boolean = false,
  damgaVergisiUygula: boolean = true,
  sozlesmeDamgaVergisiUygula: boolean = false
): InvoiceFinancialsResult {
  const matrahMoney = assertValidMoney(matrahTutar, 'matrahTutar')
  const safeKdv = assertValidKdvOrani(kdvOrani)
  const kdvPayScaled = Math.round(safeKdv * 100)
  const kdvMoney =
    matrahMoney.isZero() || kdvPayScaled === 0
      ? Money.ZERO
      : matrahMoney.mulRate(kdvPayScaled, 10000, 'yariYukari')

  const tevkifatRate = TEVKIFAT_RATES[tevkifatOrani]
  const tevkifatMoney = tevkifatRate
    ? kdvMoney.mulRate(tevkifatRate[0], tevkifatRate[1], 'yariYukari')
    : Money.ZERO

  const odemeDamgaMoney = damgaVergisiUygula
    ? matrahMoney.mulRate(948, 100000, 'yariYukari')
    : Money.ZERO
  const sozlesmeDamgaMoney = sozlesmeDamgaVergisiUygula
    ? matrahMoney.mulRate(948, 100000, 'yariYukari')
    : Money.ZERO
  const damgaMoney = odemeDamgaMoney.plus(sozlesmeDamgaMoney)
  const kararPuluMoney = kararPuluUygula
    ? matrahMoney.mulRate(569, 100000, 'yariYukari')
    : Money.ZERO

  const toplamKesintiMoney = damgaMoney.plus(kararPuluMoney).plus(tevkifatMoney)
  const netOdenecekMoney = matrahMoney.plus(kdvMoney).minus(toplamKesintiMoney)

  return {
    matrah: toTL(matrahMoney),
    kdvTutari: toTL(kdvMoney),
    tevkifatTutari: toTL(tevkifatMoney),
    odemeDamgaVergisi: toTL(odemeDamgaMoney),
    sozlesmeDamgaVergisi: toTL(sozlesmeDamgaMoney),
    damgaVergisi: toTL(damgaMoney),
    kararPulu: toTL(kararPuluMoney),
    toplamKesinti: toTL(toplamKesintiMoney),
    netOdenecek: toTL(netOdenecekMoney)
  }
}
