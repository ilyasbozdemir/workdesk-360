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

export function calculateInvoiceFinancials(
  brutTutar: number,
  kdvOrani: number,
  tevkifatOrani: string = 'Yok',
  kararPuluUygula: boolean = false,
  damgaVergisiUygula: boolean = true,
  sozlesmeDamgaVergisiUygula: boolean = false
): InvoiceFinancialsResult {
  const brutMoney = brutTutar > 0 ? Money.fromTL(brutTutar.toFixed(2)) : Money.ZERO
  const kdvPayda = Math.round(100 + kdvOrani)
  const matrahMoney =
    brutMoney.isZero() || kdvPayda <= 0 ? Money.ZERO : brutMoney.mulRate(100, kdvPayda, 'yariYukari')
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
