import { describe, expect, it } from 'vitest'
import {
  compileToMustache,
  defaultSanitizeHtml,
  evaluateAllConditions,
  evaluateCondition,
  evaluateSingleRule,
  extractUsedConditionFlags,
  extractUsedPlaceholderKeys,
  renderDocument,
  resolvePlaceholders,
  type ConditionGroup,
  type ConditionRule,
  type PlaceholderDefinition
} from '../index'

describe('@ibozdemirdev/document-library', () => {
  it('compiles placeholders, conditionals, and loops including nesting', () => {
    expect(compileToMustache('<p>Sayın <span data-ph="yetkiliAdi">Yetkili</span></p>')).toBe(
      '<p>Sayın {{yetkiliAdi}}</p>'
    )
    expect(
      compileToMustache(
        '<div data-cond="komisyonVar"><div data-each="uyeler"><p><span data-ph="ad">Ad</span></p></div></div>'
      )
    ).toBe('{{#komisyonVar}}{{#uyeler}}<p>{{ad}}</p>{{/uyeler}}{{/komisyonVar}}')
  })

  it('evaluates single rules and VE/VEYA groups without eval', () => {
    const eqRule: ConditionRule = { ad: 'c1', kaynak: 'alimTuru', op: 'eq', deger: 'Mal' }
    expect(evaluateSingleRule(eqRule, { alimTuru: 'mal' })).toBe(true)
    expect(evaluateSingleRule(eqRule, { alimTuru: 'Hizmet' })).toBe(false)

    expect(evaluateSingleRule({ ad: 'gt', kaynak: 'tutar', op: 'gt', deger: 100 }, { tutar: 150 })).toBe(true)
    expect(evaluateSingleRule({ ad: 'bos', kaynak: 'ekler', op: 'bos' }, { ekler: [] })).toBe(true)
    expect(evaluateSingleRule({ ad: 'inc', kaynak: 'konu', op: 'icerir', deger: 'kalem' }, { konu: 'Kalem Alımı' })).toBe(true)

    const andGroup: ConditionGroup = {
      ad: 'onay',
      baglac: 'VE',
      kurallar: [
        { ad: 'r1', kaynak: 'tutar', op: 'gte', deger: 1000 },
        { ad: 'r2', kaynak: 'birim', op: 'eq', deger: 'Fen' }
      ]
    }
    expect(evaluateCondition(andGroup, { tutar: 1000, birim: 'Fen' })).toBe(true)
    expect(evaluateCondition(andGroup, { tutar: 999, birim: 'Fen' })).toBe(false)

    const flags = evaluateAllConditions([andGroup], { tutar: 1200, birim: 'Fen' })
    expect(flags).toEqual({ onay: true })
  })

  it('resolves placeholder scopes with priority belge > grup > genel', () => {
    const genel: PlaceholderDefinition[] = [
      { anahtar: 'makam', etiket: 'Genel', tip: 'metin', kapsam: 'genel' },
      { anahtar: 'tarih', etiket: 'Tarih', tip: 'tarih', kapsam: 'genel' }
    ]
    const grup: PlaceholderDefinition[] = [
      { anahtar: 'makam', etiket: 'Grup', tip: 'metin', kapsam: 'grup' }
    ]
    const belge: PlaceholderDefinition[] = [
      { anahtar: 'makam', etiket: 'Belge', tip: 'metin', kapsam: 'belge' }
    ]

    const resolved = resolvePlaceholders(genel, grup, belge)
    expect(resolved.find((p) => p.anahtar === 'makam')?.etiket).toBe('Belge')
    expect(resolved.find((p) => p.anahtar === 'tarih')?.kapsam).toBe('genel')

    const html = '<div data-cond="kdvVar"><span data-ph="ad">A</span><span data-ph="soyad">B</span></div>'
    expect(extractUsedPlaceholderKeys(html)).toEqual(['ad', 'soyad'])
    expect(extractUsedConditionFlags(html)).toEqual(['kdvVar'])
  })

  it('sanitizes dangerous markup and renders documents with built-in defaults', () => {
    const dirty = '<p onclick="alert(1)">Hello</p><script>evil()</script><a href="javascript:alert(1)">x</a>'
    const clean = defaultSanitizeHtml(dirty)
    expect(clean).not.toContain('<script>')
    expect(clean).not.toContain('onclick=')
    expect(clean).not.toContain('javascript:')

    const rendered = renderDocument(
      '<p><span data-ph="isim">Ad</span></p><div data-cond="goster"><span>OK</span></div>',
      { isim: '<b>Ali</b>', aktif: true },
      [{ ad: 'goster', kaynak: 'aktif', op: 'eq', deger: true }]
    )
    expect(rendered).toBe('<p>&lt;b&gt;Ali&lt;/b&gt;</p><span>OK</span>')
  })
})
