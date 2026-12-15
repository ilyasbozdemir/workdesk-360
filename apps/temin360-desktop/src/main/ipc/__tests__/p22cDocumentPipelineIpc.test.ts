// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import {
  createProcurementIpcClient,
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike,
  type IpcRendererLike
} from '@temin360/direct-procurement-core'
import type { MainDb, WorkspaceLike } from '../../infrastructure/MainSqlExecutor'
import { registerProcurementIpc } from '../procurement.ipc'

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
type DatabaseSync = InstanceType<typeof DatabaseSync>

const PIPELINE_TEST_SCHEMA = `
  CREATE TABLE TANIM_Kurum (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kurum_adi TEXT,
    il TEXT,
    ilce TEXT,
    detsis_kodu TEXT,
    logo_sol TEXT,
    logo_sag TEXT
  );
  CREATE TABLE TANIM_Birim (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT,
    birim_adi TEXT,
    antet_ek_satir TEXT,
    harcama_kodu TEXT,
    muhasebe_kodu TEXT,
    detsis_kodu TEXT,
    sunum_makami TEXT,
    aktif_mi INTEGER DEFAULT 1
  );
  CREATE TABLE TANIM_Personel (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad_soyad TEXT NOT NULL,
    unvan TEXT,
    gorev TEXT,
    birim TEXT,
    birim_id INTEGER,
    telefon TEXT,
    eposta TEXT,
    aktif_mi INTEGER DEFAULT 1
  );
  CREATE TABLE TANIM_OlcuBirimi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT NOT NULL,
    aktif_mi INTEGER DEFAULT 1
  );
  CREATE TABLE TANIM_Kalem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kalem_adi TEXT NOT NULL,
    tipi TEXT DEFAULT 'Mal',
    birim TEXT DEFAULT 'Adet',
    kdv_orani REAL DEFAULT 20,
    aktif_mi INTEGER DEFAULT 1
  );
  CREATE TABLE TANIM_Sablon (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT,
    dosya_adi TEXT
  );
  CREATE TABLE TANIM_Firma (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    firma_kodu TEXT,
    firma_tipi TEXT NOT NULL DEFAULT 'TUZEL',
    unvan TEXT NOT NULL,
    vergi_no TEXT,
    tc_kimlik_no TEXT,
    vergi_dairesi TEXT,
    ilgili_adi TEXT,
    telefon TEXT,
    email TEXT,
    adres TEXT,
    il TEXT,
    ilce TEXT,
    istigal_konusu TEXT,
    kara_liste INTEGER DEFAULT 0,
    kara_liste_neden TEXT,
    deneyim_skoru REAL DEFAULT 0,
    aktif_mi INTEGER DEFAULT 1
  );
  CREATE TABLE TANIM_FirmaKisi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    firma_id INTEGER NOT NULL,
    ad_soyad TEXT NOT NULL,
    gorev TEXT,
    departman TEXT,
    kisi_rolu TEXT NOT NULL DEFAULT 'Yetkili',
    imza_yetkilisi_mi INTEGER NOT NULL DEFAULT 0,
    imza_sirkuleri_bitis_tarihi TEXT,
    birincil_mi INTEGER NOT NULL DEFAULT 0,
    telefon TEXT,
    dahili TEXT,
    cep_telefonu TEXT,
    email TEXT,
    notlar TEXT,
    aktif_mi INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE DATA_TeminDosyasi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_no TEXT,
    evrak_sayisi TEXT,
    konu TEXT,
    tur TEXT DEFAULT 'mal',
    ihale_tipi TEXT DEFAULT 'Doğrudan Temin',
    status TEXT DEFAULT 'draft',
    butce_yili INTEGER DEFAULT 2026,
    butce_tipi TEXT DEFAULT 'Öz Bütçe',
    birim_id INTEGER,
    birim TEXT,
    harcama_birimi TEXT,
    teklif_sozlesme_turu TEXT DEFAULT 'Doğrudan Temin',
    yaklasik_maliyet REAL DEFAULT 0,
    teslim_gun INTEGER,
    sunulacak_makam TEXT,
    dosya_acilis_tarihi TEXT,
    is_locked INTEGER DEFAULT 0,
    lock_reason TEXT,
    is_deleted INTEGER DEFAULT 0,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE DATA_TeminKalem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    sira_no INTEGER,
    tasinir_kodu TEXT,
    okas_kodu TEXT,
    kalem_adi TEXT NOT NULL,
    tipi TEXT NOT NULL DEFAULT 'Mal',
    birim TEXT DEFAULT 'Adet',
    miktar REAL NOT NULL DEFAULT 1,
    kdv_orani REAL DEFAULT 20,
    aciklama TEXT
  );
  CREATE TABLE DATA_TeminFirma (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    firma_id INTEGER NOT NULL,
    ilgili_kisi_id INTEGER,
    unvan TEXT NOT NULL,
    ilgili_kisi TEXT,
    telefon TEXT,
    email TEXT,
    aktif_mi INTEGER NOT NULL DEFAULT 1,
    teklif_toplami_kurus INTEGER,
    para_birimi TEXT NOT NULL DEFAULT 'TRY',
    kur REAL DEFAULT 1,
    teklif_toplami_try_kurus INTEGER,
    kdv_dahil_mi INTEGER NOT NULL DEFAULT 0,
    iskonto_orani REAL DEFAULT 0,
    davet_tarihi TEXT,
    davet_yontemi TEXT,
    cevap_tarihi TEXT,
    teklif_tarihi TEXT,
    teklif_gecerlilik_tarihi TEXT,
    teklif_belgesi_yolu TEXT,
    teslim_suresi TEXT,
    teknik_uygunluk TEXT NOT NULL DEFAULT 'Değerlendirilmedi',
    teknik_uygunluk_notu TEXT,
    siralama INTEGER,
    kazanma_nedeni TEXT,
    red_nedeni TEXT,
    notlar TEXT,
    teklif_durumu TEXT NOT NULL DEFAULT 'Davet Edildi',
    yasaklilik_durumu TEXT NOT NULL DEFAULT 'Sorgulanmadı',
    yasaklilik_sorgu_tarihi TEXT,
    yasaklilik_sorgulayan_id INTEGER,
    yasaklilik_kaynagi TEXT,
    yasaklilik_belgesi TEXT,
    yasaklilik_belge_gecerlilik TEXT
  );
  CREATE TABLE DATA_TeminKalemTeklif (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    temin_kalem_id INTEGER NOT NULL,
    temin_firma_id INTEGER NOT NULL,
    birim_fiyat REAL NOT NULL DEFAULT 0,
    kdv_tutari REAL DEFAULT 0
  );
  CREATE TABLE DATA_TeminKomisyon (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    komisyon_id INTEGER,
    personel_id INTEGER,
    ad_soyad TEXT,
    unvan TEXT,
    gorevi TEXT,
    rol TEXT,
    komisyon_turu TEXT,
    sira INTEGER
  );
  CREATE TABLE TANIM_Komisyon (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT
  );
  CREATE TABLE DATA_TeminBelgeSnapshot (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dosya_id INTEGER NOT NULL,
    sablon_id INTEGER,
    sablon_kodu TEXT NOT NULL,
    veri_json TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE SYS_AuditLog (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    message TEXT,
    level TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`

