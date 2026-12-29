import { describe, expect, it } from 'vitest'
import {
  formatCompactRailCost,
  getDosya2886SelectorDisplayMeta,
  getDosyaSelectorDisplayMeta
} from '../teminSelector.utils'

describe('Sidebar Temin Selector Display Meta (#110 / #111)', () => {
  it('dosya numarası ve bütçe yılını 4734 dosyaları için eksiksiz çözer', () => {
    const meta = getDosyaSelectorDisplayMeta({
      id: 55,
      temin_no: '2026/55',
      butce_yili: 2026,
      konu: 'Yazılım Lisansı'
    })

    expect(meta.dosyaNo).toBe('DT-2026/55')
    expect(meta.shortNo).toBe('#55')
    expect(meta.compactNo).toBe('2026/55')
    expect(meta.yil).toBe('2026')
    expect(meta.compactLabel).toBe('2026 · #55')
    expect(meta.fullLabel).toBe('DT-2026/55')
    expect(formatCompactRailCost(8333)).toBe('8.333₺')
    expect(formatCompactRailCost(281991)).toBe('282B₺')
    expect(formatCompactRailCost(0)).toBeNull()
  })

  it('eksik dosya numarası veya yıl durumunda boş ya da yanıltıcı değer üretmez', () => {
    const meta = getDosyaSelectorDisplayMeta({
      id: 12,
      temin_no: null,
      evrak_sayisi: null,
      butce_yili: null,
      dosya_acilis_tarihi: null,
      created_at: null,
      konu: 'Numarasız Taslak'
    })

    expect(meta.dosyaNo).toBeNull()
    expect(meta.shortNo).toBeNull()
    expect(meta.yil).toBeNull()
    expect(meta.compactLabel).toBeNull()
    expect(meta.fullLabel).toBeNull()
  })

  it('2886 ihale dosyasında kayıt no ve ihale tarihinden yılı çıkarır', () => {
    const meta = getDosya2886SelectorDisplayMeta({
      id: '2886-1',
      ihaleKayitNo: '2025/142',
      ihaleTarihi: '2025-04-18',
      ihaleAdi: 'Taşınmaz Kiralama'
    })

    expect(meta.dosyaNo).toBe('2025/142')
    expect(meta.shortNo).toBe('#142')
    expect(meta.yil).toBe('2025')
    expect(meta.compactLabel).toBe('2025 · #142')
  })
})
