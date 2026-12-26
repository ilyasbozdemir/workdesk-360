// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { initializeDatabase, runV54DocumentInstanceMigration } from '@dt/database'
import {
  createProcurementIpcClient,
  type IpcMainLike,
  type IpcRendererLike
} from '@temin360/direct-procurement-core'
import { DocumentEngine, type DocumentStorageAdapter } from '@worksuite-360/document-engine'
import { registerTeminTemplates } from '@temin360/document-templates'
import type { MainDb, WorkspaceLike } from '../../infrastructure/MainSqlExecutor'
import { registerProcurementIpc } from '../procurement.ipc'

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
type DatabaseSync = InstanceType<typeof DatabaseSync>

registerTeminTemplates()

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

function setupEndToEndHarness() {
  const db = createRealInitializedDb()
  db.prepare(
    `UPDATE TANIM_Kurum
     SET kurum_adi = 'Örnek Belediye Başkanlığı',
         kurum_anteti = '["T.C.","ÖRNEK BELEDİYE BAŞKANLIĞI"]',
         il = 'Ankara', ilce = 'Çankaya', detsis_kodu = '96904102'
     WHERE id = 1`
  ).run()
  db.prepare(
    `INSERT INTO TANIM_Birim (id, ad, birim_adi, antet_ek_satir, sunum_makami, aktif_mi)
     VALUES (1, 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'BAŞKANLIK MAKAMINA', 1)`
  ).run()
  db.prepare(
    `INSERT INTO TANIM_Personel (id, ad_soyad, unvan, birim, birim_id, aktif_mi)
     VALUES (1, 'Mehmet Demir', 'Mühendis', 'Destek Hizmetleri Müdürlüğü', 1, 1),
            (2, 'Ayşe Kaya', 'Şef', 'Destek Hizmetleri Müdürlüğü', 1, 1),
            (3, 'Canan Yıldız', 'Başkan', 'Destek Hizmetleri Müdürlüğü', 1, 1)`
  ).run()
  db.prepare(
    `INSERT OR IGNORE INTO TANIM_Komisyon (id, ad)
     VALUES (101, 'Piyasa Fiyat Araştırma Komisyonu')`
  ).run()
  db.prepare(
    `INSERT INTO TANIM_Firma (id, firma_tipi, unvan, vergi_no, adres, telefon, email, aktif_mi)
     VALUES (10, 'TUZEL', 'Alfa Bilişim A.Ş.', '1111111111', 'Ankara Sokak No:1', '03121111111', 'alfa@test.com', 1),
            (11, 'TUZEL', 'Beta Teknoloji Ltd.', '2222222222', 'İzmir Cad. No:2', '02322222222', 'beta@test.com', 1)`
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
    pdfRenderer: async () => Buffer.from('%PDF-1.4\n%%EOF')
  })

  const client = createProcurementIpcClient(ipcRenderer)

  // Gerçek `electronDocumentStorageAdapter` + `document.ipc` akışını doğrudan simüle eden adaptör
  const storageAdapter: DocumentStorageAdapter = {
    async getDocument({ documentId, dosyaId, templateKey, scopeType, scopeId, scopeKey }) {
      const res = await client.getDocumentInstance({
        documentId,
        dosyaId,
        templateKey,
        scope:
          scopeKey || scopeType || scopeId !== undefined
            ? { scopeType, scopeId, scopeKey }
            : undefined
      })
      if (!res.success) {
        return { success: false, error: res.error?.message || 'Hata' }
      }
      if (!res.data) return { success: true, exists: false }
      const inst = res.data
      return {
        success: true,
        exists: true,
        record: {
          id: inst.id,
          documentId: inst.documentId,
          scopeType: inst.scopeType,
          scopeId: inst.scopeId,
          scopeKey: inst.scopeKey,
          title: inst.title,
          version: inst.version,
          isLocked: inst.isLocked,
          data: inst.data,
          sablonVersiyon: inst.sablonVersiyon,
          createdAt: inst.createdAt,
          updatedAt: inst.updatedAt
        }
      }
    },
    async saveDocument({
      documentId,
      dosyaId,
      templateKey,
      scopeType,
      scopeId,
      scopeKey,
      title,
      data,
      expectedVersion,
      sablonVersiyon,
      allowUnlock,
      lockAfterSave,
      revisionReason
    }) {
      const res = await client.saveDocumentInstance({
        documentId,
        dosyaId,
        templateKey,
        scope:
          scopeKey || scopeType || scopeId !== undefined
            ? { scopeType, scopeId, scopeKey }
            : undefined,
        title,
        data,
        expectedVersion,
        sablonVersiyon,
        allowUnlock,
        lockAfterSave,
        revisionReason
      })
      if (!res.success) {
        return {
          success: false,
          code: res.error?.code,
          error: res.error?.message
        }
      }
      const inst = res.data
      return {
        success: true,
        id: inst.id,
        documentId: inst.documentId,
        version: inst.version,
        isLocked: inst.isLocked,
        scopeType: inst.scopeType,
        scopeId: inst.scopeId,
        scopeKey: inst.scopeKey,
        updatedAt: inst.updatedAt
      }
    },
    async resetDocument({ documentId, dosyaId, templateKey, scopeType, scopeId, scopeKey }) {
      const res = await client.resetDocumentInstance({
        documentId,
        dosyaId,
        templateKey,
        scope:
          scopeKey || scopeType || scopeId !== undefined
            ? { scopeType, scopeId, scopeKey }
            : undefined
      })
      return { success: res.success, error: res.success ? undefined : res.error?.message }
    },
    async deleteDocument({ documentId, dosyaId, templateKey, scopeType, scopeId, scopeKey }) {
      const res = await client.deleteDocumentInstance({
        documentId,
        dosyaId,
        templateKey,
        scope:
          scopeKey || scopeType || scopeId !== undefined
            ? { scopeType, scopeId, scopeKey }
            : undefined
      })
      return { success: res.success, error: res.success ? undefined : res.error?.message }
    }
  }

  DocumentEngine.setStorageAdapter(storageAdapter)
  DocumentEngine.setQueryExecutor(async (sql, params) => {
    return db.prepare(sql).all(...(params as any[]))
  })

  return { db, client }
}

