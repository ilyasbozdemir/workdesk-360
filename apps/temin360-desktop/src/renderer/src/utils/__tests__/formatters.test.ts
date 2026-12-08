import { describe, it, expect } from 'vitest'
import {
  formatCurrency,
  formatTL,
  formatTRY,
  formatMoney,
  formatTutar,
  formatDate,
  getInitials,
  normalizeForMatch,
  sayiyiYaziyaCevir,
  amountToWordsTL
} from '../formatters'

describe('formatters utility', () => {
  describe('formatCurrency', () => {
    it('formats positive numbers with Turkish locale and default currency symbol', () => {
      const res = formatCurrency(12500.5)
      expect(res).toBe('12.500,50 TL')
    })

    it('handles symbol option, prefix position, fraction digits and fallback properly', () => {
      expect(formatCurrency(null, { fallback: '-' })).toBe('-')
      expect(formatCurrency(undefined, { fallback: '0,00 TL' })).toBe('0,00 TL')
      expect(formatCurrency('', { fallback: '-' })).toBe('-')
      expect(formatCurrency(Number.NaN)).toBe('-')
      expect(formatCurrency(Number.POSITIVE_INFINITY)).toBe('-')
      expect(formatCurrency(100, { showSymbol: false })).toBe('100,00')
      expect(formatCurrency(12500.5, { symbolPosition: 'prefix' })).toBe('TL12.500,50')
      expect(formatCurrency(-12500.5, { symbolPosition: 'prefix' })).toBe('-TL12.500,50')
      expect(formatCurrency(-12500.5)).toBe('-12.500,50 TL')
      expect(formatCurrency(-0)).toBe('0,00 TL')
      expect(formatCurrency(650000, { symbolPosition: 'prefix', maximumFractionDigits: 0 })).toBe(
        'TL650.000'
      )
    })

    it('parses both Turkish formatted and dot decimal strings safely', () => {
      expect(formatCurrency('1.250,50')).toBe('1.250,50 TL')
      expect(formatCurrency('1250.50')).toBe('1.250,50 TL')
      expect(formatCurrency('geçersiz')).toBe('-')
    })
  })

  describe('formatTL, formatTRY, formatMoney and formatTutar', () => {
    it('formatTL preserves 0,00 fallback and optional symbol', () => {
      expect(formatTL(1450250.5)).toBe('1.450.250,50 ₺')
      expect(formatTL(1450250.5, false)).toBe('1.450.250,50')
      expect(formatTL(null)).toBe('0,00 ₺')
      expect(formatTL(undefined, false)).toBe('0,00')
      expect(formatTL(Number.NaN)).toBe('0,00 ₺')
    })

    it('formatTRY matches Intl TRY prefix formatting with optional 0 fraction digits', () => {
      expect(formatTRY(12500.5)).toBe('₺12.500,50')
      expect(formatTRY(650000, { maximumFractionDigits: 0 })).toBe('₺650.000')
      expect(formatTRY(null)).toBe('₺0,00')
      expect(formatTRY(null, { maximumFractionDigits: 0 })).toBe('₺0')
    })

    it('formatMoney and formatTutar format symbol-free Turkish amounts with 0,00 fallback', () => {
      expect(formatMoney(1234.56)).toBe('1.234,56')
      expect(formatMoney(null)).toBe('0,00')
      expect(formatMoney(undefined)).toBe('0,00')
      expect(formatTutar(Number.NaN)).toBe('0,00')
      expect(formatTutar(0)).toBe('0,00')
    })
  })

  describe('formatDate', () => {
    it('formats ISO dates correctly into Turkish format', () => {
      const formatted = formatDate('2026-10-03')
      expect(formatted).toBe('03.10.2026')
    })

    it('returns empty string or fallback for invalid/empty dates', () => {
      expect(formatDate(null, { fallback: '' })).toBe('')
      expect(formatDate(undefined, { fallback: '-' })).toBe('-')
      expect(formatDate('invalid-date')).toBe('invalid-date')
    })
  })

  describe('getInitials', () => {
    it('extracts initials from single or multiple word names', () => {
      expect(getInitials('İlyas Bozdemir')).toBe('İB')
      expect(getInitials('Ahmet')).toBe('A')
      expect(getInitials('')).toBe('SY')
      expect(getInitials(null)).toBe('SY')
    })
  })

  describe('normalizeForMatch', () => {
    it('normalizes Turkish characters and removes whitespace/punctuation', () => {
      expect(normalizeForMatch('İhale Komisyonu Kararı 2026')).toBe('ihalekomisyonukarari2026')
      expect(normalizeForMatch('Şartname & Sözleşme')).toBe('sartnamesozlesme')
    })
  })

  describe('sayiyiYaziyaCevir & amountToWordsTL', () => {
    it('converts monetary values to Turkish words', () => {
      const result = amountToWordsTL(1500)
      expect(result).toBe('BİN BEŞYÜZ TL')
      expect(sayiyiYaziyaCevir(1500)).toContain('BİN BEŞYÜZ')
    })
  })
})
