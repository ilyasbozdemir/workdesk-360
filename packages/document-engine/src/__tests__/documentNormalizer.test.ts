import { describe, expect, it } from 'vitest'
import {
  migrateDocumentToV2,
  normalizeDocumentForStorage,
  normalizeKurumUst,
  resolveDocument
} from '../adapters/documentNormalizer'

describe('Document Normalizer & Master Data Separation (#108)', () => {
  it('normalizeDocumentForStorage master listeleri, UI ref/callback alanlarını ve bozuk [undefined] değerini temizler', () => {
    const dirty = {
      dosyaId: 10,
      isAdi: 'Yazılım Lisansı',
      kurumUst: '["T.C.","ÖRNEK BELEDİYESİ"]',
      alimTurleri: '[undefined]',
      personelListesi: [{ id: 1, ad_soyad: 'Anonim Personel 1' }],
      firmaListesi: [{ id: 2, unvan: 'Örnek Firma A.Ş.' }],
      birimListesi: [{ id: 3, birim_adi: 'Destek Hizmetleri' }],
      templateOptions: [{ id: 't1' }],
      previewContainerRef: { current: null },
      resolvedRoute: '/dosya/preview',
      setFormData: () => {}
    }

    const cleaned = normalizeDocumentForStorage(dirty)

    expect(cleaned.schemaVersion).toBe(2)
    expect(cleaned.kurumUst).toEqual(['T.C.', 'ÖRNEK BELEDİYESİ'])
    expect(cleaned).not.toHaveProperty('alimTurleri')
    expect(cleaned).not.toHaveProperty('personelListesi')
    expect(cleaned).not.toHaveProperty('firmaListesi')
    expect(cleaned).not.toHaveProperty('birimListesi')
    expect(cleaned).not.toHaveProperty('templateOptions')
    expect(cleaned).not.toHaveProperty('previewContainerRef')
    expect(cleaned).not.toHaveProperty('resolvedRoute')
    expect(cleaned).not.toHaveProperty('setFormData')
  })

  it('resolveDocument taslak belgelerde ID üzerinden canlı master veriyi çözer, kilitli snapshotlarda tarihsel veriyi korur', () => {
    const draftDoc = migrateDocumentToV2({
      dosyaId: 5,
      birimId: 100,
      onaylayanId: 1,
      hazirlayanId: 2,
      kurumUst: ['T.C.', 'ÖRNEK İDARE'],
      alimTuru: 'Mal Alımı',
      fiyatKomisyonu: [{ personelId: 1, rol: 'Başkan', asil: true }]
    })

    const masterData = {
      personelListesi: [
        { id: 1, ad_soyad: 'Personel A', unvan: 'Müdür' },
        { id: 2, ad_soyad: 'Personel B', unvan: 'Memur' }
      ],
      birimListesi: [
        { id: 100, birim_adi: 'Fen İşleri', makam_adi: 'FEN İŞLERİ MÜDÜRLÜĞÜNE' }
      ]
    }

    const resolvedDraft = resolveDocument(draftDoc, masterData)
    expect(resolvedDraft.onaylayanPersonelAdi).toBe('Personel A')
    expect(resolvedDraft.hazirlayanPersonelAdi).toBe('Personel B')
    expect(resolvedDraft.birimAdi).toBe('Fen İşleri')
    expect(resolvedDraft.vmakamina).toBe('FEN İŞLERİ MÜDÜRLÜĞÜNE')
    expect((resolvedDraft.komisyonUyeleri as any[])[0].adSoyad).toBe('Personel A')

    // Onaylı/kilitli snapshot tarihsel adları korur
    const lockedDoc = {
      ...draftDoc,
      snapshot: {
        locked: true,
        schemaVersion: 2 as const,
        historicalData: {
          onaylayanPersonelAdi: 'Eski Yetkili',
          birimAdi: 'Eski Birim'
        }
      }
    }
    const resolvedLocked = resolveDocument(lockedDoc, masterData)
    expect(resolvedLocked.onaylayanPersonelAdi).toBe('Eski Yetkili')
    expect(resolvedLocked.birimAdi).toBe('Eski Birim')
  })

  it('normalizeKurumUst JSON string ve satırlı metni string[] dizisine çevirir', () => {
    expect(normalizeKurumUst('["T.C.","BELEDİYE"]')).toEqual(['T.C.', 'BELEDİYE'])
    expect(normalizeKurumUst('T.C.\nBELEDİYE')).toEqual(['T.C.', 'BELEDİYE'])
  })
})