describe('Gerçek SQLite Üzerinden Belge Kimliği, Panel Güncellemesi, Kaynak Senkronizasyonu ve Eski .temin Koruması', () => {
  afterEach(() => {
    DocumentEngine.setStorageAdapter(null as any)
    DocumentEngine.setQueryExecutor(null as any)
  })

  it('10 senaryonun tamamını gerçek SQLite veritabanıyla uçtan uca doğrular', async () => {
    const { db, client } = setupEndToEndHarness()

    // 1. Bir doğrudan temin dosyası oluştur (+ başlangıç kalem, firma ve komisyon verisi ekle)
    const fileRes = await client.createFile({
      subject: 'Sunucu ve Ağ Donanımı Alımı',
      procurementType: 'mal',
      budgetYear: 2026
    })
    expect(fileRes.success).toBe(true)
    if (!fileRes.success) throw new Error(fileRes.error.message)
    const dosyaId = fileRes.data.id

    db.prepare(
      `UPDATE DATA_TeminDosyasi SET onay_personel_id = 3, hazirlayan_personel_id = 2, temin_no = '2026/101' WHERE id = ?`
    ).run(dosyaId)

    db.prepare(
      `INSERT INTO DATA_TeminKalem (id, temin_dosya_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani)
       VALUES (501, ?, 1, 'Rack Sunucu', 'Mal', 'Adet', 2, 20)`
    ).run(dosyaId)

    db.prepare(
      `INSERT INTO DATA_TeminKomisyon (temin_dosya_id, komisyon_id, komisyon_turu, personel_id, ad_soyad, unvan, gorev, rol, belgede_goster)
       VALUES (?, 101, 'Piyasa Fiyat Araştırma Komisyonu', 1, 'Mehmet Demir', 'Mühendis', 'Başkan', 'Asil', 1)`
    ).run(dosyaId)

    // 2. Dosya içinde ilk belgeyi oluştur (kalıcı documentId atanır)
    const createdDoc = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'ihtiyac-listesi',
      persistIfMissing: true
    })
    expect(createdDoc.documentId).toBeTruthy()
    const originalDocId = createdDoc.documentId!

    // 3. Belgeyi yeniden aç -> mevcut documentId kullanılmalı, yeni ID üretilmemeli
    const openedDoc = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'ihtiyac-listesi'
    })
    expect(openedDoc.isExisting).toBe(true)
    expect(openedDoc.documentId).toBe(originalDocId)

    // 4. Panel alanını değiştir ve mevcut documentId üzerinden kaydet
    const updatedPayload = {
      ...(openedDoc.data as Record<string, unknown>),
      gerekce: 'Sunucu kapasite artışı için zorunludur (Kullanıcı Düzenlemesi).',
      notlar: 'Özel teslimat notu korunmalıdır.'
    }
    const saveRes = await DocumentEngine.saveDocument({
      documentId: openedDoc.documentId,
      dosyaId,
      templateKey: 'ihtiyac-listesi',
      data: updatedPayload,
      expectedVersion: openedDoc.version,
      validateBeforeSave: false
    })
    expect(saveRes.success).toBe(true)
    expect(saveRes.documentId).toBe(originalDocId)
    expect(saveRes.version).toBe((openedDoc.version || 1) + 1)

    // Yanlış şablona eski documentId ile kaydedilirse çapraz ezme yapmamalı
    const crossTemplateSave = await DocumentEngine.saveDocument({
      documentId: originalDocId,
      dosyaId,
      templateKey: 'dogrudan-temin-onay-belgesi',
      data: { onayBasligi: 'Onay Belgesine Özel Metin' },
      validateBeforeSave: false
    })
    expect(crossTemplateSave.success).toBe(true)
    expect(crossTemplateSave.documentId).not.toBe(originalDocId)

    // 5 & 6. Kapat ve yeniden aç -> aynı documentId ile güncel veri gelmeli
    const reopenedAfterSave = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'ihtiyac-listesi'
    })
    expect(reopenedAfterSave.documentId).toBe(originalDocId)
    expect((reopenedAfterSave.data as any).gerekce).toBe(
      'Sunucu kapasite artışı için zorunludur (Kullanıcı Düzenlemesi).'
    )
    expect((reopenedAfterSave.data as any).notlar).toBe('Özel teslimat notu korunmalıdır.')

    // Kaynak verileri (kalem, personel ünvanı) değiştir ve belgeyi yeniden aç ->
    // Kaynak değişiklikleri yansımalı AMA kullanıcının manuel düzenlemeleri korunmalı
    db.prepare(
      `UPDATE DATA_TeminKalem
       SET kalem_adi = 'Rack Sunucu (Gen2 Güncel)', miktar = 5
       WHERE id = 501`
    ).run()
    db.prepare(
      `UPDATE TANIM_Personel SET unvan = 'Başmühendis' WHERE id = 1`
    ).run()
    db.prepare(
      `UPDATE DATA_TeminKomisyon SET unvan = 'Başmühendis' WHERE temin_dosya_id = ? AND personel_id = 1`
    ).run(dosyaId)

    const reopenedAfterSourceChange = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'ihtiyac-listesi'
    })
    const kalemler =
      (reopenedAfterSourceChange.data as any).ihtiyacKalemleri ||
      (reopenedAfterSourceChange.data as any).kalemler ||
      []
    expect(kalemler.length).toBeGreaterThan(0)
    expect(kalemler[0].malzemeAdi || kalemler[0].kalemAdi || kalemler[0].ad).toBe(
      'Rack Sunucu (Gen2 Güncel)'
    )
    expect(Number(kalemler[0].miktar)).toBe(5)
    // Kullanıcının manuel metin düzenlemeleri kesinlikle korunmuş olmalı
    expect((reopenedAfterSourceChange.data as any).gerekce).toBe(
      'Sunucu kapasite artışı için zorunludur (Kullanıcı Düzenlemesi).'
    )
    expect((reopenedAfterSourceChange.data as any).notlar).toBe('Özel teslimat notu korunmalıdır.')

    // Firma teklif/unvan değişikliğinde piyasa araştırma tutanağı yeniden açılınca güncel firma bilgisi yansımalı
    const tfId = db
      .prepare(
        `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
         VALUES (?, 10, 'Alfa Bilişim A.Ş.', 'Teklif Verdi', 8000000, 1)`
      )
      .run(dosyaId).lastInsertRowid
    const tutanakInit = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'piyasa-fiyat-arastirma-tutanagi',
      persistIfMissing: true
    })
    await DocumentEngine.saveDocument({
      documentId: tutanakInit.documentId,
      dosyaId,
      templateKey: 'piyasa-fiyat-arastirma-tutanagi',
      data: {
        ...(tutanakInit.data as Record<string, unknown>),
        aciklama: 'Tutanağa özel kullanıcı notu'
      },
      expectedVersion: tutanakInit.version,
      validateBeforeSave: false
    })
    db.prepare(
      `UPDATE TANIM_Firma SET unvan = 'Alfa Bilişim A.Ş. (Güncel Unvan)' WHERE id = 10`
    ).run()
    db.prepare(
      `UPDATE DATA_TeminFirma SET unvan = 'Alfa Bilişim A.Ş. (Güncel Unvan)', teklif_toplami_kurus = 7500000 WHERE id = ?`
    ).run(tfId)
    const tutanakReopened = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'piyasa-fiyat-arastirma-tutanagi'
    })
    expect(tutanakReopened.documentId).toBe(tutanakInit.documentId)
    expect((tutanakReopened.data as any).aciklama).toBe('Tutanağa özel kullanıcı notu')
    const mergedFirms = (tutanakReopened.data as any).firmalar || []
    expect(mergedFirms.some((f: any) => String(f.unvan || '').includes('Güncel Unvan'))).toBe(true)

    // 7 & 8. Aynı şablondan ikinci bağımsız belge oluştur ve her birini ayrı güncelle
    const secondCopyRes = await client.createDocumentInstance({
      dosyaId,
      templateKey: 'ihtiyac-listesi',
      allowDuplicateCopy: true,
      title: 'İhtiyaç Listesi (EkRevizyon)',
      initialData: { notlar: 'İkinci Kopya İlk Notu' }
    })
    expect(secondCopyRes.success).toBe(true)
    if (!secondCopyRes.success) throw new Error(secondCopyRes.error.message)
    const secondDocId = secondCopyRes.data.documentId
    expect(secondDocId).not.toBe(originalDocId)

    const patchSecond = await client.patchDocumentInstance({
      documentId: secondDocId,
      patch: { notlar: 'İkinci Kopya Güncel Notu' },
      expectedVersion: secondCopyRes.data.version
    })
    expect(patchSecond.success).toBe(true)

    const origLoadedAgain = await client.getDocumentInstance({ documentId: originalDocId })
    const secondLoadedAgain = await client.getDocumentInstance({ documentId: secondDocId })
    expect(origLoadedAgain.success && origLoadedAgain.data?.data.notlar).toBe(
      'Özel teslimat notu korunmalıdır.'
    )
    expect(secondLoadedAgain.success && secondLoadedAgain.data?.data.notlar).toBe(
      'İkinci Kopya Güncel Notu'
    )

    // 9. Farklı firmalara ait belgeler tamamen izole olmalı (Firma A vs Firma B vs Genel)
    const firmADoc = await client.createDocumentInstance({
      dosyaId,
      templateKey: 'arastirma-mektubu',
      scope: { scopeType: 'firm', scopeId: 10 },
      initialData: { firmaId: 10, firmaUnvani: 'Alfa Bilişim A.Ş.', ilgi: 'Alfa İlgi' }
    })
    const firmBDoc = await client.createDocumentInstance({
      dosyaId,
      templateKey: 'arastirma-mektubu',
      scope: { scopeType: 'firm', scopeId: 11 },
      initialData: { firmaId: 11, firmaUnvani: 'Beta Teknoloji Ltd.', ilgi: 'Beta İlgi' }
    })
    expect(firmADoc.success && firmBDoc.success).toBe(true)
    if (!firmADoc.success || !firmBDoc.success) throw new Error('Firma belgeleri oluşturulamadı')
    expect(firmADoc.data.documentId).not.toBe(firmBDoc.data.documentId)

    await client.patchDocumentInstance({
      documentId: firmADoc.data.documentId,
      patch: { ilgi: 'Alfa Güncel İlgi' },
      expectedVersion: firmADoc.data.version
    })

    const firmAAgain = await client.getDocumentInstance({
      dosyaId,
      templateKey: 'arastirma-mektubu',
      scope: { scopeType: 'firm', scopeId: 10 }
    })
    const firmBAgain = await client.getDocumentInstance({
      dosyaId,
      templateKey: 'arastirma-mektubu',
      scope: { scopeType: 'firm', scopeId: 11 }
    })
    expect(firmAAgain.success && firmAAgain.data?.documentId).toBe(firmADoc.data.documentId)
    expect(firmAAgain.success && firmAAgain.data?.data.ilgi).toBe('Alfa Güncel İlgi')
    expect(firmBAgain.success && firmBAgain.data?.documentId).toBe(firmBDoc.data.documentId)
    expect(firmBAgain.success && firmBAgain.data?.data.ilgi).toBe('Beta İlgi')

    // Toplam DB satır sayısı: her açışta çoğalmamalı (6 belge: orig ihtiyac, cross onay, tutanak, 2. ihtiyac kopya, firma A, firma B)
    const rowCount = db
      .prepare('SELECT COUNT(*) as cnt FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ?')
      .get(dosyaId) as { cnt: number }
    expect(rowCount.cnt).toBe(6)
  })

  it('Senaryo 10: Eski .temin (pre-v54) DATA_TeminBelgeSnapshot verileri korunur, deterministik documentId alır ve aynı kayıt üzerinden güncellenir', () => {
    const legacyDb = new DatabaseSync(':memory:')
    legacyDb.exec(`
      CREATE TABLE DATA_TeminDosyasi (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temin_no TEXT,
        konu TEXT
      );
      CREATE TABLE DATA_TeminBelgeSnapshot (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dosya_id INTEGER NOT NULL,
        sablon_id INTEGER,
        sablon_kodu TEXT NOT NULL,
        veri_json TEXT NOT NULL,
        sablon_versiyon INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_active INTEGER DEFAULT 1,
        is_deleted INTEGER DEFAULT 0,
        UNIQUE(dosya_id, sablon_kodu)
      );
      INSERT INTO DATA_TeminDosyasi (id, temin_no, konu) VALUES (77, '2025/77', 'Eski Dosya');
      INSERT INTO DATA_TeminBelgeSnapshot (dosya_id, sablon_kodu, veri_json)
      VALUES (77, 'ihtiyac-listesi', '{"gerekce":"Eski .temin gerekçesi","snapshot":{"locked":false}}');
    `)

    runV54DocumentInstanceMigration(legacyDb as any)

    const migrated = legacyDb
      .prepare(
        `SELECT document_id, scope_type, scope_key, version, is_locked, veri_json
         FROM DATA_TeminBelgeSnapshot
         WHERE dosya_id = 77 AND sablon_kodu = 'ihtiyac-listesi'`
      )
      .get() as Record<string, any>

    expect(migrated.document_id).toBeTruthy()
    expect(migrated.scope_type).toBe('general')
    expect(migrated.scope_key).toBe('default')
    expect(JSON.parse(migrated.veri_json).gerekce).toBe('Eski .temin gerekçesi')

    // Migration tekrar çalıştırılırsa mevcut document_id ve veri asla değişmemeli
    runV54DocumentInstanceMigration(legacyDb as any)
    const afterSecondRun = legacyDb
      .prepare(
        `SELECT document_id, veri_json FROM DATA_TeminBelgeSnapshot WHERE dosya_id = 77`
      )
      .get() as Record<string, any>
    expect(afterSecondRun.document_id).toBe(migrated.document_id)
    expect(JSON.parse(afterSecondRun.veri_json).gerekce).toBe('Eski .temin gerekçesi')
  })

  it('Kullanıcı akışı: Dosya aç -> Mevcut belge aç -> Birden fazla alanı değiştir -> Kapat -> Başka belgeye geç -> İlk belgeye dön -> Kaynak firma/malzeme değişimi manuel alanları silmez', async () => {
    const { db, client } = setupEndToEndHarness()

    // 1. Dosyayı aç / oluştur + ilk malzeme ve firma kaydı ekle
    const fileRes = await client.createFile({
      subject: 'Kapsamlı Kimlik ve Kalıcılık Kontrol Dosyası',
      procurementType: 'mal',
      budgetYear: 2026
    })
    expect(fileRes.success).toBe(true)
    if (!fileRes.success) throw new Error(fileRes.error.message)
    const dosyaId = fileRes.data.id

    const kalemId = db
      .prepare(
        `INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani)
         VALUES (?, 1, 'Masaüstü İş İstasyonu', 'Mal', 'Adet', 3, 20)`
      )
      .run(dosyaId).lastInsertRowid

    const teminFirmaId = db
      .prepare(
        `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
         VALUES (?, 10, 'Alfa Bilişim A.Ş.', 'Teklif Verdi', 9000000, 1)`
      )
      .run(dosyaId).lastInsertRowid

    // Mevcut belgeyi (Belge 1: piyasa-fiyat-arastirma-tutanagi) başlangıçta oluştur
    const initialDoc1 = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'piyasa-fiyat-arastirma-tutanagi',
      persistIfMissing: true
    })
    const doc1Id = initialDoc1.documentId!
    expect(doc1Id).toBeTruthy()

    // 2. Mevcut Belge 1'i aç (aynı documentId yüklenmeli)
    const openedDoc1 = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'piyasa-fiyat-arastirma-tutanagi'
    })
    expect(openedDoc1.documentId).toBe(doc1Id)

    // 3. Panelden birden fazla alanı değiştir ve mevcut documentId üzerinden kaydet
    const multiFieldUpdate = {
      ...(openedDoc1.data as Record<string, unknown>),
      gerekce: 'Çoklu Alan Testi - Gerekçe Metni',
      notlar: 'Çoklu Alan Testi - Özel Not',
      aciklama: 'Çoklu Alan Testi - Açıklama',
      teslimSuresi: '15 İş Günü'
    }
    const savedDoc1 = await DocumentEngine.saveDocument({
      documentId: openedDoc1.documentId,
      dosyaId,
      templateKey: 'piyasa-fiyat-arastirma-tutanagi',
      data: multiFieldUpdate,
      expectedVersion: openedDoc1.version,
      validateBeforeSave: false
    })
    expect(savedDoc1.success).toBe(true)
    expect(savedDoc1.documentId).toBe(doc1Id)

    // 4. Belge 1 kapatılır ve 5. Başka belgeye (Belge 2: dogrudan-temin-onay-belgesi) geçilir
    const doc2 = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'dogrudan-temin-onay-belgesi',
      persistIfMissing: true
    })
    expect(doc2.documentId).toBeTruthy()
    expect(doc2.documentId).not.toBe(doc1Id)

    await DocumentEngine.saveDocument({
      documentId: doc2.documentId,
      dosyaId,
      templateKey: 'dogrudan-temin-onay-belgesi',
      data: {
        ...(doc2.data as Record<string, unknown>),
        gerekce: 'Belge 2 Bağımsız Gerekçesi',
        notlar: 'Belge 2 Notu'
      },
      expectedVersion: doc2.version,
      validateBeforeSave: false
    })

    // 6 & 7. İlk belgeye geri dön -> aynı documentId ile tüm değiştirilmiş alanlar korunmuş olmalı
    const returnedDoc1 = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'piyasa-fiyat-arastirma-tutanagi'
    })
    expect(returnedDoc1.documentId).toBe(doc1Id)
    expect((returnedDoc1.data as any).gerekce).toBe('Çoklu Alan Testi - Gerekçe Metni')
    expect((returnedDoc1.data as any).notlar).toBe('Çoklu Alan Testi - Özel Not')
    expect((returnedDoc1.data as any).aciklama).toBe('Çoklu Alan Testi - Açıklama')
    expect((returnedDoc1.data as any).teslimSuresi).toBe('15 İş Günü')

    // 8. Kaynak firma ve malzeme verisi SQLite'ta değiştirilir ->
    // İlgili belge yeniden yüklendiğinde güncel malzeme + firma gelirken kullanıcının manuel alanları SİLİNMEMELİ
    db.prepare(
      `UPDATE DATA_TeminKalem
       SET kalem_adi = 'Masaüstü İş İstasyonu (Ultra)', miktar = 6
       WHERE id = ?`
    ).run(kalemId)
    db.prepare(
      `UPDATE TANIM_Firma SET unvan = 'Alfa Bilişim Sistemleri A.Ş.' WHERE id = 10`
    ).run()
    db.prepare(
      `UPDATE DATA_TeminFirma
       SET unvan = 'Alfa Bilişim Sistemleri A.Ş.', teklif_toplami_kurus = 8500000
       WHERE id = ?`
    ).run(teminFirmaId)

    const afterResourceUpdate = await DocumentEngine.loadOrCreateDocument({
      dosyaId,
      templateKey: 'piyasa-fiyat-arastirma-tutanagi'
    })
    expect(afterResourceUpdate.documentId).toBe(doc1Id)

    const items = (afterResourceUpdate.data as any).ihtiyacKalemleri || []
    const firms = (afterResourceUpdate.data as any).firmalar || []
    expect(
      items.some(
        (it: any) =>
          (it.malzemeAdi || it.kalemAdi) === 'Masaüstü İş İstasyonu (Ultra)' &&
          Number(it.miktar) === 6
      )
    ).toBe(true)
    expect(
      firms.some((f: any) => String(f.unvan || '') === 'Alfa Bilişim Sistemleri A.Ş.')
    ).toBe(true)

    // Kullanıcının panelden değiştirdiği 4 manuel alanın tamamı korunmuş olmalı
    expect((afterResourceUpdate.data as any).gerekce).toBe('Çoklu Alan Testi - Gerekçe Metni')
    expect((afterResourceUpdate.data as any).notlar).toBe('Çoklu Alan Testi - Özel Not')
    expect((afterResourceUpdate.data as any).aciklama).toBe('Çoklu Alan Testi - Açıklama')
    expect((afterResourceUpdate.data as any).teslimSuresi).toBe('15 İş Günü')
  })
})
