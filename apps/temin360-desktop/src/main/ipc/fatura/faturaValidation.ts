import Decimal from 'decimal.js'
import type { FaturaTuru } from '../../../shared/types/fatura'

export interface NormalizedFaturaNumberResult {
  orijinal: string
  normalize: string
  seriKodu: string | null
  siraNo: string | null
  faturaYili: number
}

/**
 * Fatura tarihinden (YYYY-MM-DD) kayda esas takvim yılını türetir.
 * Bugünün yılı otomatik olarak esas alınmaz.
 */
export function deriveFaturaYili(faturaTarihi: string): number {
  const raw = String(faturaTarihi ?? '').trim()
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) {
    throw new Error('Fatura tarihi YYYY-AA-GG formatında geçerli bir tarih olmalıdır.')
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const dt = new Date(Date.UTC(year, month - 1, day))
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() + 1 !== month ||
    dt.getUTCDate() !== day
  ) {
    throw new Error('Geçersiz fatura tarihi.')
  }
  return year
}

/**
 * Sıra numarasını metin olarak alır, baştaki sıfırları kaybetmeden
 * 9 haneye kadar soldan sıfırla tamamlar.
 */
export function padSiraNo(siraNo: string): string {
  const cleaned = String(siraNo ?? '').trim()
  if (!/^\d{1,9}$/.test(cleaned)) {
    throw new Error('Sıra numarası yalnızca rakamlardan oluşmalı ve 1 ile 9 hane arasında olmalıdır.')
  }
  return cleaned.padStart(9, '0')
}

/**
 * Fatura numarasını türe göre doğrular ve normalize eder:
 * - Boşluk ve ayraçları (-, /, ., _) kaldırır, büyük harfe çevirir.
 * - E_FATURA / E_ARSIV: 3 karakter seri + 4 haneli yıl + en fazla 9 haneli sıra (9 haneye tamamlanır).
 * - KAGIT: Biçimi zorlamadan temizler, baştaki sıfırları korur.
 */
export function normalizeFaturaNo(raw: string, faturaTuru: FaturaTuru): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[\s\-/.\\_]+/g, '')
    .toUpperCase()

  if (!cleaned) {
    throw new Error('Fatura numarası boş olamaz.')
  }

  if (faturaTuru === 'E_FATURA' || faturaTuru === 'E_ARSIV') {
    const match = cleaned.match(/^([A-Z0-9]{3})(\d{4})(\d{1,9})$/)
    if (!match) {
      throw new Error(
        'e-Fatura / e-Arşiv numarası 3 haneli seri + 4 haneli yıl + en fazla 9 haneli sıra numarasından oluşmalıdır (örn. ACA2026000000001).'
      )
    }
    const [, seri, yil, sira] = match
    return `${seri}${yil}${sira.padStart(9, '0')}`
  }

  return cleaned
}

/**
 * Seri, tarih ve sıra numarasından (veya serbest fatura numarasından)
 * hem orijinal hem normalize edilmiş fatura numarasını üretir.
 */
export function buildAndNormalizeFaturaNo(params: {
  faturaTuru: FaturaTuru
  faturaTarihi: string
  seriKodu?: string | null
  siraNo?: string | null
  faturaNoOrijinal?: string | null
}): NormalizedFaturaNumberResult {
  const faturaYili = deriveFaturaYili(params.faturaTarihi)
  const seri = String(params.seriKodu ?? '')
    .trim()
    .replace(/[\s\-/.\\_]+/g, '')
    .toUpperCase()
  const siraRaw = String(params.siraNo ?? '').trim()
  const manualRaw = String(params.faturaNoOrijinal ?? '').trim()

  if (params.faturaTuru === 'E_FATURA' || params.faturaTuru === 'E_ARSIV') {
    if (seri || siraRaw) {
      if (!/^[A-Z0-9]{3}$/.test(seri)) {
        throw new Error('Seri kodu 3 karakter alfanümerik olmalıdır (örn. ACA).')
      }
      const paddedSira = padSiraNo(siraRaw)
      const built = `${seri}${faturaYili}${paddedSira}`
      return {
        orijinal: manualRaw || built,
        normalize: built,
        seriKodu: seri,
        siraNo: paddedSira,
        faturaYili
      }
    }

    const normalized = normalizeFaturaNo(manualRaw, params.faturaTuru)
    return {
      orijinal: manualRaw,
      normalize: normalized,
      seriKodu: normalized.slice(0, 3),
      siraNo: normalized.slice(7),
      faturaYili
    }
  }

  // KAGIT fatura
  const orijinal =
    manualRaw || [seri, siraRaw].filter(Boolean).join('')
  if (!orijinal) {
    throw new Error('Kâğıt fatura için fatura numarası veya seri/sıra girilmelidir.')
  }
  const normalize = normalizeFaturaNo(orijinal, 'KAGIT')
  return {
    orijinal,
    normalize,
    seriKodu: seri || null,
    siraNo: siraRaw || null,
    faturaYili
  }
}

/**
 * Tutarları kayıplı sayısal dönüşüm olmadan Decimal.js ile doğrulayıp
 * SQLite TEXT kolonu için 2 ondalıklı stringe çevirir.
 */
export function normalizeDecimalAmount(
  value: string | number | null | undefined,
  fieldLabel = 'Tutar'
): string {
  const raw = String(value ?? '0').trim().replace(',', '.')
  if (!raw) return '0.00'
  let dec: Decimal
  try {
    dec = new Decimal(raw)
  } catch {
    throw new Error(`${fieldLabel} geçerli bir sayı olmalıdır.`)
  }
  if (!dec.isFinite() || dec.isNegative()) {
    throw new Error(`${fieldLabel} negatif olmayan geçerli bir tutar olmalıdır.`)
  }
  return dec.toFixed(2)
}

export function normalizeVkn(vkn: string): string {
  const cleaned = String(vkn ?? '').trim().replace(/\s+/g, '')
  if (!/^\d{10,11}$/.test(cleaned)) {
    throw new Error('Tedarikçi VKN (10 hane) veya TCKN (11 hane) geçerli olmalıdır.')
  }
  return cleaned
}
