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
    const sections = payload.sections as Record<string, Record<string, unknown>>
    expect(docData.kurumUst).toEqual(['T.C.', 'ÖRNEK İDARE'])
    // Şablon mapping'inde olmayan gereksiz alanlar template JSON'undan elenir; record katmanında hassas veriler anonimleştirilir
    expect(docData).not.toHaveProperty('vergiNo')
    expect(docData).not.toHaveProperty('telefon')
    expect(sections.record.vergiNo).toBe('[ANONİM]')
    expect(sections.record.telefon).toBe('[ANONİM]')
    expect(docData).not.toHaveProperty('personelListesi')
    expect(docData).not.toHaveProperty('alimTurleri')
    expect(json).not.toContain('[undefined]')
    expect(json).not.toContain('1234567890')
  })

  it('ihtiyac-listesi için şablon dışı alanları ve kalemlerdeki ham DB sütunlarını eler', () => {
    const payload = buildSanitizedDebugPayload({
      isLoading: false,
      previewScale: 1,
      orientation: 'portrait',
      selectedDocId: 'ihtiyac-listesi',
      isEditingMode: false,
      localShowLogoLeft: true,
      localShowLogoRight: false,
      formData: {
        dosyaNo: '2026/1',
        dosyaKonusu: 'İhtiyaç Listesi',
        fiyatKomisyonu: [{ personelId: 1, rol: 'Üye', asil: true }],
        muayeneKomisyonu: [{ personelId: 2, rol: 'Başkan', asil: true }],
        yaklasikMaliyet: 8333,
        butceTertibi: '01.02.03',
        ihtiyacKalemleri: [
          {
            siraNo: 1,
            kodu: 'LAB-001',
            malzemeAdi: 'Yazılım Lisansı',
            ozelligi: 'Yıllık',
            birimi: 'Adet',
            kdvOrani: 20,
            miktar: 1,
            temin_dosya_id: 275,
            created_at: '2026-01-01',
            is_deleted: 0
          }
        ]
      }
    })
    const docData = payload.documentData as Record<string, unknown>
    expect(docData).not.toHaveProperty('fiyatKomisyonu')
    expect(docData).not.toHaveProperty('muayeneKomisyonu')
    expect(docData).not.toHaveProperty('yaklasikMaliyet')
    expect(docData).not.toHaveProperty('butceTertibi')
    const kalemler = docData.ihtiyacKalemleri as Array<Record<string, unknown>>
    expect(kalemler).toHaveLength(1)
    expect(kalemler[0].malzemeAdi).toBe('Yazılım Lisansı')
    expect(kalemler[0]).not.toHaveProperty('temin_dosya_id')
    expect(kalemler[0]).not.toHaveProperty('created_at')
    expect(kalemler[0]).not.toHaveProperty('is_deleted')
  })

  it('kurumIci true ise footer alanlarını gizler, false ise gösterir', () => {
    const baseInput = {
      isLoading: false,
      previewScale: 1,
      orientation: 'portrait',
      selectedDocId: 'ihtiyac-listesi',
      isEditingMode: false,
      localShowLogoLeft: true,
      localShowLogoRight: false
    }
    const footerFields = {
      dosyaNo: '2026/10',
      kurumAdres: 'Atatürk Cad. No:1',
      kurumWeb: 'https://ornek.bel.tr',
      kurumEposta: 'info@ornek.bel.tr',
      kurumKep: 'ornek@hs01.kep.tr',
      hazirlayanTelefon: '0338 000 00 00'
    }

    const icPayload = buildSanitizedDebugPayload({
      ...baseInput,
      formData: { ...footerFields, kurumIci: true }
    })
    const icDoc = icPayload.documentData as Record<string, unknown>
    expect(icDoc.kurumIci).toBe(true)
    expect(icDoc).not.toHaveProperty('kurumAdres')
    expect(icDoc).not.toHaveProperty('kurumWeb')
    expect(icDoc).not.toHaveProperty('kurumEposta')
    expect(icDoc).not.toHaveProperty('kurumKep')
    expect(icDoc).not.toHaveProperty('hazirlayanTelefon')

    const disPayload = buildSanitizedDebugPayload({
      ...baseInput,
      formData: { ...footerFields, kurumIci: false }
    })
    const disDoc = disPayload.documentData as Record<string, unknown>
    expect(disDoc.kurumIci).toBe(false)
    expect(disDoc.kurumAdres).toBe('Atatürk Cad. No:1')
    expect(disDoc.kurumWeb).toBe('https://ornek.bel.tr')
    expect(disDoc.kurumEposta).toBe('info@ornek.bel.tr')
    expect(disDoc.kurumKep).toBe('ornek@hs01.kep.tr')
    expect(disDoc.hazirlayanTelefon).toBe('0338 000 00 00')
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
