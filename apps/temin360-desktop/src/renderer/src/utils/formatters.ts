/**
 * Global Formatters & Normalization Utilities
 * TEMİN 360 - Merkezi Formatlayıcı ve Yardımcı Fonksiyonlar
 */

import {
  amountToWordsTL,
  sayiyiYaziyaCevir as docSayiyiYaziyaCevir,
  numberToWords,
  convertGroup,
  SayiyiYaziyaCevirOptions
} from '@temin360/document-templates'

export interface FormatCurrencyOptions {
  currency?: string
  showSymbol?: boolean
  symbolPosition?: 'suffix' | 'prefix'
  fallback?: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
}

function parseCurrencyInput(val: number | string): number {
  if (typeof val === 'number') return val
  const trimmed = val.trim()
  if (!trimmed) return Number.NaN

  if (trimmed.includes(',')) {
    const clean = trimmed
      .replace(/[^\d,-]/g, '')
      .replace(/\./g, '')
      .replace(',', '.')
    return parseFloat(clean)
  }

  const clean = trimmed.replace(/[^\d.-]/g, '')
  return parseFloat(clean)
}

/**
 * Sayısal değeri Türkçe para birimi formatına dönüştürür (Örn: "12.345,67 ₺" veya "₺12.345,67")
 *
 * @param val - Formatlanacak sayı veya metin
 * @param options - Para birimi sembolü (string) veya detaylı yapılandırma nesnesi
 */
export function formatCurrency(
  val: number | string | null | undefined,
  options: FormatCurrencyOptions | string = 'TL'
): string {
  const opt: FormatCurrencyOptions =
    typeof options === 'string'
      ? { currency: options, fallback: '-', showSymbol: true, symbolPosition: 'suffix' }
      : {
          currency: 'TL',
          fallback: '-',
          showSymbol: true,
          symbolPosition: 'suffix',
          ...options
        }

  const fallback = opt.fallback ?? '-'
  const showSymbol = opt.showSymbol !== false
  const symbol = showSymbol && opt.currency ? opt.currency.trim() : ''

  if (val === null || val === undefined || val === '') {
    return fallback
  }

  const num = parseCurrencyInput(val)

  if (!Number.isFinite(num)) {
    return fallback
  }

  const maxDigits = opt.maximumFractionDigits ?? 2
  const minDigits =
    opt.minimumFractionDigits !== undefined
      ? Math.min(opt.minimumFractionDigits, maxDigits)
      : Math.min(2, maxDigits)

  const normalized = Object.is(num, -0) ? 0 : num
  const isNegative = normalized < 0
  const formattedAbs = Math.abs(normalized).toLocaleString('tr-TR', {
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits
  })

  const sign = isNegative ? '-' : ''
  if (!symbol) {
    return `${sign}${formattedAbs}`
  }

  if (opt.symbolPosition === 'prefix') {
    return `${sign}${symbol}${formattedAbs}`
  }

  return `${sign}${formattedAbs} ${symbol}`
}

/**
 * `formatCurrency` için alias
 */
export const formatPara = formatCurrency

/**
 * Sayıyı Türk Lirası formatına dönüştürür (Örn: "1.450.250,50 ₺").
 * Null/undefined/geçersiz değerlerde "0,00 ₺" (sembolsüz ise "0,00") döner.
 */
export function formatTL(
  val: number | string | null | undefined,
  includeSymbol: boolean = true
): string {
  return formatCurrency(val, {
    currency: '₺',
    showSymbol: includeSymbol,
    symbolPosition: 'suffix',
    fallback: includeSymbol ? '0,00 ₺' : '0,00'
  })
}

/**
 * Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }) davranışıyla uyumlu
 * ön-ek sembollü TL formatlayıcısı (Örn: "₺12.345,67" veya maximumFractionDigits: 0 ile "₺12.346").
 */
export function formatTRY(
  val: number | string | null | undefined,
  options: Omit<FormatCurrencyOptions, 'currency' | 'symbolPosition'> = {}
): string {
  const maxDigits = options.maximumFractionDigits ?? 2
  const defaultFallback =
    options.showSymbol === false
      ? maxDigits === 0
        ? '0'
        : '0,00'
      : maxDigits === 0
        ? '₺0'
        : '₺0,00'

  return formatCurrency(val, {
    ...options,
    currency: '₺',
    symbolPosition: 'prefix',
    fallback: options.fallback ?? defaultFallback
  })
}

/**
 * Sembolsüz Türkçe tutar formatlayıcısı (Örn: "12.345,67").
 * Sembolün dışarıda yazıldığı arayüzler için tasarlanmıştır; geçersiz/boş değerlerde "0,00" döner.
 */
export function formatMoney(val: number | string | null | undefined): string {
  return formatCurrency(val, {
    showSymbol: false,
    fallback: '0,00'
  })
}

/**
 * `formatMoney` için alias ("1.234,56" formatı)
 */
export const formatTutar = formatMoney

export interface FormatDateOptions {
  includeTime?: boolean
  dateStyle?: 'full' | 'long' | 'medium' | 'short'
  timeStyle?: 'full' | 'long' | 'medium' | 'short'
  fallback?: string
}

/**
 * Tarih değerini Türkçe formatında gösterir (Örn: "03.10.2026" veya "03 Eki 2026, 19:45")
 *
 * @param val - Tarih string, timestamp, Date veya null/undefined
 * @param options - Ek tarih formatlama seçenekleri
 */
export function formatDate(
  val: string | number | Date | null | undefined,
  options: FormatDateOptions = {}
): string {
  const fallback = options.fallback ?? '-'
  if (!val) return fallback

  try {
    const date = val instanceof Date ? val : new Date(val)
    if (isNaN(date.getTime())) {
      return typeof val === 'string' && val.trim() ? val : fallback
    }

    if (options.dateStyle || options.timeStyle) {
      return date.toLocaleString('tr-TR', {
        dateStyle: options.dateStyle,
        timeStyle: options.timeStyle
      })
    }

    if (options.includeTime) {
      return date.toLocaleString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    }

    return date.toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  } catch {
    return typeof val === 'string' ? val : fallback
  }
}

/**
 * `formatDate` için alias
 */
export const formatTurkishDate = formatDate

/**
 * Sayıyı Türkçe Okunuşa / Yazıya Çevirir (Kuruş/Cent desteğiyle)
 */
export { amountToWordsTL, docSayiyiYaziyaCevir as sayiyiYaziyaCevir, numberToWords, convertGroup }
export type { SayiyiYaziyaCevirOptions }

/**
 * İsim ve soyisimden baş harfleri çıkarır (Örn: "İlyas Bozdemir" -> "İB")
 *
 * @param name - Tam isim veya unvan
 * @param fallback - Boş olması durumunda dönecek varsayılan metin (Varsayılan: "SY")
 */
export function getInitials(name?: string | null, fallback = 'SY'): string {
  if (!name || typeof name !== 'string') return fallback
  const trimmed = name.trim()
  if (!trimmed) return fallback

  const parts = trimmed.split(/\s+/).filter(Boolean)
  if (parts.length === 1) {
    return parts[0][0].toLocaleUpperCase('tr-TR')
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toLocaleUpperCase('tr-TR')
}

/**
 * Karşılaştırma ve arama için Türkçe metni normalize eder
 * (Türkçe karakterleri dönüştürür, küçük harfe çevirir ve alfanümerik olmayanları temizler)
 *
 * @param str - Normalize edilecek metin
 */
export function normalizeForMatch(str?: string | null): string {
  if (!str) return ''
  return String(str)
    .toLocaleLowerCase('tr-TR')
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '')
}
