import { describe, expect, it } from 'vitest'
import { buildSanitizedDebugJson, buildSanitizedDebugPayload } from '../utils/debugSanitizer'

describe('DocumentPreview Debug Sanitizer (#108)', () => {
  it('master veri listelerini, ref/callback nesnelerini ve [undefined] değerlerini debug çıktısından çıkarır', () => {
    const payload = buildSanitizedDebugPayload({
      isLoading: false,
      previewScale: 1,
      orientation: 'portrait',
      selectedDocId: 'dogrudan-temin-onay-belgesi',
      isEditingMode: false,
      localShowLogoLeft: true,
      localShowLogoRight: false,
      formData: {
        dosyaId: 1,
        isAdi: 'Örnek Mal Alımı',
        kurumUst: '["T.C.","ÖRNEK İDARE"]',
        alimTurleri: '[undefined]',
        personelListesi: [{ id: 1, ad_soyad: 'Personel X' }],
        firmaListesi: [{ id: 2, unvan: 'Firma Y' }],
        birimListesi: [{ id: 3, birim_adi: 'Birim Z' }],
        templateOptions: [{ id: 'a' }],
        previewContainerRef: { current: null },
        resolvedRoute: '/dosya/preview',
        vergiNo: '1234567890',
        telefon: '05550000000'
      }
    })

    const json = buildSanitizedDebugJson({
      isLoading: false,
      previewScale: 1,
      orientation: 'portrait',
      selectedDocId: 'dogrudan-temin-onay-belgesi',
      isEditingMode: false,
      localShowLogoLeft: true,
      localShowLogoRight: false,
      formData: {
        dosyaId: 1,
        isAdi: 'Örnek Mal Alımı',
        kurumUst: '["T.C.","ÖRNEK İDARE"]',
        alimTurleri: '[undefined]',
        personelListesi: [{ id: 1, ad_soyad: 'Personel X' }],
        vergiNo: '1234567890'
      }
    })

    const docData = payload.documentData as Record<string, unknown>
    expect(docData.kurumUst).toEqual(['T.C.', 'ÖRNEK İDARE'])
    expect(docData.vergiNo).toBe('[ANONİM]')
    expect(docData.telefon).toBe('[ANONİM]')
    expect(docData).not.toHaveProperty('personelListesi')
    expect(docData).not.toHaveProperty('alimTurleri')
    expect(json).not.toContain('[undefined]')
    expect(json).not.toContain('1234567890')
  })
})
