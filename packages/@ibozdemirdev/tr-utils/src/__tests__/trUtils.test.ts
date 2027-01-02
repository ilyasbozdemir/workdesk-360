import { describe, expect, it } from 'vitest'
import {
  TurkishNLP,
  amountToWordsTL,
  computeTextDiff,
  evaluateCalculatorExpression,
  formatCurrency,
  formatDate,
  formatMoney,
  formatTL,
  formatTRY,
  formatTurkishNumber,
  generateBarcode,
  getInitials,
  matchesTurkishSearch,
  normalizeForMatch,
  normalizeTurkishSearchText,
  numberToWords,
  parseTurkishNumber,
  sanitizeNumericDraft
} from '../index.js'

describe('@ibozdemirdev/tr-utils', () => {
  it('normalizes and matches Turkish search text', () => {
    expect(normalizeTurkishSearchText('İSTANBUL IŞIK SÜT')).toBe('istanbul isik sut')
    expect(matchesTurkishSearch(['İstanbul Teknik', 'Işık Malzeme'], 'isik istanbul')).toBe(true)
    expect(matchesTurkishSearch(['Ankara'], 'istanbul')).toBe(false)
  })

  it('applies Turkish NLP suffixes', () => {
    expect(TurkishNLP.addGenitive('ev')).toBe('evin')
    expect(TurkishNLP.addDative('kitap')).toBe('kitaba')
    expect(TurkishNLP.addLocative('market')).toBe('markette')
    expect(TurkishNLP.addAblative('Ankara', true)).toBe("Ankara'dan")
  })

  it('converts numbers and amounts to Turkish words with HALF_UP rounding', () => {
    expect(numberToWords(0)).toBe('SIFIR')
    expect(numberToWords(1000)).toBe('BİN')
    expect(amountToWordsTL(1234.56)).toBe('BİN İKİYÜZOTUZDÖRT TL ELLİALTI KURUŞ')
    expect(amountToWordsTL('282.112,00')).toBe('İKİYÜZSEKSENİKİBİN YÜZONİKİ TL')
    expect(amountToWordsTL(1.999)).toBe('İKİ TL')
  })

  it('formats currency, dates, initials, and normalization helpers', () => {
    expect(formatCurrency(1234.5)).toBe('1.234,50 TL')
    expect(formatTL(100)).toBe('100,00 ₺')
    expect(formatTRY(100)).toBe('₺100,00')
    expect(formatMoney(100)).toBe('100,00')
    expect(formatDate(null)).toBe('-')
    expect(getInitials('İlyas Bozdemir')).toBe('İB')
    expect(normalizeForMatch('ÇĞİÖŞÜ Test!')).toBe('cgiosutest')
  })

  it('parses, sanitizes, formats, and evaluates Turkish numeric expressions', () => {
    expect(sanitizeNumericDraft('12,3456', { maxFractionDigits: 2 })).toBe('12,34')
    expect(parseTurkishNumber('1.250,50')).toBe(1250.5)
    expect(formatTurkishNumber(1250.5)).toBe('1.250,50')
    expect(evaluateCalculatorExpression('(10,5 + 9,5) * 2')).toEqual({ ok: true, value: 40 })
    expect(evaluateCalculatorExpression('10 / 0').ok).toBe(false)
  })

  it('computes simple text diff and generates barcode', () => {
    const diff = computeTextDiff('<p>Merhaba eski dünya</p>', '<p>Merhaba yeni dünya</p>')
    expect(diff.some((c) => c.type === 'removed' && c.text === 'eski')).toBe(true)
    expect(diff.some((c) => c.type === 'added' && c.text === 'yeni')).toBe(true)
    expect(generateBarcode().length).toBeGreaterThanOrEqual(13)
  })
})
