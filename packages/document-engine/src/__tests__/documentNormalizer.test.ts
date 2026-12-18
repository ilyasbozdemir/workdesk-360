import { describe, expect, it } from 'vitest'
import {
  migrateDocumentToV2,
  normalizeDocumentForStorage,
  normalizeKurumUst,
  resolveDocument,
  splitDocumentIntoLayers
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

  it('8 katlı komisyon kopyalarını, runtime _ bayraklarını ve base64 logoları Record katmanından temizler ve 6 katmana ayırır', () => {
    const member = {
      id: 101,
      personelId: 16,
      adSoyad: 'Anonim Görevli 1',
      unvan: 'Tekniker',
      gorev: 'Fiyat Araştırma Görevlisi',
      rol: 'Üye',
      asil: true,
      imzaTuru: 'İmza'
    }
    const raw = {
      dosyaId: 42,
      dosyaNo: '2026/1',
      konu: 'Örnek Mal Alımı',
      solLogo: 'data:image/png;base64,AAAA',
      sagLogo: 'data:image/png;base64,BBBB',
      _hasSavedSnapshot: false,
      _isBaseDefaultAntet: true,
      _hasLiveDossierCommission: true,
      _liveFiyatKomisyonu: [member],
      _liveCommissionOfficers: [member],
      gorevlendirilenler: [member],
      dagitimListesi: [member],
      fiyatArastirmaGorevlileri: [member],
      komisyon: [member],
      komisyonUyeleri: [member],
      gorevliler: [member]
    }

    const layers = splitDocumentIntoLayers(
      raw,
      { personelListesi: [{ id: 16, ad_soyad: 'Güncel Görevli', unvan: 'Mühendis' }] },
      { templateOptions: [{ id: 'harcama-talimati', label: 'Harcama Talimatı' }] },
      { selectedDocId: 'harcama-talimati', orientation: 'portrait' }
    )

    // Record katmanında tekrarlı komisyon aliasları, runtime bayrakları ve base64 logolar bulunmamalı
    expect(layers.record.schemaVersion).toBe(2)
    expect(layers.record.fiyatKomisyonu).toEqual([
      { personelId: 16, rol: 'Üye', asil: true, imzaTuru: 'İmza', aktifKatilim: true }
    ])
    expect(layers.record).not.toHaveProperty('gorevlendirilenler')
    expect(layers.record).not.toHaveProperty('dagitimListesi')
    expect(layers.record).not.toHaveProperty('fiyatArastirmaGorevlileri')
    expect(layers.record).not.toHaveProperty('komisyon')
    expect(layers.record).not.toHaveProperty('komisyonUyeleri')
    expect(layers.record).not.toHaveProperty('gorevliler')
    expect(layers.record).not.toHaveProperty('_liveFiyatKomisyonu')
    expect(layers.record).not.toHaveProperty('_hasSavedSnapshot')
    expect(layers.record).not.toHaveProperty('solLogo')
    expect(layers.record).not.toHaveProperty('sagLogo')

    // Master, Lookup ve Runtime katmanları ayrı tutulmalı
    expect(layers.master.kurum?.solLogo).toBe('data:image/png;base64,AAAA')
    expect(layers.lookup.templateOptions).toHaveLength(1)
    expect(layers.runtime.hasSavedSnapshot).toBe(false)
    expect(layers.runtime.hasLiveDossierCommission).toBe(true)
    expect(layers.form.konu).toBe('Örnek Mal Alımı')
  })

  it('çift serileşmiş bozuk metinleri (["[]"], "", ["\"\""]) temizler', () => {
    const cleaned = normalizeDocumentForStorage({
      kurumAdi: '["[]"]',
      sunulacakKurumAdi: '""',
      idareAdi: '""',
      harcamaBirimi: '""',
      birimAdi: '""',
      sunulacakMakamAdi: '""',
      antetSatirlari: ['[]'],
      kurumUst: ['""'],
      konu: 'Yazılım ve Bulut Hizmeti Alımı'
    })
    expect(cleaned.kurumAdi).toBe('')
    expect(cleaned.idareAdi).toBe('')
    expect(cleaned.sunulacakMakamAdi).toBe('')
    expect(cleaned.antetSatirlari).toEqual([])
    expect(cleaned.kurumUst).toEqual([])
    expect(cleaned.konu).toBe('Yazılım ve Bulut Hizmeti Alımı')
  })

  it('resolveDocument komisyon üyelerinde komisyonGorevi/gorevi ve isim-unvan hidrasyonunu korur', () => {
    const doc = {
      schemaVersion: 2 as const,
      fiyatKomisyonu: [
        { personelId: 10, rol: 'Üye', asil: true, imzaTuru: 'İmza', aktifKatilim: true },
        { personelId: 0, rol: 'Başkan', adSoyad: 'Serbest Başkan', unvan: 'Şef', asil: true, imzaTuru: 'İmza', aktifKatilim: true }
      ]
    }
    const resolved = resolveDocument(doc, {
      personelListesi: [{ id: 10, ad_soyad: 'Fatma Yılmaz', unvan: 'Mali Hizmetler Uzmanı' }]
    })
    const list = resolved.fiyatArastirmaGorevlileri as Array<Record<string, any>>
    expect(list).toHaveLength(2)
    expect(list[0].adSoyad).toBe('Fatma Yılmaz')
    expect(list[0].unvan).toBe('Mali Hizmetler Uzmanı')
    expect(list[0].komisyonGorevi).toBe('Üye')
    expect(list[1].adSoyad).toBe('Serbest Başkan')
    expect(list[1].komisyonGorevi).toBe('Başkan')
  })

  it('DATA_TeminKomisyon satır idsi personelId olarak yorumlanıp adSoyad/unvan silinmez ve master eksikse view fallback korunur', () => {
    const rawMembers = [
      { id: 41, adSoyad: 'Ali Kaya', unvan: 'Mühendis', gorevi: 'Üye' },
      { id: 42, personelId: 999, adSoyad: 'Pasif Personel', unvan: 'Tekniker', gorevi: 'Üye' }
    ]
    const layers = splitDocumentIntoLayers(
      { fiyatKomisyonu: rawMembers },
      { personelListesi: [] }
    )
    const fromRecord = resolveDocument(layers.record, layers.master)
    expect((fromRecord.fiyatArastirmaGorevlileri as any[])[0].adSoyad).toBe('Ali Kaya')
    expect((fromRecord.fiyatArastirmaGorevlileri as any[])[0].unvan).toBe('Mühendis')
    const mergedWithView = { ...fromRecord, ...layers.view }
    expect((mergedWithView.fiyatArastirmaGorevlileri as any[])[1].adSoyad).toBe('Pasif Personel')
    expect((mergedWithView.fiyatArastirmaGorevlileri as any[])[1].unvan).toBe('Tekniker')
  })
})
