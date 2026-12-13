import { describe, expect, it } from 'vitest'
import { formatActiveDosyaLabel } from '../formatDosyaNo'

describe('formatActiveDosyaLabel', () => {
  it('temin numarası varsa yıl ile birlikte gösterir (ID yerine)', () => {
    expect(
      formatActiveDosyaLabel({ teminNo: '2026/57', butceYili: 2026, dosyaId: 361 })
    ).toBe('2026/57')
  })

  it('yalnızca sıra numarası olan temin no ya bütçe yılını ekler (50 → 2026/50)', () => {
    expect(formatActiveDosyaLabel({ teminNo: '50', butceYili: 2026, dosyaId: 50 })).toBe(
      '2026/50'
    )
  })

  it('temin no sıra numarası ve bütçe yılı yoksa içinde bulunulan yılı ekler', () => {
    expect(formatActiveDosyaLabel({ teminNo: '50' })).toBe(
      `${new Date().getFullYear()}/50`
    )
  })

  it('temin numarası yoksa yıl ile birlikte ID fallback kullanır', () => {
    expect(formatActiveDosyaLabel({ teminNo: null, butceYili: 2026, dosyaId: 361 })).toBe(
      '2026 · #361'
    )
  })

  it('yalnızca ID varsa #ID döner', () => {
    expect(formatActiveDosyaLabel({ dosyaId: 361 })).toBe('#361')
  })

  it('hiçbir bilgi yoksa boş string döner', () => {
    expect(formatActiveDosyaLabel({})).toBe('')
  })
})