function setupRuntime(pdfRendererMock: (html: string, opts?: any) => Promise<Buffer>) {
  const db = new DatabaseSync(':memory:')
  db.exec(PIPELINE_TEST_SCHEMA)

  db.prepare(
    `INSERT INTO TANIM_Kurum (kurum_adi, il, ilce, detsis_kodu) VALUES ('Örnek Belediye Başkanlığı', 'Ankara', 'Çankaya', '96904102')`
  ).run()
  db.prepare(
    `INSERT INTO TANIM_Birim (id, ad, birim_adi, antet_ek_satir, sunum_makami, aktif_mi)
     VALUES (1, 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'BAŞKANLIK MAKAMINA', 1)`
  ).run()
  db.prepare(
    `INSERT INTO TANIM_Firma (id, firma_tipi, unvan, vergi_no, adres, aktif_mi)
     VALUES (10, 'TUZEL', 'Alfa Bilişim A.Ş.', '1111111111', 'Ankara', 1),
            (11, 'TUZEL', 'Beta Teknoloji Ltd.', '2222222222', 'İzmir', 1)`
  ).run()

  const handlers = new Map<string, (event: unknown, ...args: any[]) => Promise<any>>()
  const ipcMain: IpcMainLike = {
    handle(channel, listener) {
      handlers.set(channel, listener)
    }
  }
  const ipcRenderer: IpcRendererLike = {
    async invoke(channel, ...args) {
      const listener = handlers.get(channel)
      if (!listener) throw new Error(`Kayıtlı IPC kanalı yok: ${channel}`)
      return listener({ sender: { getURL: () => 'http://localhost:5173/' } }, ...args)
    }
  }

  let mutationCount = 0
  const workspace: WorkspaceLike = {
    getDb: () => db as unknown as MainDb,
    recordMutation: () => {
      mutationCount += 1
    },
    isDirty: () => mutationCount > 0,
    save: () => undefined
  }

  registerProcurementIpc({
    ipc: ipcMain,
    workspace,
    pdfRenderer: pdfRendererMock
  })

  return {
    db,
    client: createProcurementIpcClient(ipcRenderer),
    getMutationCount: () => mutationCount,
    resetMutationCount: () => {
      mutationCount = 0
    }
  }
}

