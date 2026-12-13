import { describe, expect, it } from 'vitest'
import {
  buildSanitizedDebugJson,
  buildSanitizedDebugPayload,
  classifyDocumentDebugData
} from '../utils/debugSanitizer'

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

  it('belge verisini Record / View / Form / Lookup / Master / Runtime olarak ayırır', () => {
    const sections = classifyDocumentDebugData({
      dosyaNo: '2026/57',
      birimFiyat: 100,
      konu: 'Örnek iş',
      ihtiyacYeri: 'Birim A',
      sunulacakMakam: 'MAKAM',
      ihaleSekli: '22/d',
      adSoyad: 'Personel A',
      ad_soyad: 'Personel A',
      kalemAdi: 'Kalem A',
      ihtiyacKalemleri: [{ id: 1 }],
      personelListesi: [{ id: 2, ad_soyad: 'Personel X' }],
      muayeneKomisyonu: [{ personelId: 3 }],
      _hasSavedSnapshot: false
    })

    expect(sections.record).toHaveProperty('dosyaNo')
    expect(sections.record).toHaveProperty('birimFiyat')
    expect(sections.form).toHaveProperty('konu')
    expect(sections.form).toHaveProperty('ihtiyacYeri')
    expect(sections.lookup).toHaveProperty('sunulacakMakam')
    expect(sections.lookup).toHaveProperty('ihaleSekli')
    expect(sections.view).toHaveProperty('adSoyad')
    expect(sections.view).toHaveProperty('ad_soyad')
    expect(sections.view).toHaveProperty('kalemAdi')
    expect(sections.master).toHaveProperty('ihtiyacKalemleri')
    expect(sections.master).toHaveProperty('personelListesi')
    expect(sections.master).toHaveProperty('muayeneKomisyonu')
    expect(sections.runtime).toHaveProperty('_hasSavedSnapshot')
    expect(sections.record).not.toHaveProperty('ihtiyacKalemleri')
  })

  it('debug payload model ayrımını sections altında taşır', () => {
    const payload = buildSanitizedDebugPayload({
      isLoading: false,
      previewScale: 1,
      orientation: 'portrait',
      selectedDocId: 'ihtiyac-talep-formu',
      isEditingMode: true,
      localShowLogoLeft: true,
      localShowLogoRight: false,
      formData: { dosyaNo: '2026/57', konu: 'Örnek', firmalar: [{ id: 5 }] }
    })
    const sections = payload.sections as Record<string, Record<string, unknown>>
    expect(sections.record).toHaveProperty('dosyaNo')
    expect(sections.form).toHaveProperty('konu')
    expect(sections.master).toHaveProperty('firmalar')
  })
})
