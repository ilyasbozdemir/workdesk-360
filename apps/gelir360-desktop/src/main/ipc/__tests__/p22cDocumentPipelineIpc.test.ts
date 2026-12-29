// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import { initializeDatabase } from '@dt/database'
import {
  createProcurementIpcClient,
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike,
  type IpcRendererLike
} from '@temin360/direct-procurement-core'
import { TemplateRegistry } from '@worksuite-360/document-engine'
import { registerTeminTemplates } from '@temin360/document-templates'
import type { MainDb, WorkspaceLike } from '../../infrastructure/MainSqlExecutor'
import { registerProcurementIpc } from '../procurement.ipc'

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
type DatabaseSync = InstanceType<typeof DatabaseSync>

/**
 * Gerçek `initializeDatabase(db, 'temin360')` çağrısı için `node:sqlite` üzerine
 * ince `better-sqlite3` uyumlu adaptör (sentetik tablo tanımı YOK).
 */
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

function setupRealRuntime(pdfRendererMock: (html: string, opts?: any) => Promise<Buffer>) {
  const dbA = createRealInitializedDb()
  const dbB = createRealInitializedDb()
  let activeDb: DatabaseSync = dbA

  // Workspace A kurum/birim/personel/komisyon/firma seed
  dbA.prepare(
    `UPDATE TANIM_Kurum
     SET kurum_adi = 'Örnek Belediye Başkanlığı',
         kurum_anteti = '["T.C.","ÖRNEK BELEDİYE BAŞKANLIĞI"]',
         il = 'Ankara', ilce = 'Çankaya', detsis_kodu = '96904102'
     WHERE id = 1`
  ).run()
  dbA.prepare(
    `INSERT INTO TANIM_Birim (id, ad, birim_adi, antet_ek_satir, sunum_makami, aktif_mi)
     VALUES (1, 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'BAŞKANLIK MAKAMINA', 1)`
  ).run()
  dbA.prepare(
    `INSERT INTO TANIM_Personel (id, ad_soyad, unvan, birim, birim_id, aktif_mi)
     VALUES (1, 'Mehmet Demir', 'Mühendis', 'Destek Hizmetleri Müdürlüğü', 1, 1),
            (2, 'Ayşe Kaya', 'Şef', 'Destek Hizmetleri Müdürlüğü', 1, 1)`
  ).run()
  dbA.prepare(
    `INSERT OR IGNORE INTO TANIM_Komisyon (id, ad)
     VALUES (101, 'Piyasa Fiyat Araştırma Komisyonu'),
            (102, 'Muayene ve Kabul Komisyonu')`
  ).run()
  dbA.prepare(
    `INSERT INTO TANIM_Firma (id, firma_tipi, unvan, vergi_no, adres, aktif_mi)
     VALUES (10, 'TUZEL', 'Alfa Bilişim A.Ş.', '1111111111', 'Ankara', 1),
            (11, 'TUZEL', 'Beta Teknoloji Ltd.', '2222222222', 'İzmir', 1)`
  ).run()

  // Workspace B kurum seed
  dbB.prepare(
    `UPDATE TANIM_Kurum
     SET kurum_adi = 'İkinci Belediye Başkanlığı',
         kurum_anteti = '["T.C.","İKİNCİ BELEDİYE BAŞKANLIĞI"]'
     WHERE id = 1`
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
    getDb: () => activeDb as unknown as MainDb,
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
    dbA,
    dbB,
    switchWorkspace: (target: 'A' | 'B') => {
      activeDb = target === 'A' ? dbA : dbB
    },
    client: createProcurementIpcClient(ipcRenderer),
    getMutationCount: () => mutationCount,
    resetMutationCount: () => {
      mutationCount = 0
    }
  }
}

