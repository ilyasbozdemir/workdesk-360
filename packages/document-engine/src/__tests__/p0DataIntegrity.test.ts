import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderToString } from 'react-dom/server'
import {
  DocumentEngine,
  DocumentRenderer,
  TemplateRegistry,
  type DocumentStorageAdapter
} from '../index'

describe('P0 Veri Doğruluğu: Snapshot Kalem/Personel Senkronu ve Projeksiyon Eşitliği', () => {
  const TEMPLATE_KEY = 'p0_test_belge'

  beforeEach(() => {
    TemplateRegistry.default.unregister?.(TEMPLATE_KEY)
    DocumentEngine.setHeaderResolver(async () => ({
      antetSatirlari: ['T.C.', 'GÜNEYYURT BELEDİYESİ'],
      kurumAdi: 'GÜNEYYURT BELEDİYESİ'
    }))
  })

  it('kilitsiz snapshot yeniden açıldığında kalem ekleme/silme/miktar/ad değişiklikleri ve personel unvan güncellemesi yansır; manuel not korunur', async () => {
    let liveSource: Record<string, any> = {
      antetSatirlari: ['T.C.', 'GÜNEYYURT BELEDİYESİ'],
      konu: 'Yazılım Alımı',
      harcamaYetkilisiAdi: 'Ahmet ARI',
      harcamaYetkilisiUnvan: 'Mali Hizmetler Müdürü',
      fiyatKomisyonu: [
        { adSoyad: 'Mehmet YILMAZ', unvan: 'Mühendis', gorevi: 'Başkan' }
      ],
      ihtiyacKalemleri: [
        { id: 1, siraNo: 1, malzemeAdi: 'Eski Kalem Adı', miktar: 5, birim: 'Adet', birimFiyat: 100, toplamTutar: 500, ozelligi: 'İlk şart' },
        { id: 2, siraNo: 2, malzemeAdi: 'Silinecek Kalem', miktar: 2, birim: 'Adet', birimFiyat: 50, toplamTutar: 100 }
      ],
      kalemler: [
        { id: 1, siraNo: 1, malzemeAdi: 'Eski Kalem Adı', miktar: 5, birim: 'Adet', birimFiyat: 100, toplamTutar: 500, ozelligi: 'İlk şart' },
        { id: 2, siraNo: 2, malzemeAdi: 'Silinecek Kalem', miktar: 2, birim: 'Adet', birimFiyat: 50, toplamTutar: 100 }
      ],
      yaklasikMaliyet: 600
    }

    const savedRecord = {
      id: 10,
      sablonVersiyon: 2,
      data: {
        schemaVersion: 2,
        antetSatirlari: ['T.C.', 'ESKİ ANTET'],
        konu: 'Yazılım Alımı',
        kullaniciOzelNotu: 'Kullanıcının elle yazdığı not',
        harcamaYetkilisiAdi: 'Ahmet ARI',
        harcamaYetkilisiUnvan: 'Eski Unvan',
        fiyatKomisyonu: [
          { adSoyad: 'Eski Üye', unvan: 'Memur', gorevi: 'Üye' }
        ],
        ihtiyacKalemleri: [
          { id: 1, siraNo: 1, malzemeAdi: 'Eski Kalem Adı', miktar: 5, birim: 'Adet', birimFiyat: 100, toplamTutar: 500, ozelligi: 'Kullanıcı özel özelliği' },
          { id: 2, siraNo: 2, malzemeAdi: 'Silinecek Kalem', miktar: 2, birim: 'Adet', birimFiyat: 50, toplamTutar: 100 }
        ],
        kalemler: [
          { id: 1, siraNo: 1, malzemeAdi: 'Eski Kalem Adı', miktar: 5, birim: 'Adet', birimFiyat: 100, toplamTutar: 500, ozelligi: 'Kullanıcı özel özelliği' },
          { id: 2, siraNo: 2, malzemeAdi: 'Silinecek Kalem', miktar: 2, birim: 'Adet', birimFiyat: 50, toplamTutar: 100 }
        ],
        yaklasikMaliyet: 600
      }
    }

    TemplateRegistry.register(
      {
        templateKey: TEMPLATE_KEY,
        name: 'P0TestBelge',
        title: 'P0 Test Belgesi',
        category: 'test',
        categoryLabel: 'Test',
        orientation: 'portrait',
        resolver: { resolve: async () => liveSource },
        renderer: ({ data }) => React.createElement('div', null, JSON.stringify(data))
      },
      { allowOverride: true }
    )

    // Dosyada: Kalem 1 adı & miktarı güncellendi, Kalem 2 silindi, Kalem 3 eklendi; personel unvanı ve komisyon değişti
    liveSource = {
      ...liveSource,
      harcamaYetkilisiUnvan: 'Belediye Başkan Yardımcısı',
      fiyatKomisyonu: [
        { adSoyad: 'Mehmet YILMAZ', unvan: 'Baş Mühendis', gorevi: 'Başkan' },
        { adSoyad: 'Ayşe DEMİR', unvan: 'Şef', gorevi: 'Üye' }
      ],
      ihtiyacKalemleri: [
        { id: 1, siraNo: 1, malzemeAdi: 'Yeni Kalem Adı', miktar: 12, birim: 'Adet', birimFiyat: 100, toplamTutar: 1200, ozelligi: 'Varsayılan' },
        { id: 3, siraNo: 2, malzemeAdi: 'Yeni Eklenen Kalem', miktar: 4, birim: 'Kutu', birimFiyat: 250, toplamTutar: 1000 }
      ],
      kalemler: [
        { id: 1, siraNo: 1, malzemeAdi: 'Yeni Kalem Adı', miktar: 12, birim: 'Adet', birimFiyat: 100, toplamTutar: 1200, ozelligi: 'Varsayılan' },
        { id: 3, siraNo: 2, malzemeAdi: 'Yeni Eklenen Kalem', miktar: 4, birim: 'Kutu', birimFiyat: 250, toplamTutar: 1000 }
      ],
      yaklasikMaliyet: 2200
    }

    const storage: DocumentStorageAdapter = {
      getDocument: vi.fn(async () => ({ success: true, exists: true, record: savedRecord })),
      saveDocument: vi.fn(async () => ({ success: true })),
      deleteDocument: vi.fn(async () => ({ success: true })),
      resetDocument: vi.fn(async () => ({ success: true }))
    }

    DocumentEngine.setStorageAdapter(storage)

    const res = await DocumentEngine.loadOrCreateDocument({
      dosyaId: 1,
      templateKey: TEMPLATE_KEY
    })

    const data = res.data as Record<string, any>
    // Kalem 2 silinmiş, Kalem 1 adı ve miktarı güncellenmiş, Kalem 3 eklenmiş olmalı
    expect(data.ihtiyacKalemleri).toHaveLength(2)
    expect(data.ihtiyacKalemleri[0].malzemeAdi).toBe('Yeni Kalem Adı')
    expect(data.ihtiyacKalemleri[0].miktar).toBe(12)
    expect(data.ihtiyacKalemleri[0].ozelligi).toBe('Kullanıcı özel özelliği')
    expect(data.ihtiyacKalemleri[1].id).toBe(3)
    expect(data.kalemler).toHaveLength(2)
    expect(data.yaklasikMaliyet).toBe(2200)
    // Personel unvanı ve komisyon kadrosu canlı veriden güncellenmiş olmalı
    expect(data.harcamaYetkilisiUnvan).toBe('Belediye Başkan Yardımcısı')
    expect(data.fiyatKomisyonu).toHaveLength(2)
    expect(data.fiyatKomisyonu[0].unvan).toBe('Baş Mühendis')
    // Kullanıcının özel notu korunmuş olmalı
    expect(data.kullaniciOzelNotu).toBe('Kullanıcının elle yazdığı not')
  })

  it('kilitli (snapshot.locked: true) belgede eski kalem ve personel unvanı korunur', async () => {
    const lockedRecord = {
      id: 11,
      sablonVersiyon: 2,
      data: {
        schemaVersion: 2,
        snapshot: { locked: true, lockedAt: '2026-01-01T00:00:00Z' },
        harcamaYetkilisiAdi: 'Ahmet ARI',
        harcamaYetkilisiUnvan: 'Tarihsel Unvan',
        ihtiyacKalemleri: [{ id: 1, siraNo: 1, malzemeAdi: 'Kilitli Kalem', miktar: 3 }]
      }
    }

    const resolveSpy = vi.fn(async () => ({
      harcamaYetkilisiUnvan: 'Yeni Unvan',
      ihtiyacKalemleri: [{ id: 1, siraNo: 1, malzemeAdi: 'Değişmiş Kalem', miktar: 99 }]
    }))

    TemplateRegistry.register(
      {
        templateKey: TEMPLATE_KEY,
        name: 'P0TestBelge',
        title: 'P0 Test Belgesi',
        category: 'test',
        categoryLabel: 'Test',
        orientation: 'portrait',
        resolver: { resolve: resolveSpy },
        renderer: ({ data }) => React.createElement('div', null, JSON.stringify(data))
      },
      { allowOverride: true }
    )

    const storage: DocumentStorageAdapter = {
      getDocument: vi.fn(async () => ({ success: true, exists: true, record: lockedRecord })),
      saveDocument: vi.fn(async () => ({ success: true })),
      deleteDocument: vi.fn(async () => ({ success: true })),
      resetDocument: vi.fn(async () => ({ success: true }))
    }

    DocumentEngine.setStorageAdapter(storage)

    const res = await DocumentEngine.loadOrCreateDocument({
      dosyaId: 1,
      templateKey: TEMPLATE_KEY
    })

    const data = res.data as Record<string, any>
    expect(resolveSpy).not.toHaveBeenCalled()
    expect(data.harcamaYetkilisiUnvan).toBe('Tarihsel Unvan')
    expect(data.ihtiyacKalemleri[0].malzemeAdi).toBe('Kilitli Kalem')
    expect(data.ihtiyacKalemleri[0].miktar).toBe(3)
  })

  it('DocumentRenderer (Preview) ve DocumentEngine.compileHtml (PDF) aynı dataMapping projeksiyonunu uygular', () => {
    let previewReceived: Record<string, unknown> | null = null
    let pdfReceived: Record<string, unknown> | null = null
    let mode: 'preview' | 'pdf' = 'preview'

    TemplateRegistry.register(
      {
        templateKey: TEMPLATE_KEY,
        name: 'P0ProjectionTest',
        title: 'P0 Projection Test',
        category: 'test',
        categoryLabel: 'Test',
        orientation: 'portrait',
        dataMapping: {
          konu: { aciklama: 'İşin konusu' },
          muayeneKomisyonu: { aciklama: 'Komisyon' }
        },
        renderer: ({ data }) => {
          if (mode === 'preview') previewReceived = data as Record<string, unknown>
          else pdfReceived = data as Record<string, unknown>
          return React.createElement('div', null, String((data as any)?.konu || ''))
        }
      },
      { allowOverride: true }
    )

    const rawInput = {
      konu: 'Yazıcı Alımı',
      muayeneKomisyonu: [{ adSoyad: 'Ali Veli' }],
      kurumIci: true,
      kurumAdres: 'Gizlenmeli (Kurum İçi)',
      gereksizBaskaSablonAlani: 'Silinmeli',
      _internalFlag: true
    }

    mode = 'preview'
    renderToString(
      React.createElement(DocumentRenderer, {
        templateKey: TEMPLATE_KEY,
        data: rawInput
      })
    )

    mode = 'pdf'
    DocumentEngine.compileHtml({
      templateKey: TEMPLATE_KEY,
      data: rawInput
    })

    expect(previewReceived).toEqual(pdfReceived)
    expect(previewReceived).toHaveProperty('konu', 'Yazıcı Alımı')
    expect(previewReceived).toHaveProperty('muayeneKomisyonu')
    expect(previewReceived).not.toHaveProperty('gereksizBaskaSablonAlani')
    expect(previewReceived).not.toHaveProperty('_internalFlag')
    expect(previewReceived).not.toHaveProperty('kurumAdres')
  })
})
