// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { initializeDatabase } from '@dt/database'
import {
  createProcurementIpcClient,
  type IpcMainLike,
  type IpcRendererLike
} from '@temin360/direct-procurement-core'
import {
  DocumentEngine,
  migrateDocumentToV2,
  normalizeDocumentForStorage,
  projectTemplateData,
  smartMergeDocumentData
} from '@worksuite-360/document-engine'
import {
  DefaultDocumentResolver,
  InstitutionalHeaderProvider,
  getTemplateMapping,
  registerTeminTemplates
} from '@temin360/document-templates'
import type { MainDb, WorkspaceLike } from '../../infrastructure/MainSqlExecutor'
import { registerProcurementIpc } from '../procurement.ipc'

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
type DatabaseSync = InstanceType<typeof DatabaseSync>

function createRealInitializedDb(): DatabaseSync & { pragma: (s: string) => any } {
  const db = new DatabaseSync(':memory:') as DatabaseSync & {
    pragma: (s: string) => any
    transaction: <T>(fn: (...args: any[]) => T) => (...args: any[]) => T
  }
  db.pragma = (stmt: string) => {
    const trimmed = stmt.trim()
    if (trimmed.includes('=')) {
      db.exec(`PRAGMA ${trimmed}`)
      return undefined
    }
    return db.prepare(`PRAGMA ${trimmed}`).all()
  }
  db.transaction = <T>(fn: (...args: any[]) => T) => {
    return (...args: any[]) => {
      db.exec('BEGIN')
      try {
        const result = fn(...args)
        db.exec('COMMIT')
        return result
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
    }
  }
  initializeDatabase(db as any, 'temin360')
  return db
}

function seedFullRealisticDossier(db: DatabaseSync) {
  db.prepare(`
    UPDATE TANIM_Kurum
    SET kurum_adi = 'Örnek Belediye Başkanlığı',
        ust_kurum_adi = 'T.C.',
        kurum_anteti = '["T.C.","ÖRNEK BELEDİYE BAŞKANLIĞI"]',
        makam_adi = 'BELEDİYE BAŞKANLIĞI MAKAMINA',
        il = 'Ankara', ilce = 'Çankaya', detsis_kodu = '96904102',
        adres = 'Atatürk Bulvarı No:1 Çankaya/Ankara',
        telefon = '0312 111 22 33', eposta = 'bilgi@ornek.bel.tr'
    WHERE id = 1
  `).run()

  db.prepare(`
    INSERT INTO TANIM_Birim (id, ad, birim_adi, antet_ek_satir, sunum_makami, aktif_mi)
    VALUES (1, 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'BAŞKANLIK MAKAMINA', 1)
  `).run()

  db.prepare(`
    INSERT INTO TANIM_Personel (id, ad_soyad, unvan, birim, birim_id, aktif_mi)
    VALUES
      (1, 'Mehmet Demir', 'Şube Müdürü', 'Destek Hizmetleri Müdürlüğü', 1, 1),
      (2, 'Ayşe Kaya', 'Gerçekleştirme Görevlisi', 'Destek Hizmetleri Müdürlüğü', 1, 1),
      (3, 'Ali Yılmaz', 'Harcama Yetkilisi', 'Destek Hizmetleri Müdürlüğü', 1, 1),
      (4, 'Fatma Çelik', 'Mühendis', 'Destek Hizmetleri Müdürlüğü', 1, 1),
      (5, 'Hasan Arslan', 'Tekniker', 'Destek Hizmetleri Müdürlüğü', 1, 1)
  `).run()

  db.prepare(`
    INSERT INTO TANIM_Firma (id, firma_tipi, unvan, vergi_no, adres, telefon, email, aktif_mi)
    VALUES
      (10, 'TUZEL', 'Alfa Bilişim A.Ş.', '1111111111', 'Çankaya/Ankara', '0312 444 00 01', 'alfa@ornek.com', 1),
      (11, 'TUZEL', 'Beta Teknoloji Ltd.', '2222222222', 'Konak/İzmir', '0232 444 00 02', 'beta@ornek.com', 1)
  `).run()

  db.prepare(`
    INSERT INTO DATA_TeminDosyasi (
      id, temin_no, butce_yili, konu, isin_aciklamasi, tur, ihale_sekli,
      birim_id, harcama_birimi, sunulacak_makam, evrak_sayisi,
      dosya_acilis_tarihi, teslim_tarihi, teslim_gun,
      yaklasik_maliyet, ekonomik_kod, butce_kodu, yatirim_proje_no,
      avans_verilecek_mi,
      hazirlayan_personel_id, onay_personel_id, talep_eden_personel_id
    ) VALUES (
      1, '2026/101', 2026, 'Sunucu ve Yazılım Lisansı Alımı',
      'Kurum veri merkezi için yüksek erişilebilirlikli sunucu ve lisans temini',
      'Mal', '22/b',
      1, 'Destek Hizmetleri Müdürlüğü', 'ÖZEL DOSYA MAKAMI', '96904102-934.02-0101',
      '2026-05-15', '2026-06-15', 30,
      125000.50, '03.02.01.01', '01.03.09.00-03.2', '2026K120045',
      1,
      1, 3, 2
    )
  `).run()

  db.prepare(`
    INSERT INTO DATA_TeminKalem (id, temin_dosya_id, sira_no, kalem_adi, miktar, birim, aciklama, kdv_orani)
    VALUES (1, 1, 1, 'Rack Sunucu', 2, 'Adet', '2U Dual Xeon 128GB RAM', 20)
  `).run()

  db.prepare(`
    INSERT INTO DATA_TeminFirma (id, temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
    VALUES
      (100, 1, 10, 'Alfa Bilişim A.Ş.', 'Kazandı', 11800000, 1),
      (101, 1, 11, 'Beta Teknoloji Ltd.', 'Teklif Verdi', 12400000, 1)
  `).run()

  db.prepare(`
    INSERT INTO DATA_TeminKalemTeklif (id, temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat, kdv_tutari, teklif_verildi_mi)
    VALUES
      (1, 1, 1, 100, 59000, 23600, 1),
      (2, 1, 1, 101, 62000, 24800, 1)
  `).run()

  db.prepare(`
    INSERT OR IGNORE INTO TANIM_Komisyon (id, ad)
    VALUES (101, 'Piyasa Fiyat Araştırma Komisyonu'), (102, 'Muayene ve Kabul Komisyonu')
  `).run()

  db.prepare(`
    INSERT INTO DATA_TeminKomisyon (id, temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, komisyon_turu, belgede_goster)
    VALUES
      (1, 1, 101, 4, 'Fatma Çelik', 'Mühendis', 'Komisyon Başkanı', 'piyasa', 1),
      (2, 1, 101, 5, 'Hasan Arslan', 'Tekniker', 'Üye', 'piyasa', 1),
      (3, 1, 102, 4, 'Fatma Çelik', 'Mühendis', 'Başkan', 'muayene', 1),
      (4, 1, 102, 5, 'Hasan Arslan', 'Tekniker', 'Üye', 'muayene', 1)
  `).run()
}

function setupRuntime(db: DatabaseSync, pdfSpy: (html: string, opts?: any) => Promise<Buffer>) {
  const handlers = new Map<string, (event: any, ...args: any[]) => any>()
  const ipcMain: IpcMainLike = {
    handle(channel, listener) {
      handlers.set(channel, listener)
    },
    removeHandler(channel) {
      handlers.delete(channel)
    }
  }
  const ipcRenderer: IpcRendererLike = {
    async invoke(channel, ...args) {
      const listener = handlers.get(channel)
      if (!listener) throw new Error(`Kayıtlı IPC kanalı yok: ${channel}`)
      return listener({ sender: { getURL: () => 'http://localhost:5173/' } }, ...args)
    }
  }
  const workspace: WorkspaceLike = {
    getDb: () => db as unknown as MainDb,
    recordMutation: () => undefined,
    isDirty: () => false,
    save: () => undefined
  }
  registerTeminTemplates()
  registerProcurementIpc({
    ipc: ipcMain,
    workspace,
    pdfRenderer: pdfSpy
  })
  return { client: createProcurementIpcClient(ipcRenderer) }
}

describe('TEMİN 360 — Production Belge Veri Kaybı ve Dev/Prod Eşitlik Doğrulaması (İş Paketi A+B)', () => {
  let pdfSpy: ReturnType<typeof vi.fn<(html: string, opts?: any) => Promise<Buffer>>>

  beforeEach(() => {
    InstitutionalHeaderProvider.clearCache()
    pdfSpy = vi.fn(async () => Buffer.from('%PDF-1.4\n%OK\n%%EOF'))
  })

  it('Onay Belgesi: Dev/Renderer yolu ve Production/Main Pipeline yolu aynı eksiksiz alanları üretir (sıfır undefined)', async () => {
    const db = createRealInitializedDb()
    seedFullRealisticDossier(db)
    const { client } = setupRuntime(db, pdfSpy)

    const queryExecutor = async (sql: string, params: any[] = []) => {
      const trimmed = sql.trim().toUpperCase()
      if (trimmed.startsWith('UPDATE') || trimmed.startsWith('INSERT') || trimmed.startsWith('DELETE')) {
        db.prepare(sql).run(...params)
        return []
      }
      return db.prepare(sql).all(...params)
    }

    // 1. Production / Main Canonical Pipeline
    const prodPreview = await client.previewDocument({
      dossierId: 1,
      templateId: 'dogrudan_temin_onay_belgesi'
    })
    const prodPdf = await client.exportDocumentPdf({
      dossierId: 1,
      templateId: 'dogrudan_temin_onay_belgesi'
    })
    expect(prodPreview.success).toBe(true)
    expect(prodPdf.success).toBe(true)
    if (!prodPreview.success) return

    const prodHtml = prodPreview.data.html
    expect(prodHtml).not.toContain('undefined')
    expect(prodHtml).toContain('Örnek Belediye Başkanlığı')
    expect(prodHtml).toContain('ÖZEL DOSYA MAKAMI')
    expect(prodHtml).toContain('22/b')
    expect(prodHtml).toContain('2026K120045')
    expect(prodHtml).toContain('Avans verilecektir.')
    expect(prodHtml).toContain('03.02.01.01')
    expect(prodHtml).toContain('yüksek erişilebilirlikli sunucu')
    expect(prodHtml).toContain('Mehmet Demir')
    expect(prodHtml).toContain('Şube Müdürü')
    expect(prodHtml).toContain('Ali Yılmaz')
    expect(prodHtml).toContain('Harcama Yetkilisi')
    expect(prodHtml).toContain('Fatma Çelik')
    expect(pdfSpy).toHaveBeenCalledWith(prodHtml, expect.any(Object))

    // 2. Dev / Renderer DefaultDocumentResolver yolu (aynı dosya ve şablon)
    const resolver = new DefaultDocumentResolver()
    const headerData = await InstitutionalHeaderProvider.resolve({
      dosyaId: 1,
      templateKey: 'dogrudan_temin_onay_belgesi',
      queryExecutor
    })
    const rendererRaw = await resolver.resolve({
      dosyaId: 1,
      templateKey: 'dogrudan_temin_onay_belgesi',
      queryExecutor,
      headerData
    })
    const rendererProjected = projectTemplateData(
      rendererRaw,
      getTemplateMapping('dogrudan_temin_onay_belgesi')
    )
    const devHtml = DocumentEngine.compileHtml({
      templateKey: 'dogrudan_temin_onay_belgesi',
      data: rendererProjected
    })

    // Dev ve Production çıktısı temel tüm alanlarda eşit olmalı
    expect(devHtml).not.toContain('undefined')
    expect(devHtml).toContain('Örnek Belediye Başkanlığı')
    expect(devHtml).toContain('ÖZEL DOSYA MAKAMI')
    expect(devHtml).toContain('22/b')
    expect(devHtml).toContain('2026K120045')
    expect(devHtml).toContain('Avans verilecektir.')
    expect(devHtml).toContain('Mehmet Demir')
    expect(devHtml).toContain('Ali Yılmaz')
  })

  it('migrateDocumentToV2 idempotent çalışır; smartMerge eski .temin v1 verisini, dolu alanları ve bilinçli silmeyi doğru yönetir', () => {
    const legacyV1: Record<string, unknown> = {
      konu: undefined,
      isAdi: '',
      yaklasikMaliyet: 0,
      notlar: 'Kullanıcının özel notu',
      _clearedFields: ['aciklama']
    }

    const v2Once = migrateDocumentToV2(legacyV1)
    const v2Twice = migrateDocumentToV2(v2Once)
    // Tekrarlanan migration idempotent olmalı
    expect(v2Twice).toEqual(v2Once)
    // v1'de olmayan alanlara boş string damgalanmamalı
    expect(v2Once.dosyaNo).toBeUndefined()
    expect(v2Once.evrakSayisi).toBeUndefined()
    expect(v2Once.butceTertibi).toBeUndefined()

    const freshDb: Record<string, unknown> = {
      kurumAdi: '', // Boş taze veri dolu snapshot'ı ezmemeli
      dosyaNo: '2026/101',
      evrakSayisi: '96904102-934.02-0101',
      isAdi: 'Sunucu Alımı',
      butceTertibi: '03.02.01.01',
      aciklama: 'DB açıklaması (kullanıcı bilerek sildiği için geri gelmemeli)',
      notlar: 'Varsayılan DB notu'
    }

    const merged = smartMergeDocumentData(
      { ...v2Once, kurumAdi: 'Mevcut Dolu Kurum' },
      freshDb
    )

    // Boş taze kurumAdi dolu snapshot'ı ezmedi
    expect(merged.kurumAdi).toBe('Mevcut Dolu Kurum')
    // Eksik v1 alanları taze DB'den tamamlandı
    expect(merged.dosyaNo).toBe('2026/101')
    expect(merged.evrakSayisi).toBe('96904102-934.02-0101')
    expect(merged.isAdi).toBe('Sunucu Alımı')
    expect(merged.butceTertibi).toBe('03.02.01.01')
    // Kullanıcı notu korundu
    expect(merged.notlar).toBe('Kullanıcının özel notu')
    // Bilinçli silinen alan taze DB verisiyle geri doldurulmadı
    expect(merged.aciklama).toBeUndefined()
  })

  it('Kilitli snapshot yüklendiğinde komisyon üyeleri (adSoyad/unvan) ve tarihsel kullanıcı verisi kaybolmaz', async () => {
    const db = createRealInitializedDb()
    seedFullRealisticDossier(db)
    const { client } = setupRuntime(db, pdfSpy)

    const initial = await client.previewDocument({
      dossierId: 1,
      templateId: 'dogrudan_temin_onay_belgesi'
    })
    expect(initial.success).toBe(true)
    if (!initial.success) return

    const docId = 'p2-locked-onay-belgesi-doc-1'
    const stored = {
      ...normalizeDocumentForStorage(initial.data.viewModel),
      isinAciklamasi: 'Kilitli resmi onay açıklaması',
      snapshot: { locked: true, schemaVersion: 2 }
    }
    db.prepare(`
      INSERT INTO DATA_TeminBelgeSnapshot (
        document_id, dosya_id, sablon_kodu, scope_type, scope_key, veri_json, version, sablon_versiyon, is_locked
      )
      VALUES (?, 1, 'dogrudan_temin_onay_belgesi', 'general', 'default', ?, 1, 2, 1)
    `).run(docId, JSON.stringify(stored))

    const insertedRow = db.prepare(`
      SELECT document_id, dosya_id, sablon_kodu, is_locked
      FROM DATA_TeminBelgeSnapshot
      WHERE document_id = ?
    `).get(docId) as { document_id: string; dosya_id: number; sablon_kodu: string; is_locked: number } | undefined
    expect(insertedRow).toEqual({
      document_id: docId,
      dosya_id: 1,
      sablon_kodu: 'dogrudan_temin_onay_belgesi',
      is_locked: 1
    })

    const lockedRes = await client.previewDocument({
      dossierId: 1,
      templateId: 'dogrudan_temin_onay_belgesi'
    })
    expect(lockedRes.success).toBe(true)
    if (!lockedRes.success) return

    expect(lockedRes.data.isLocked).toBe(true)
    expect(lockedRes.data.html).toContain('Kilitli resmi onay açıklaması')
    expect(lockedRes.data.html).toContain('Fatma Çelik')
    expect(lockedRes.data.html).not.toContain('undefined')
  })

  it('Diğer resmi şablonlar (Harcama Talimatı, Muayene Kabul, Piyasa Fiyat, Yaklaşık Maliyet, İhtiyaç Listesi) eksiksiz veri üretir', async () => {
    const db = createRealInitializedDb()
    seedFullRealisticDossier(db)
    const { client } = setupRuntime(db, pdfSpy)

    const ht = await client.previewDocument({ dossierId: 1, templateId: 'harcama_talimati' })
    expect(ht.success).toBe(true)
    if (ht.success) {
      expect(ht.data.html).toContain('30 Gün')
      expect(ht.data.html).toContain('yüksek erişilebilirlikli sunucu')
      expect(ht.data.html).toContain('Mehmet Demir')
    }

    const mkt = await client.previewDocument({ dossierId: 1, templateId: 'muayene_kabul_tutanagi' })
    expect(mkt.success).toBe(true)
    if (mkt.success) {
      expect(mkt.data.html).toContain('Alfa Bilişim A.Ş.')
      expect(mkt.data.html).toContain('Rack Sunucu')
      expect(mkt.data.html).toContain('Fatma Çelik')
    }

    const pfat = await client.previewDocument({
      dossierId: 1,
      templateId: 'piyasa_fiyat_arastirma_tutanagi'
    })
    expect(pfat.success).toBe(true)
    if (pfat.success) {
      expect(pfat.data.html).toContain('Alfa Bilişim A.Ş.')
      expect(pfat.data.html).toContain('Beta Teknoloji Ltd.')
      expect(pfat.data.html).toContain('Fatma Çelik')
    }

    const ym = await client.previewDocument({ dossierId: 1, templateId: 'yaklasik_maliyet_cetveli' })
    expect(ym.success).toBe(true)
    if (ym.success) {
      expect(ym.data.html).toContain('Rack Sunucu')
      expect(ym.data.html).toContain('125.000,50')
    }

    const il = await client.previewDocument({ dossierId: 1, templateId: 'ihtiyac_listesi' })
    expect(il.success).toBe(true)
    if (il.success) {
      expect(il.data.html).toContain('Rack Sunucu')
    }
  })
})