describe('P2.2-C Gerçek Şema (initializeDatabase): Belge Üretim Hattı, InstitutionalHeaderProvider, 26 Şablon & Workspace İzolasyonu', () => {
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
      IPC_PROCUREMENT_CHANNELS.EXPORT_DOCUMENT_PDF,
      IPC_PROCUREMENT_CHANNELS.COMPILE_DOCUMENT_HTML
    ]
    for (const ch of channels) {
      expect(preloadSource).toContain(`'${ch}'`)
    }
  })

  it('Gerçek initializeDatabase üzerinde InstitutionalHeaderProvider anteti, komisyon, Preview/PDF eşitliği ve sıfır DB yazma doğrulanır', async () => {
    const { dbA, client, getMutationCount, resetMutationCount } = setupRealRuntime(pdfSpy)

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

    const kId = dbA
      .prepare(
        `INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani)
         VALUES (?, 1, 'Rack Sunucu', 'Mal', 'Adet', 2, 20)`
      )
      .run(dossierId).lastInsertRowid

    const tf1 = dbA
      .prepare(
        `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
         VALUES (?, 10, 'Alfa Bilişim A.Ş.', 'Kazandı', 8000000, 1)`
      )
      .run(dossierId).lastInsertRowid
    const tf2 = dbA
      .prepare(
        `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
         VALUES (?, 11, 'Beta Teknoloji Ltd.', 'Teklif Verdi', 9000000, 1)`
      )
      .run(dossierId).lastInsertRowid

    dbA.prepare(
      `INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat)
       VALUES (?, ?, ?, 40000), (?, ?, ?, 45000)`
    ).run(dossierId, kId, tf1, dossierId, kId, tf2)

    // Gerçek fiziksel DATA_TeminKomisyon kolonlarıyla komisyon kaydı ekle
    dbA.prepare(
      `INSERT INTO DATA_TeminKomisyon (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol, komisyon_turu, belgede_goster)
       VALUES (?, 101, 1, 'Mehmet Demir', 'Mühendis', 'Başkan', 'Asil', 'Piyasa Fiyat Araştırma Komisyonu', 1)`
    ).run(dossierId)

    // DocumentContext: komisyon ve InstitutionalHeaderProvider anteti kontrolü
    const ctxRes = await client.getDocumentContext({ dossierId, forceRefresh: true })
    expect(ctxRes.success).toBe(true)
    if (!ctxRes.success) return
    expect(ctxRes.data.commissions.fiyatArastirma).toHaveLength(1)
    expect(ctxRes.data.commissions.fiyatArastirma[0].adSoyad).toBe('Mehmet Demir')
    expect(ctxRes.data.templateBaseData.antetSatirlari).toEqual(
      expect.arrayContaining(['T.C.', 'ÖRNEK BELEDİYE BAŞKANLIĞI'])
    )

    // Preview (DB'ye 0 yazma!)
    resetMutationCount()
    const previewRes = await client.previewDocument({
      dossierId,
      templateId: 'piyasa-fiyat-arastirma-tutanagi',
      orientation: 'landscape'
    })
    expect(previewRes.success).toBe(true)
    expect(getMutationCount()).toBe(0)
    if (!previewRes.success) return

    expect(previewRes.data.html).toContain('Alfa Bilişim A.Ş.')
    expect(previewRes.data.html).toContain('Beta Teknoloji Ltd.')
    expect(previewRes.data.html).toContain('Rack Sunucu')
    expect(previewRes.data.html).toContain('Mehmet Demir')

    // PDF: Preview ile birebir aynı HTML ve ViewModel
    const pdfRes = await client.exportDocumentPdf({
      dossierId,
      templateId: 'piyasa-fiyat-arastirma-tutanagi',
      orientation: 'landscape'
    })
    expect(pdfRes.success).toBe(true)
    if (!pdfRes.success) return
    expect(pdfRes.data.html).toBe(previewRes.data.html)
    expect(pdfRes.data.viewModel).toEqual(previewRes.data.viewModel)
    expect(Buffer.from(pdfRes.data.pdfBase64, 'base64').toString('utf-8')).toContain('%PDF-1.4')
  })

  it('COMPILE_DOCUMENT_HTML kanalı verilen veriyi Main DocumentEngine ile derler; landscape korunur ve DB yazmaz', async () => {
    const { client, getMutationCount, resetMutationCount } = setupRealRuntime(pdfSpy)

    resetMutationCount()
    const res = await client.compileDocumentHtml({
      templateId: 'ihtiyac-listesi',
      data: {
        isAdi: 'Kanal Derleme Testi',
        ihtiyacKalemleri: [
          { siraNo: 1, malzemeAdi: 'Kanal Kalemi', miktar: 1, birimi: 'Adet' }
        ]
      },
      orientation: 'landscape',
      personelListesi: [],
      firmaListesi: [],
      birimListesi: [],
      skipProjection: false
    })

    expect(res.success).toBe(true)
    // Derleme salt-okunurdur: hiçbir DB yazması olmamalı
    expect(getMutationCount()).toBe(0)
    if (!res.success) return

    expect(res.data.orientation).toBe('landscape')
    // A4 landscape @page tek kaynaktan (pageFormat) gelir
    expect(res.data.html).toContain('297mm 210mm')
    expect(res.data.html).toContain('<!DOCTYPE html>')
    expect(res.data.html).toContain('Kanal Kalemi')
    // Harici CDN/script bağımlılığı olmamalı (offline PDF)
    expect(res.data.html).not.toContain('cdn.tailwindcss.com')
  })

  it('TemplateRegistry içindeki TÜM kayıtlı TEMİN 360 şablonları (26+) DocumentContext ve boş/eski dosya ile hatasız render edilir', async () => {
    const { dbA, client } = setupRealRuntime(pdfSpy)

    // Dolu dosya + eksik verili eski (.temin) dosya oluştur
    const full = await client.createFile({
      subject: 'Kapsamlı Şablon Smoke Testi',
      procurementType: 'mal',
      procurementNumber: '2026/99',
      budgetYear: 2026,
      unitId: 1,
      unitName: 'Destek Hizmetleri Müdürlüğü'
    })
    expect(full.success).toBe(true)
    if (!full.success) return
    const fullId = full.data.id

    // Eski .temin tarzı minimal kayıt (birim_id NULL, harcama_birimi/ihale_tipi legacy alias)
    const legacyId = Number(
      dbA
        .prepare(
          `INSERT INTO DATA_TeminDosyasi (konu, harcama_birimi, ihale_tipi, status, is_deleted)
           VALUES ('Eski .temin Dosyası', 'Eski Harcama Birimi', 'Doğrudan Temin', 'Devam Ediyor', 0)`
        )
        .run().lastInsertRowid
    )

    registerTeminTemplates()
    const allTemplates = TemplateRegistry.getAll()
    expect(allTemplates.length).toBeGreaterThanOrEqual(20)

    const failures: string[] = []
    for (const def of allTemplates) {
      const resFull = await client.previewDocument({
        dossierId: fullId,
        templateId: def.templateKey
      })
      if (!resFull.success || !resFull.data?.html || !resFull.data.html.includes('<!DOCTYPE html>')) {
        failures.push(`FULL ${def.templateKey}: ${!resFull.success ? resFull.error?.message : 'empty html'}`)
      }

      const resLegacy = await client.previewDocument({
        dossierId: legacyId,
        templateId: def.templateKey
      })
      if (!resLegacy.success || !resLegacy.data?.html) {
        failures.push(`LEGACY ${def.templateKey}: ${!resLegacy.success ? resLegacy.error?.message : 'empty html'}`)
      }
    }

    expect(failures).toEqual([])
  })

  it('Workspace değişiminde aynı dossierId=1 için önceki .temin dosyasının cache verisi sızmaz ve kilitli snapshot korunur', async () => {
    const { dbA, switchWorkspace, client } = setupRealRuntime(pdfSpy)

    const dA = await client.createFile({ subject: 'Kurum A Dosyası', procurementType: 'mal', budgetYear: 2026 })
    expect(dA.success).toBe(true)
    if (!dA.success) return

    // Kurum A'da kilitli snapshot
    dbA.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (document_id, dosya_id, sablon_kodu, veri_json, is_locked, is_deleted)
       VALUES ('doc-locked-workspace-a', ?, 'ihtiyac-listesi', ?, 1, 0)`
    ).run(
      dA.data.id,
      JSON.stringify({
        snapshot: { locked: true },
        isAdi: 'KURUM A KİLİTLİ BELGE',
        ihtiyacKalemleri: [{ siraNo: 1, malzemeAdi: 'Kurum A Kilitli Kalem', birimi: 'Adet', miktar: 1 }]
      })
    )

    const pA = await client.previewDocument({ dossierId: dA.data.id, templateId: 'ihtiyac-listesi' })
    expect(pA.success).toBe(true)
    if (pA.success) {
      expect(pA.data.isLocked).toBe(true)
      expect(pA.data.html).toContain('Kurum A Kilitli Kalem')
    }

    // Workspace B'ye geç ve aynı ID=1 dosyası oluştur
    switchWorkspace('B')
    const dB = await client.createFile({ subject: 'Kurum B Dosyası', procurementType: 'hizmet', budgetYear: 2026 })
    expect(dB.success).toBe(true)
    if (!dB.success) return
    expect(dB.data.id).toBe(dA.data.id)

    const pB = await client.previewDocument({ dossierId: dB.data.id, templateId: 'ihtiyac-listesi' })
    expect(pB.success).toBe(true)
    if (pB.success) {
      expect(pB.data.isLocked).toBe(false)
      expect(pB.data.html).toContain('İKİNCİ BELEDİYE BAŞKANLIĞI')
      expect(pB.data.html).not.toContain('Kurum A Kilitli Kalem')
    }
  })

  it('Geçersiz templateId, olmayan dosyaId ve PDF üretim hatalarını anlamlı hata kodlarıyla döner', async () => {
    const failingPdf = vi.fn(async () => {
      throw new Error('Chromium printToPDF zaman aşımı')
    })
    const { client } = setupRealRuntime(failingPdf)

    const created = await client.createFile({
      subject: 'Hata Test Dosyası',
      procurementType: 'mal',
      budgetYear: 2026
    })
    expect(created.success).toBe(true)
    if (!created.success) return

    const badTpl = await client.previewDocument({
      dossierId: created.data.id,
      templateId: 'olmayan-sablon-xyz'
    })
    expect(badTpl.success).toBe(false)
    if (!badTpl.success) expect(badTpl.error.code).toBe('INVALID_TEMPLATE_KEY')

    const missingDossier = await client.previewDocument({
      dossierId: 999999,
      templateId: 'ihtiyac-listesi'
    })
    expect(missingDossier.success).toBe(false)

    const pdfErr = await client.exportDocumentPdf({
      dossierId: created.data.id,
      templateId: 'ihtiyac-listesi'
    })
    expect(pdfErr.success).toBe(false)
    if (!pdfErr.success) {
      expect(pdfErr.error.code).toBe('PDF_GENERATION_ERROR')
      expect(pdfErr.error.message).toContain('Chromium printToPDF zaman aşımı')
    }
  })
})