describe('P2.2-C Uçtan Uca Belge Üretim Hattı (Dosya Repo -> DocumentContext -> Preview -> PDF)', () => {
  let pdfSpy: ReturnType<typeof vi.fn<(html: string, opts?: any) => Promise<Buffer>>>

  beforeEach(() => {
    pdfSpy = vi.fn(async () => Buffer.from('%PDF-1.4\n%TEMIN360_TEST_PDF\n%%EOF'))
  })

  it('preload/index.ts tüm P2.2-C dosya ve belge üretim kanallarını whitelist içinde barındırır', () => {
    const preloadPath = path.resolve(__dirname, '../../../preload/index.ts')
    const preloadSource = fs.readFileSync(preloadPath, 'utf-8')
    const channels = [
      IPC_PROCUREMENT_CHANNELS.LIST_FILES,
      IPC_PROCUREMENT_CHANNELS.CREATE_FILE,
      IPC_PROCUREMENT_CHANNELS.UPDATE_FILE,
      IPC_PROCUREMENT_CHANNELS.OPEN_FILE,
      IPC_PROCUREMENT_CHANNELS.GET_DOCUMENT_CONTEXT,
      IPC_PROCUREMENT_CHANNELS.LIST_AVAILABLE_TEMPLATES,
      IPC_PROCUREMENT_CHANNELS.PREVIEW_DOCUMENT,
      IPC_PROCUREMENT_CHANNELS.EXPORT_DOCUMENT_PDF
    ]
    for (const ch of channels) {
      expect(preloadSource).toContain(`'${ch}'`)
    }
  })

  it('Dosya oluşturma -> kalem/teklif -> Preview ve PDF birebir aynı ViewModel ve HTML ile üretilir, preview DB yazmaz', async () => {
    const { db, client, getMutationCount, resetMutationCount } = setupRuntime(pdfSpy)

    const created = await client.createFile({
      subject: 'Sunucu ve Ağ Cihazı Alımı',
      procurementType: 'mal',
      procurementNumber: '2026/42',
      budgetYear: 2026,
      unitId: 1,
      unitName: 'Destek Hizmetleri Müdürlüğü'
    })
    expect(created.success).toBe(true)
    if (!created.success) return
    const dossierId = created.data.id

    const kId = db
      .prepare(
        `INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani)
         VALUES (?, 1, 'Rack Sunucu', 'Mal', 'Adet', 2, 20)`
      )
      .run(dossierId).lastInsertRowid

    const tf1 = db
      .prepare(
        `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
         VALUES (?, 10, 'Alfa Bilişim A.Ş.', 'Kazandı', 8000000, 1)`
      )
      .run(dossierId).lastInsertRowid
    const tf2 = db
      .prepare(
        `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
         VALUES (?, 11, 'Beta Teknoloji Ltd.', 'Teklif Verdi', 9000000, 1)`
      )
      .run(dossierId).lastInsertRowid

    db.prepare(
      `INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat)
       VALUES (?, ?, ?, 40000), (?, ?, ?, 45000)`
    ).run(dossierId, kId, tf1, dossierId, kId, tf2)

    // Kullanılabilir şablonları listele
    const templatesRes = await client.getAvailableTemplates({ dossierId })
    expect(templatesRes.success).toBe(true)
    if (templatesRes.success) {
      expect(templatesRes.data.length).toBeGreaterThan(10)
      expect(
        templatesRes.data.some(
          (t: any) =>
            t.templateId === 'piyasa-fiyat-arastirma-tutanagi' ||
            t.templateId === 'piyasa_fiyat_arastirma_tutanagi'
        )
      ).toBe(true)
    }

    // Preview (DB'ye yazma yapmamalı!)
    resetMutationCount()
    const previewRes = await client.previewDocument({
      dossierId,
      templateId: 'piyasa-fiyat-arastirma-tutanagi',
      orientation: 'landscape'
    })
    expect(previewRes.success).toBe(true)
    expect(getMutationCount()).toBe(0)
    if (!previewRes.success) return

    expect(previewRes.data.dossierId).toBe(dossierId)
    expect(previewRes.data.templateId).toBe('piyasa_fiyat_arastirma_tutanagi')
    expect(previewRes.data.html).toContain('Alfa Bilişim A.Ş.')
    expect(previewRes.data.html).toContain('Beta Teknoloji Ltd.')
    expect(previewRes.data.html).toContain('Rack Sunucu')

    // PDF üretimi: Preview ile birebir aynı HTML ve ViewModel!
    const pdfRes = await client.exportDocumentPdf({
      dossierId,
      templateId: 'piyasa-fiyat-arastirma-tutanagi',
      orientation: 'landscape'
    })
    expect(pdfRes.success).toBe(true)
    if (!pdfRes.success) return

    expect(pdfRes.data.html).toBe(previewRes.data.html)
    expect(pdfRes.data.viewModel).toEqual(previewRes.data.viewModel)
    expect(pdfRes.data.byteLength).toBeGreaterThan(10)
    expect(Buffer.from(pdfRes.data.pdfBase64, 'base64').toString('utf-8')).toContain('%PDF-1.4')
    expect(pdfSpy).toHaveBeenCalledTimes(1)
  })

  it('Geçersiz templateId, olmayan dosyaId ve PDF üretim hatalarını anlamlı hata kodlarıyla döner', async () => {
    const failingPdf = vi.fn(async () => {
      throw new Error('Chromium printToPDF zaman aşımı')
    })
    const { client } = setupRuntime(failingPdf)

    const created = await client.createFile({
      subject: 'Hata Test Dosyası',
      procurementType: 'mal',
      budgetYear: 2026
    })
    expect(created.success).toBe(true)
    if (!created.success) return
    const dossierId = created.data.id

    const badTpl = await client.previewDocument({
      dossierId,
      templateId: 'olmayan-sablon-xyz'
    })
    expect(badTpl.success).toBe(false)
    if (!badTpl.success) {
      expect(badTpl.error.code).toBe('INVALID_TEMPLATE_KEY')
    }

    const missingDossier = await client.previewDocument({
      dossierId: 999999,
      templateId: 'ihtiyac-listesi'
    })
    expect(missingDossier.success).toBe(false)

    const pdfErr = await client.exportDocumentPdf({
      dossierId,
      templateId: 'ihtiyac-listesi'
    })
    expect(pdfErr.success).toBe(false)
    if (!pdfErr.success) {
      expect(pdfErr.error.code).toBe('PDF_GENERATION_ERROR')
      expect(pdfErr.error.message).toContain('Chromium printToPDF zaman aşımı')
    }
  })

  it('Kilitli snapshot (snapshot.locked === true) preview ve PDF çıktısında korunur ve dosyalar arası veri karışmaz', async () => {
    const { db, client } = setupRuntime(pdfSpy)

    const d1 = await client.createFile({ subject: 'Birinci Dosya', procurementType: 'mal', budgetYear: 2026 })
    const d2 = await client.createFile({ subject: 'İkinci Dosya', procurementType: 'mal', budgetYear: 2026 })
    expect(d1.success && d2.success).toBe(true)
    if (!d1.success || !d2.success) return

    // D1 için kilitli snapshot ekle
    db.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (dosya_id, sablon_kodu, veri_json, is_deleted)
       VALUES (?, 'ihtiyac-listesi', ?, 0)`
    ).run(
      d1.data.id,
      JSON.stringify({
        snapshot: { locked: true },
        isAdi: 'KİLİTLİ ÖZEL BAŞLIK',
        konu: 'KİLİTLİ ÖZEL BAŞLIK',
        ihtiyacKalemleri: [{ siraNo: 1, malzemeAdi: 'Kilitli Kalem', birimi: 'Adet', miktar: 3 }]
      })
    )

    // D2 için kendi kalemini ekle
    db.prepare(
      `INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani)
       VALUES (?, 1, 'İkinci Dosya Özel Kalemi', 'Mal', 'Adet', 5, 20)`
    ).run(d2.data.id)

    const p1 = await client.previewDocument({ dossierId: d1.data.id, templateId: 'ihtiyac-listesi' })
    const p2 = await client.previewDocument({ dossierId: d2.data.id, templateId: 'ihtiyac-listesi' })
    expect(p1.success && p2.success).toBe(true)
    if (!p1.success || !p2.success) return

    // D1 kilitli verisini korur, D2 verisi karışmaz
    expect(p1.data.isLocked).toBe(true)
    expect(p1.data.html).toContain('Kilitli Kalem')
    expect(p1.data.html).not.toContain('İkinci Dosya Özel Kalemi')

    // D2 yalnızca kendi verisini görür, D1 kilitli verisi karışmaz
    expect(p2.data.isLocked).toBe(false)
    expect(p2.data.html).toContain('İkinci Dosya Özel Kalemi')
    expect(p2.data.html).not.toContain('Kilitli Kalem')
  })
})
