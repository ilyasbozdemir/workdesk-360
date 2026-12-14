import React from 'react'
import { describe, it, expect, beforeAll } from 'vitest'
import { renderToString } from 'react-dom/server'
import { DocumentRenderer } from '@worksuite-360/document-engine'
import { registerTeminTemplates } from '@temin360/document-templates'
import {
  buildProjectedDocumentData,
  compileDocumentHtml,
  refreshDocumentFromDb
} from '../hooks/helpers/previewExportUtils'

describe('P0 Preview vs Export (PDF/DOCX/Print) Gerçek Firma Teklifi Eşitliği', () => {
  beforeAll(() => {
    registerTeminTemplates()
  })

  const buildSampleFirmQuoteFormData = () => ({
    antetSatirlari: ['T.C.', 'TEST BELEDİYE BAŞKANLIĞI', 'Fen İşleri Müdürlüğü'],
    kurumAdi: 'Test Belediye Başkanlığı',
    mudurluk: 'Fen İşleri Müdürlüğü',
    isAdi: 'Masaüstü Bilgisayar Alımı',
    isinAdi: 'Masaüstü Bilgisayar Alımı',
    dosyaKonusu: 'Masaüstü Bilgisayar Alımı',
    dosyaNo: '2026/15',
    tarih: '2026-06-10',
    dosyaTarihi: '2026-06-01',
    hesaplamaEsasi: 'En Düşük fiyat esasına göre',
    hesaplamaEsasiText: 'En Düşük fiyat esasına göre',
    firmalar: [
      {
        id: 1,
        temin_firma_id: 1,
        firma_id: 101,
        unvan: 'Alfa Bilişim A.Ş.',
        firmaAdi: 'Alfa Bilişim A.Ş.',
        vergiNo: '1111111111',
        adres: 'Ankara',
        teklifToplami: 40000,
        kazandi_mi: 1
      },
      {
        id: 2,
        temin_firma_id: 2,
        firma_id: 102,
        unvan: 'Beta Teknoloji Ltd. Şti.',
        firmaAdi: 'Beta Teknoloji Ltd. Şti.',
        vergiNo: '2222222222',
        adres: 'İzmir',
        teklifToplami: 46000,
        kazandi_mi: 0
      }
    ],
    ihtiyacKalemleri: [
      {
        id: 10,
        siraNo: 1,
        malzemeAdi: 'İş İstasyonu Bilgisayar',
        ozelligi: '32GB RAM, 1TB SSD',
        birimi: 'Adet',
        miktar: 2,
        firmaTeklifleri: [
          { firmaId: 1, temin_firma_id: 1, firmaAdi: 'Alfa Bilişim A.Ş.', birimFiyat: 20000 },
          { firmaId: 2, temin_firma_id: 2, firmaAdi: 'Beta Teknoloji Ltd. Şti.', birimFiyat: 23000 }
        ],
        firmaTeklifleriDetay: [
          { firmaId: 1, temin_firma_id: 1, firmaAdi: 'Alfa Bilişim A.Ş.', birimFiyat: 20000 },
          { firmaId: 2, temin_firma_id: 2, firmaAdi: 'Beta Teknoloji Ltd. Şti.', birimFiyat: 23000 }
        ],
        enDusukFiyat: 20000,
        ortalamaFiyat: 21500,
        enUygunFirmaAdi: 'Alfa Bilişim A.Ş.'
      }
    ],
    komisyon: [
      { adSoyad: 'Mehmet Demir', unvan: 'Mühendis', gorevi: 'Üye' },
      { adSoyad: 'Ayşe Kaya', unvan: 'Tekniker', gorevi: 'Üye' }
    ],
    harcamaYetkilisiAdi: 'Ahmet ARI',
    harcamaYetkilisiUnvan: 'Fen İşleri Müdürü',
    baskanAdi: 'Ahmet ARI',
    baskanUnvan: 'Fen İşleri Müdürü',
    gereksizBaskaSablonAlani: 'STRIP_ME'
  })

  it('Piyasa Fiyat Araştırması Tutanağı: gerçek firma teklifleri Preview ve Export HTML çıktısında birebir aynı ve eksiksiz görünür', () => {
    const formData = buildSampleFirmQuoteFormData()

    const previewProjected = buildProjectedDocumentData({
      templateKey: 'piyasa-fiyat-arastirma-tutanagi',
      formData,
      localShowLogoLeft: false,
      localShowLogoRight: false,
      orientation: 'landscape'
    })

    const previewHtml = renderToString(
      React.createElement(DocumentRenderer, {
        templateKey: 'piyasa-fiyat-arastirma-tutanagi',
        data: previewProjected,
        orientation: 'landscape',
        chrome: 'bare',
        isEditing: false,
        personelListesi: [],
        firmaListesi: [],
        birimListesi: []
      })
    )

    const exportHtml = compileDocumentHtml({
      activeTemplateConf: {
        id: 'piyasa-fiyat-arastirma-tutanagi',
        name: 'Piyasa Fiyat Araştırması Tutanağı'
      },
      formData,
      personelListesi: [],
      firmaListesi: [],
      localShowLogoLeft: false,
      localShowLogoRight: false,
      logoLeft: null,
      logoRight: null,
      institutionLogo: null,
      orientation: 'landscape'
    })

    // Preview ve Export gövdeleri birebir aynı olmalı
    expect(exportHtml).toContain(previewHtml)
    // Gerçek firma adları ve teklif birim fiyatları (20.000,00 / 23.000,00) korunmuş olmalı ("-" ile silinmemiş!)
    expect(previewHtml).toContain('Alfa Bilişim A.Ş.')
    expect(previewHtml).toContain('Beta Teknoloji Ltd. Şti.')
    expect(previewHtml).toContain('20.000,00')
    expect(previewHtml).toContain('23.000,00')
    expect(previewHtml).toContain('40.000,00')
    expect(previewProjected).not.toHaveProperty('gereksizBaskaSablonAlani')
  })

  it('Yaklaşık Maliyet Cetveli: gerçek firma teklifleri Preview ve Export HTML çıktısında birebir aynı ve eksiksiz görünür', () => {
    const formData = buildSampleFirmQuoteFormData()

    const previewProjected = buildProjectedDocumentData({
      templateKey: 'yaklasik-maliyet-cetveli',
      formData,
      localShowLogoLeft: false,
      localShowLogoRight: false,
      orientation: 'landscape'
    })

    const previewHtml = renderToString(
      React.createElement(DocumentRenderer, {
        templateKey: 'yaklasik-maliyet-cetveli',
        data: previewProjected,
        orientation: 'landscape',
        chrome: 'bare',
        isEditing: false,
        personelListesi: [],
        firmaListesi: [],
        birimListesi: []
      })
    )

    const exportHtml = compileDocumentHtml({
      activeTemplateConf: {
        id: 'yaklasik-maliyet-cetveli',
        name: 'Yaklaşık Maliyet Hesap Cetveli'
      },
      formData,
      personelListesi: [],
      firmaListesi: [],
      localShowLogoLeft: false,
      localShowLogoRight: false,
      logoLeft: null,
      logoRight: null,
      institutionLogo: null,
      orientation: 'landscape'
    })

    expect(exportHtml).toContain(previewHtml)
    expect(previewHtml).toContain('Alfa Bilişim A.Ş.')
    expect(previewHtml).toContain('Beta Teknoloji Ltd. Şti.')
    expect(previewHtml).toContain('20.000,00')
    expect(previewHtml).toContain('23.000,00')
    expect(previewProjected).not.toHaveProperty('gereksizBaskaSablonAlani')
  })

  it('refreshDocumentFromDb kilitli snapshot (snapshot.locked === true) olduğunda mevcut veriyi aynen döndürür', async () => {
    const lockedFormData = {
      snapshot: { locked: true },
      konu: 'Kilitli Onay Belgesi',
      harcamaYetkilisiUnvan: 'Eski Kilitli Unvan'
    }
    const result = await refreshDocumentFromDb({
      activeDosyaId: 1,
      resolvedId: 'harcama-talimati',
      currentFormData: lockedFormData,
      overwritePersonnel: true
    })
    expect(result).toBe(lockedFormData)
  })
})
