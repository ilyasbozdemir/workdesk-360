import { describe, expect, it } from 'vitest'
import { formatActiveDosyaLabel } from '../formatDosyaNo'

describe('formatActiveDosyaLabel', () => {
  it('temin numarası varsa onu gösterir (ID yerine)', () => {
    expect(
      formatActiveDosyaLabel({ teminNo: '2026/57', butceYili: 2026, dosyaId: 361 })
    ).toBe('2026/57')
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
