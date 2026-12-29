// @vitest-environment node
/**
 * P5 — Gerçek dosya tabanlı `.temin` yaşam döngüsü testi:
 * create → seed → belge (snapshot + kanonik HTML/PDF) → kaydet → kapat → yeniden aç → doğrula → çıktı karşılaştır.
 *
 * KAPSAM NOTU (dürüstlük sınırı):
 * - Bu test paketlenmiş Electron uygulaması, gerçek Electron GUI veya gerçek Chromium/PDF
 *   motoru ile YAPILMAMIŞTIR. Native `better-sqlite3` bu test ortamında Node ABI (140/127)
 *   uyumsuzluğu nedeniyle yüklenemediğinden, `better-sqlite3` modülü `node:sqlite`
 *   (`DatabaseSync`) tabanlı ince bir uyumluluk adaptörüyle değiştirilmiştir.
 * - Gerçek üretim kodu (`DtmWorkspace`, gerçek şema/initializeDatabase, gerçek `.temin`
 *   zip arşivi, gerçek IPC/motor hattı) dosya sistemi üzerinde koşturulur. `pdfRenderer`
 *   deterministik stub'dır: aynı HTML → aynı PDF baytları. Gerçek PDF motoru değildir.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import AdmZip from 'adm-zip'
import {
  isEncryptedPackageBuffer,
  decryptPackageBuffer,
  isEncryptedEnvelope,
  decryptFieldValue
} from '@dt/database'
import { workspaceKeyring } from '../../../security/workspaceKeyring'

const hoisted = vi.hoisted(() => ({ userData: '' }))

vi.mock('better-sqlite3', async () => {
  const { createRequire } = await import('node:module')
  const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')

  class NodeSqliteCompatDatabase {
    private inner: InstanceType<typeof DatabaseSync>

    constructor(filename: string) {
      this.inner = new DatabaseSync(filename)
    }

    prepare(sql: string): Record<string, unknown> {
      const stmt = this.inner.prepare(sql)
      return {
        run: (...args: any[]) => {
          const res = stmt.run(...args)
          return { changes: res.changes, lastInsertRowid: res.lastInsertRowid }
        },
        get: (...args: any[]) => stmt.get(...args),
        all: (...args: any[]) => stmt.all(...args),
        iterate: (...args: any[]) => stmt.iterate(...args)
      }
    }

    exec(sql: string): void {
      this.inner.exec(sql)
    }

    pragma(stmt: string): unknown {
      const trimmed = String(stmt).trim()
      if (trimmed.includes('=')) {
        this.inner.exec(`PRAGMA ${trimmed}`)
        return undefined
      }
      return this.inner.prepare(`PRAGMA ${trimmed}`).all()
    }

    function(name: string, options: { deterministic?: boolean }, fn: (...args: any[]) => any): void {
      const inner = this.inner as unknown as {
        function?: (name: string, options: { deterministic?: boolean }, fn: (...args: any[]) => any) => void
      }
      if (typeof inner.function === 'function') {
        inner.function(name, options, fn)
      }
    }

    transaction<T extends (...args: any[]) => any>(fn: T): T {
      return ((...args: any[]) => {
        this.inner.exec('BEGIN')
        try {
          const result = fn(...args)
          this.inner.exec('COMMIT')
          return result
        } catch (err) {
          this.inner.exec('ROLLBACK')
          throw err
        }
      }) as T
    }

    close(): void {
      this.inner.close()
    }
  }

  return { default: NodeSqliteCompatDatabase }
})

vi.mock('electron', () => ({
  shell: { openPath: vi.fn().mockResolvedValue('') },
  app: {
    getPath: vi.fn(() => hoisted.userData),
    getAppPath: vi.fn(() => hoisted.userData),
    getVersion: vi.fn(() => '1.0.0-p5-test')
  },
  BrowserWindow: vi.fn(),
  dialog: { showSaveDialog: vi.fn() }
}))

import {
  InstitutionalHeaderProvider,
  registerTeminTemplates
} from '@temin360/document-templates'
import {
  createProcurementIpcClient,
  type IpcMainLike,
  type IpcRendererLike
} from '@temin360/direct-procurement-core'
import type { MainDb, WorkspaceLike } from '../../../infrastructure/MainSqlExecutor'
import { registerProcurementIpc } from '../../../ipc/procurement.ipc'
import { DtmWorkspace } from '../DtmWorkspace'

const TEMPLATE_KEY = 'piyasa-fiyat-arastirma-tutanagi'

describe('P5 — node:sqlite adaptörüyle gerçek dosya tabanlı .temin yaşam döngüsü', () => {
  let testDir: string
  let workspaceFile: string
  let activeWs: DtmWorkspace | null = null
  const rendererInputs: string[] = []

  beforeEach(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'temin-p5-lifecycle-'))
    hoisted.userData = path.join(testDir, 'userData')
    fs.mkdirSync(hoisted.userData, { recursive: true })
    workspaceFile = path.join(testDir, 'p5_yasam_dongusu.temin')
    rendererInputs.length = 0
    registerTeminTemplates()
    InstitutionalHeaderProvider.clearCache()
  })

  afterEach(() => {
    try {
      activeWs?.closeWorkspace()
    } catch {
      /* ignore */
    }
    activeWs = null
    vi.restoreAllMocks()
    try {
      if (fs.existsSync(testDir)) fs.rmSync(testDir, { recursive: true, force: true })
    } catch {
      /* ignore */
    }
  })

  it('create → seed → belge → kaydet → kapat → yeniden aç → doğrula → HTML/PDF çıktısı birebir korunur', async () => {
    // Deterministik PDF stub'ı: aynı HTML → aynı baytlar (gerçek Chromium/PDF motoru değildir).
    const pdfRenderer = async (html: string): Promise<Buffer> => {
      rendererInputs.push(html)
      const digest = crypto.createHash('sha256').update(html).digest('hex')
      return Buffer.from(`%PDF-1.4\n%TEMIN360_P5_DETERMINISTIC_STUB\n%${digest}\n%%EOF`, 'utf-8')
    }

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

    const makeWorkspaceLike = (): WorkspaceLike => ({
      getDb: () => {
        if (!activeWs) throw new Error('Aktif workspace yok')
        return activeWs.getDb() as unknown as MainDb
      },
      recordMutation: (table, action, count) => activeWs?.recordMutation(table, action, count),
      isDirty: () => activeWs?.isDirtyState() ?? false,
      save: () => activeWs?.saveWorkspace()
    })

    registerProcurementIpc({
      ipc: ipcMain,
      workspace: makeWorkspaceLike(),
      pdfRenderer
    })
    const client = createProcurementIpcClient(ipcRenderer)

    // 1. CREATE: gerçek .temin dosyası oluştur
    activeWs = new DtmWorkspace()
    const createdMeta = activeWs.createWorkspace(workspaceFile, 'P5 Test Belediyesi', 'p5admin')
    expect(fs.existsSync(workspaceFile)).toBe(true)
    expect(fs.statSync(workspaceFile).size).toBeGreaterThan(0)
    expect(createdMeta.project_id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    )

    // 2. SEED: gerçek şema üzerine kurum/birim/personel/komisyon/firma
    const db = activeWs.getDb()
    db.prepare(
      `UPDATE TANIM_Kurum
       SET kurum_adi = 'P5 Test Belediyesi',
           kurum_anteti = '["T.C.","P5 TEST BELEDİYESİ"]',
           detsis_kodu = '96904102'
       WHERE id = 1`
    ).run()
    db.prepare(
      `INSERT INTO TANIM_Birim (id, ad, birim_adi, antet_ek_satir, sunum_makami, aktif_mi)
       VALUES (1, 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'BAŞKANLIK MAKAMINA', 1)`
    ).run()
    db.prepare(
      `INSERT INTO TANIM_Personel (id, ad_soyad, unvan, birim, birim_id, aktif_mi)
       VALUES (1, 'Mehmet Demir', 'Mühendis', 'Destek Hizmetleri Müdürlüğü', 1, 1),
              (2, 'Ayşe Kaya', 'Şef', 'Destek Hizmetleri Müdürlüğü', 1, 1)`
    ).run()
    db.prepare(
      `INSERT OR IGNORE INTO TANIM_Komisyon (id, ad)
       VALUES (101, 'Piyasa Fiyat Araştırma Komisyonu'),
              (102, 'Muayene ve Kabul Komisyonu')`
    ).run()
    db.prepare(
      `INSERT INTO TANIM_Firma (id, firma_tipi, unvan, vergi_no, adres, aktif_mi)
       VALUES (10, 'TUZEL', 'Alfa Bilişim A.Ş.', '1111111111', 'Ankara', 1),
              (11, 'TUZEL', 'Beta Teknoloji Ltd.', '2222222222', 'İzmir', 1)`
    ).run()

    // 3. BELGE: IPC üzerinden dosya + kalem + teklif + komisyon + kilitli snapshot
    const createdFile = await client.createFile({
      subject: 'P5 Yaşam Döngüsü Sunucu Alımı',
      procurementType: 'mal',
      procurementNumber: '2026/77',
      budgetYear: 2026,
      unitId: 1,
      unitName: 'Destek Hizmetleri Müdürlüğü'
    })
    expect(createdFile.success).toBe(true)
    if (!createdFile.success) return
    const dossierId = createdFile.data.id

    const kalemId = Number(
      db
        .prepare(
          `INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani)
           VALUES (?, 1, 'P5 Rack Sunucu', 'Mal', 'Adet', 2, 20)`
        )
        .run(dossierId).lastInsertRowid
    )
    const firma1 = Number(
      db
        .prepare(
          `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
           VALUES (?, 10, 'Alfa Bilişim A.Ş.', 'Kazandı', 8000000, 1)`
        )
        .run(dossierId).lastInsertRowid
    )
    const firma2 = Number(
      db
        .prepare(
          `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
           VALUES (?, 11, 'Beta Teknoloji Ltd.', 'Teklif Verdi', 9000000, 1)`
        )
        .run(dossierId).lastInsertRowid
    )
    db.prepare(
      `INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat)
       VALUES (?, ?, ?, 40000), (?, ?, ?, 45000)`
    ).run(dossierId, kalemId, firma1, dossierId, kalemId, firma2)
    db.prepare(
      `INSERT INTO DATA_TeminKomisyon (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol, komisyon_turu, belgede_goster)
       VALUES (?, 101, 1, 'Mehmet Demir', 'Mühendis', 'Başkan', 'Asil', 'Piyasa Fiyat Araştırma Komisyonu', 1)`
    ).run(dossierId)

    // Belge snapshot'ı (kilitli kullanıcı belgesi) gerçek tabloya yazılır
    const snapshotDocId = `p5-lifecycle-${dossierId}-ihtiyac-listesi`
    db.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (
         document_id, dosya_id, sablon_kodu, scope_type, scope_key, veri_json, version, is_locked, is_deleted
       ) VALUES (?, ?, 'ihtiyac-listesi', 'general', 'default', ?, 1, 1, 0)`
    ).run(
      snapshotDocId,
      dossierId,
      JSON.stringify({
        snapshot: { locked: true },
        isAdi: 'P5 KİLİTLİ İHTİYAÇ BELGESİ',
        ihtiyacKalemleri: [
          { siraNo: 1, malzemeAdi: 'P5 Kilitli Kalem', birimi: 'Adet', miktar: 3 }
        ]
      })
    )

    // 4. KAYDET: tüm doğrudan seed satırları dahil gerçek .temin arşivine yaz
    activeWs.saveWorkspace(true)
    InstitutionalHeaderProvider.clearCache()

    // Kaydetmeden önceki kanonik çıktılar
    const beforePreview = await client.previewDocument({
      dossierId,
      templateId: TEMPLATE_KEY,
      orientation: 'landscape'
    })
    expect(beforePreview.success).toBe(true)
    if (!beforePreview.success) return
    expect(beforePreview.data.html).toContain('Alfa Bilişim A.Ş.')
    expect(beforePreview.data.html).toContain('Beta Teknoloji Ltd.')
    expect(beforePreview.data.html).toContain('P5 Rack Sunucu')
    expect(beforePreview.data.html).toContain('Mehmet Demir')
    expect(beforePreview.data.html).toContain('size: 297mm 210mm;')
    expect(beforePreview.data.html).not.toMatch(/<script\b/i)
    expect(beforePreview.data.html).not.toContain('cdn.tailwindcss.com')

    const beforePdf = await client.exportDocumentPdf({
      dossierId,
      templateId: TEMPLATE_KEY,
      orientation: 'landscape'
    })
    expect(beforePdf.success).toBe(true)
    if (!beforePdf.success) return
    expect(beforePdf.data.html).toBe(beforePreview.data.html)
    expect(beforePdf.data.viewModel).toEqual(beforePreview.data.viewModel)
    const beforePdfBuffer = Buffer.from(beforePdf.data.pdfBase64, 'base64')
    expect(beforePdfBuffer.toString('utf-8')).toContain('%PDF-1.4')

    const beforeLocked = await client.previewDocument({
      dossierId,
      templateId: 'ihtiyac-listesi'
    })
    expect(beforeLocked.success).toBe(true)
    if (!beforeLocked.success) return
    expect(beforeLocked.data.isLocked).toBe(true)
    expect(beforeLocked.data.html).toContain('P5 Kilitli Kalem')

    const beforeSnapshotRow = db
      .prepare('SELECT document_id, dosya_id, veri_json FROM DATA_TeminBelgeSnapshot WHERE document_id = ?')
      .get(snapshotDocId) as { document_id: string; dosya_id: number; veri_json: string }
    expect(beforeSnapshotRow.document_id).toBe(snapshotDocId)
    expect(beforeSnapshotRow.dosya_id).toBe(dossierId)
    const beforeSnapshot = beforeSnapshotRow.veri_json

    // 5. KAPAT: gerçek arşiv dosyası diskte kalır, kilit temizlenir
    const beforeCloseBuf = fs.readFileSync(workspaceFile)
    const beforeCloseZip = isEncryptedPackageBuffer(beforeCloseBuf)
      ? new AdmZip(decryptPackageBuffer(beforeCloseBuf, workspaceKeyring.getActiveKeys()!))
      : new AdmZip(beforeCloseBuf)
    const fileMetaBeforeClose = JSON.parse(beforeCloseZip.readAsText('meta.json'))
    activeWs.closeWorkspace()
    activeWs = null
    expect(fs.existsSync(workspaceFile + '.lock')).toBe(false)
    expect(fs.existsSync(workspaceFile)).toBe(true)

    // 6. YENİDEN AÇ: sıfır DtmWorkspace örneğiyle gerçek .temin arşivini aç
    InstitutionalHeaderProvider.clearCache()
    activeWs = new DtmWorkspace()
    const reopenedMeta = activeWs.openWorkspace(workspaceFile)
    expect(reopenedMeta.project_id).toBe(createdMeta.project_id)
    expect(reopenedMeta.institution).toBe('P5 Test Belediyesi')
    expect(reopenedMeta.schema_version).toBe(createdMeta.schema_version)
    expect(fileMetaBeforeClose.project_id).toBe(createdMeta.project_id)

    // 7. DOĞRULA: dosya, kalem, teklif, komisyon, snapshot ve kurum anteti korunmuş
    const reopenedDb = activeWs.getDb()
    const storedDosya = reopenedDb
      .prepare('SELECT id, konu, temin_no FROM DATA_TeminDosyasi WHERE id = ?')
      .get(dossierId) as unknown as { id: number; konu: string; temin_no: string }
    expect(storedDosya.id).toBe(dossierId)
    expect(storedDosya.konu).toBe('P5 Yaşam Döngüsü Sunucu Alımı')
    expect(storedDosya.temin_no).toBe('2026/77')

    const storedKurum = reopenedDb.prepare('SELECT kurum_adi FROM TANIM_Kurum WHERE id = 1').get() as unknown as {
      kurum_adi: string
    }
    expect(storedKurum.kurum_adi).toBe('P5 Test Belediyesi')

    const storedSnapshot = reopenedDb
      .prepare('SELECT document_id, dosya_id, is_locked, veri_json FROM DATA_TeminBelgeSnapshot WHERE document_id = ?')
      .get(snapshotDocId) as unknown as {
        document_id: string
        dosya_id: number
        is_locked: number
        veri_json: string
      }
    expect(storedSnapshot.document_id).toBe(snapshotDocId)
    expect(storedSnapshot.dosya_id).toBe(dossierId)
    expect(storedSnapshot.is_locked).toBe(1)
    const activeKeys = workspaceKeyring.getActiveKeys()
    const resolvedSnapshot =
      isEncryptedEnvelope(storedSnapshot.veri_json) && activeKeys
        ? decryptFieldValue(storedSnapshot.veri_json, activeKeys, {
            expectedScope: 'DATA_TeminBelgeSnapshot.veri_json'
          })
        : storedSnapshot.veri_json
    expect(resolvedSnapshot).toBe(beforeSnapshot)

    const storedKalem = reopenedDb
      .prepare('SELECT kalem_adi, miktar FROM DATA_TeminKalem WHERE temin_dosya_id = ?')
      .get(dossierId) as unknown as { kalem_adi: string; miktar: number }
    expect(storedKalem.kalem_adi).toBe('P5 Rack Sunucu')
    expect(storedKalem.miktar).toBe(2)

    const storedTeklifCount = reopenedDb
      .prepare('SELECT COUNT(*) AS cnt FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ?')
      .get(dossierId) as unknown as { cnt: number }
    expect(storedTeklifCount.cnt).toBe(2)

    const storedKomisyon = reopenedDb
      .prepare('SELECT ad_soyad, rol FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?')
      .get(dossierId) as unknown as { ad_soyad: string; rol: string }
    const resolvedKomisyonName =
      isEncryptedEnvelope(storedKomisyon.ad_soyad) && activeKeys
        ? decryptFieldValue(storedKomisyon.ad_soyad, activeKeys, {
            expectedScope: 'DATA_TeminKomisyon.ad_soyad'
          })
        : storedKomisyon.ad_soyad
    expect(resolvedKomisyonName).toBe('Mehmet Demir')
    const resolvedKomisyonRol =
      isEncryptedEnvelope(storedKomisyon.rol) && activeKeys
        ? decryptFieldValue(storedKomisyon.rol, activeKeys, {
            expectedScope: 'DATA_TeminKomisyon.rol'
          })
        : storedKomisyon.rol
    expect(resolvedKomisyonRol).toBe('Asil')

    // 8. KARŞILAŞTIR: yeniden açılan dosyadan aynı kanonik HTML/ViewModel/PDF stub çıktısı
    const afterPreview = await client.previewDocument({
      dossierId,
      templateId: TEMPLATE_KEY,
      orientation: 'landscape'
    })
    expect(afterPreview.success).toBe(true)
    if (!afterPreview.success) return
    expect(afterPreview.data.html).toBe(beforePreview.data.html)
    expect(afterPreview.data.viewModel).toEqual(beforePreview.data.viewModel)

    const afterPdf = await client.exportDocumentPdf({
      dossierId,
      templateId: TEMPLATE_KEY,
      orientation: 'landscape'
    })
    expect(afterPdf.success).toBe(true)
    if (!afterPdf.success) return
    expect(afterPdf.data.html).toBe(beforePdf.data.html)
    expect(afterPdf.data.viewModel).toEqual(beforePdf.data.viewModel)
    const afterPdfBuffer = Buffer.from(afterPdf.data.pdfBase64, 'base64')
    expect(Buffer.compare(afterPdfBuffer, beforePdfBuffer)).toBe(0)

    const afterLocked = await client.previewDocument({
      dossierId,
      templateId: 'ihtiyac-listesi'
    })
    expect(afterLocked.success).toBe(true)
    if (!afterLocked.success) return
    expect(afterLocked.data.isLocked).toBe(true)
    expect(afterLocked.data.html).toContain('P5 Kilitli Kalem')

    // Deterministik stub iki kez aynı HTML ile çağrılmış olmalı
    expect(rendererInputs).toHaveLength(2)
    expect(rendererInputs[0]).toBe(rendererInputs[1])

    // Yeniden açılan arşiv geçerli TM36PKG1 / ZIP ve gerekli üyeleri içeriyor
    const finalBuf = fs.readFileSync(workspaceFile)
    const zip = isEncryptedPackageBuffer(finalBuf)
      ? new AdmZip(decryptPackageBuffer(finalBuf, workspaceKeyring.getActiveKeys()!))
      : new AdmZip(finalBuf)
    const entries = zip.getEntries().map((e) => e.entryName)
    expect(entries).toContain('meta.json')
    expect(entries.some((name) => name.endsWith('database.sqlite'))).toBe(true)
  }, 120000)
})
