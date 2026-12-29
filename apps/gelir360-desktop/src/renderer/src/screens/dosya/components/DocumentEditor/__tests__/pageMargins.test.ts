import { describe, expect, it } from 'vitest'
import {
  EDITOR_MARGIN_PRESETS,
  MAX_MARGIN_MM,
  MIN_MARGIN_MM,
  OFFICIAL_PAGE_MARGINS,
  applyMarginsToPreviewHtml,
  clampMarginMm,
  detectMarginPreset,
  formatMarginsBadge
} from '../utils/pageMargins'

describe('pageMargins', () => {
  it('Resmî Yazışma Yönetmeliği m.8 varsayılan kenar boşlukları 15 mm olmalıdır', () => {
    expect(OFFICIAL_PAGE_MARGINS).toEqual({ top: 15, right: 15, bottom: 15, left: 15 })
    expect(EDITOR_MARGIN_PRESETS.map((p) => p.id)).toEqual(['resmi', 'klasik', 'hbs', 'dar'])
  })

  it('clampMarginMm değerleri [5, 40] aralığına yuvarlayarak sınırlar', () => {
    expect(clampMarginMm(1)).toBe(MIN_MARGIN_MM)
    expect(clampMarginMm(18.6)).toBe(19)
    expect(clampMarginMm(90)).toBe(MAX_MARGIN_MM)
    expect(clampMarginMm(Number.NaN)).toBe(OFFICIAL_PAGE_MARGINS.top)
  })

  it('detectMarginPreset uygun ön ayarı veya custom değerini döner', () => {
    expect(detectMarginPreset({ top: 15, right: 15, bottom: 15, left: 15 })).toBe('resmi')
    expect(detectMarginPreset({ top: 25, right: 15, bottom: 15, left: 25 })).toBe('klasik')
    expect(detectMarginPreset({ top: 20, right: 18, bottom: 20, left: 18 })).toBe('hbs')
    expect(detectMarginPreset({ top: 10, right: 10, bottom: 10, left: 10 })).toBe('dar')
    expect(detectMarginPreset({ top: 12, right: 14, bottom: 16, left: 18 })).toBe('custom')
  })

  it('formatMarginsBadge eşit ve farklı kenar değerlerini doğru biçimlendirir', () => {
    expect(formatMarginsBadge({ top: 15, right: 15, bottom: 15, left: 15 })).toBe('15 mm')
    expect(formatMarginsBadge({ top: 20, right: 18, bottom: 20, left: 18 })).toBe('20/18/20/18 mm')
  })

  it('applyMarginsToPreviewHtml head içine override style ekler ve print padding sıfırlar', () => {
    const html =
      '<!DOCTYPE html><html><head><title>Test</title></head><body><div class="kagit"></div></body></html>'
    const result = applyMarginsToPreviewHtml(html, { top: 25, right: 15, bottom: 20, left: 18 })
    expect(result).toContain('data-editor-margins="true"')
    expect(result).toContain('margin: 25mm 15mm 20mm 18mm;')
    expect(result).toContain('.kagit, .a4-page { padding: 25mm 15mm 20mm 18mm !important; }')
    expect(result).toContain('.kagit, .a4-page { padding: 0 !important; }')
    expect(result.indexOf('data-editor-margins="true"')).toBeLessThan(result.indexOf('</head>'))

    const noHead = '<article class="kagit">Merhaba</article>'
    const prepended = applyMarginsToPreviewHtml(noHead, {
      top: 10,
      right: 10,
      bottom: 10,
      left: 10
    })
    expect(prepended.startsWith('<style data-editor-margins="true">')).toBe(true)
    expect(prepended).toContain('margin: 10mm 10mm 10mm 10mm;')
  })
})
