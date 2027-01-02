import {
  amountToWordsTL,
  sayiyiYaziyaCevir,
  numberToWords,
  convertGroup,
  type SayiyiYaziyaCevirOptions
} from './sayiyiYaziyaCevir.js'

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

export const formatPara = formatCurrency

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

export function formatMoney(val: number | string | null | undefined): string {
  return formatCurrency(val, {
    showSymbol: false,
    fallback: '0,00'
  })
}

export const formatTutar = formatMoney

export interface FormatDateOptions {
  includeTime?: boolean
  dateStyle?: 'full' | 'long' | 'medium' | 'short'
  timeStyle?: 'full' | 'long' | 'medium' | 'short'
  fallback?: string
}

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

export const formatTurkishDate = formatDate

export { amountToWordsTL, sayiyiYaziyaCevir, numberToWords, convertGroup }
export type { SayiyiYaziyaCevirOptions }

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
