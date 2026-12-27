// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
import Database from 'better-sqlite3'
import { initializeDatabase } from '../../database/src/index'
import {
  BetterSqliteExecutor,
  SqliteProcurementFileRepository,
  ProcurementFileService,
  SqliteDossierCloneRepository,
  CloneDossierUseCase,
  ProcurementFileStatus,
  cloneDossierWithDb,
  type DossierDbExecutor
} from '../src'

function createWorkspaceDb(withDurumColumn = true): Database.Database {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  initializeDatabase(db, 'WorkPackage Test Belediyesi', '1.0.0-rc.95', 'temin360-desktop')
  if (withDurumColumn) {
    const cols = db.prepare('PRAGMA table_info(DATA_TeminDosyasi)').all() as Array<{ name: string }>
    if (!cols.some((c) => c.name === 'durum')) {
      db.exec(`ALTER TABLE DATA_TeminDosyasi ADD COLUMN durum TEXT DEFAULT 'Tamamlandı'`)
    }
  }
  return db
}

describe('İş Paketi 1 & 2 — Kapanış/Arşiv Sözleşmesi ve Klonlama Transaction Bütünlüğü', () => {
  describe('İş Paketi 1: SqliteProcurementFileRepository kapanış ve eski .temin uyumluluğu', () => {
    it('KlasorVeKapaklar kapat/aç çağrısında dosya_kapali_mi, durum ve status alanlarını senkron tutar', async () => {
      const db = createWorkspaceDb(true)
      const executor = new BetterSqliteExecutor(db as never)
      const repo = new SqliteProcurementFileRepository(executor)
      const service = new ProcurementFileService(repo)

      const created = await service.createFile({
        procurementNumber: '2026/DT-501',
        subject: 'Arşiv Senkron Test Dosyası',
        procurementType: 'mal',
        budgetYear: 2026
      })
      expect(created.success).toBe(true)
      if (!created.success) return
      const id = created.data.id

      // Kapatma (useKlasorVeKapaklar sözleşmesi)
      const closedRes = await service.updateFile(id, {
        isClosed: true,
        status: 'tamamlandi'
      })
      expect(closedRes.success).toBe(true)
      if (closedRes.success) {
        expect(closedRes.data.isClosed).toBe(true)
        expect(closedRes.data.status).toBe(ProcurementFileStatus.Completed)
      }

      const rawClosed = db
        .prepare('SELECT dosya_kapali_mi, durum, status FROM DATA_TeminDosyasi WHERE id = ?')
        .get(id) as { dosya_kapali_mi: number; durum: string; status: string }
      expect(rawClosed).toEqual({
        dosya_kapali_mi: 1,
        durum: 'KAPANDI',
        status: 'tamamlandi'
      })
      expect((await repo.findActiveFiles()).some((f) => f.id === id)).toBe(false)

      // Tekrar açma
      const reopenedRes = await service.updateFile(id, {
        isClosed: false,
        status: 'devam_ediyor'
      })
      expect(reopenedRes.success).toBe(true)
      if (reopenedRes.success) {
        expect(reopenedRes.data.isClosed).toBe(false)
        expect(reopenedRes.data.status).toBe(ProcurementFileStatus.InProgress)
      }

      const rawReopened = db
        .prepare('SELECT dosya_kapali_mi, durum, status FROM DATA_TeminDosyasi WHERE id = ?')
        .get(id) as { dosya_kapali_mi: number; durum: string; status: string }
      expect(rawReopened).toEqual({
        dosya_kapali_mi: 0,
        durum: 'devam_ediyor',
        status: 'devam_ediyor'
      })
      expect((await repo.findActiveFiles()).some((f) => f.id === id)).toBe(true)

      db.close()
    })

    it('eski .temin dosyalarında sadece durum=KAPANDI veya ARŞİVLENDİ olsa da isClosed=true döner; lockFile tamamlanmış dosya durumunu bozmaz', async () => {
      const db = createWorkspaceDb(true)
      const executor = new BetterSqliteExecutor(db as never)
      const repo = new SqliteProcurementFileRepository(executor)
      const service = new ProcurementFileService(repo)

      const created = await repo.create({
        procurementNumber: '2025/DT-99',
        subject: 'Eski Temin Kapalı Dosyası',
        procurementType: 'mal',
        status: ProcurementFileStatus.InProgress,
        budgetYear: 2025
      } as any)
      expect(created.success).toBe(true)
      if (!created.success) return
      const legacyId = created.data.id

      db.prepare(`UPDATE DATA_TeminDosyasi SET durum = 'KAPANDI', dosya_kapali_mi = 0 WHERE id = ?`).run(
        legacyId
      )
      const openedLegacy = await repo.getById(legacyId)
      expect(openedLegacy.success).toBe(true)
      if (openedLegacy.success) {
        expect(openedLegacy.data.isClosed).toBe(true)
      }
      expect((await repo.findActiveFiles()).some((f) => f.id === legacyId)).toBe(false)

      // Tamamlanmış ama fiziksel klasörü kapatılmamış dosyada lockFile durum'u ezmemeli
      const openCompleted = await repo.create({
        procurementNumber: '2026/DT-502',
        subject: 'Kilit Test Dosyası',
        procurementType: 'hizmet',
        status: ProcurementFileStatus.Completed,
        budgetYear: 2026
      } as any)
      expect(openCompleted.success).toBe(true)
      if (!openCompleted.success) return
      db.prepare(`UPDATE DATA_TeminDosyasi SET durum = 'TAMAMLANDI', dosya_kapali_mi = 0 WHERE id = ?`).run(
        openCompleted.data.id
      )

      const lockRes = await service.lockFile(openCompleted.data.id, 'Onaylandı')
      expect(lockRes.success).toBe(true)
      const rowAfterLock = db
        .prepare('SELECT durum, is_locked, dosya_kapali_mi FROM DATA_TeminDosyasi WHERE id = ?')
        .get(openCompleted.data.id) as { durum: string; is_locked: number; dosya_kapali_mi: number }
      expect(rowAfterLock).toEqual({
        durum: 'TAMAMLANDI',
        is_locked: 1,
        dosya_kapali_mi: 0
      })

      db.close()
    })

    it('durum kolonu bulunmayan minimal şemalarda hata vermez', async () => {
      const db = new Database(':memory:')
      db.exec(`
        CREATE TABLE DATA_TeminDosyasi (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          temin_no TEXT,
          evrak_sayisi TEXT,
          konu TEXT NOT NULL,
          isin_aciklamasi TEXT,
          tur TEXT DEFAULT 'mal',
          ihale_tipi TEXT,
          status TEXT DEFAULT 'devam_ediyor',
          butce_yili INTEGER,
          butce_tipi TEXT,
          birim_id INTEGER,
          birim TEXT,
          harcama_birimi TEXT,
          teklif_sozlesme_turu TEXT,
          yaklasik_maliyet REAL DEFAULT 0,
          teslim_gun INTEGER DEFAULT 7,
          teslim_tarihi TEXT,
          sozlesme_yapilacak_mi INTEGER DEFAULT 0,
          hesaplama_esasi TEXT,
          maliyet_cetveli_tarihi TEXT,
          temin_tarihi TEXT,
          piyasa_fiyat_onay_durumu TEXT,
          piyasa_fiyat_onay_tarihi TEXT,
          klasor_checklist TEXT,
          arsiv_lokasyon TEXT,
          klasor_no TEXT,
          raf_no TEXT,
          dosya_kapali_mi INTEGER DEFAULT 0,
          sablon_tercihleri TEXT DEFAULT '{}',
          sunulacak_makam TEXT,
          is_locked INTEGER DEFAULT 0,
          lock_reason TEXT,
          is_deleted INTEGER DEFAULT 0,
          updated_at TEXT
        );
      `)
      const executor = new BetterSqliteExecutor(db as never)
      const repo = new SqliteProcurementFileRepository(executor)

      const res = await repo.create({
        subject: 'Minimal Şema Dosyası',
        procurementType: 'mal',
        budgetYear: 2026
      } as any)
      expect(res.success).toBe(true)
      if (!res.success) return

      const upd = await repo.update(res.data.id, { isClosed: true, status: 'tamamlandi' } as any)
      expect(upd.success).toBe(true)
      if (upd.success) {
        expect(upd.data.isClosed).toBe(true)
      }
      db.close()
    })
  })

  describe('İş Paketi 2: SqliteDossierCloneRepository tek transaction ve rollback bütünlüğü', () => {
    it('başarılı klonlamada ana dosya + kalem + firma + komisyon kayıtlarını tek atomik transaction içinde oluşturur', async () => {
      const db = createWorkspaceDb(true)
      const executor = new BetterSqliteExecutor(db as never)
      const txSpy = vi.spyOn(executor, 'transaction')
      const execSpy = vi.spyOn(executor, 'execute')
      const repo = new SqliteDossierCloneRepository(executor)
      const useCase = new CloneDossierUseCase(repo)

      const sourceInfo = db
        .prepare(
          `INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, butce_yili, is_locked, lock_reason, durum_asama_id, yaklasik_maliyet)
           VALUES ('2026/1', 'Kaynak Alım', 'mal', 2026, 1, 'İmzalı', 5, 12500)`
        )
        .run()
      const sourceId = Number(sourceInfo.lastInsertRowid)

      db.prepare(
        `INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, birim, miktar, kdv_orani, tipi)
         VALUES (?, 'A4 Kağıt', 'Koli', 10, 20, 'Mal'), (?, 'Toner', 'Adet', 4, 20, 'Mal')`
      ).run(sourceId, sourceId)

      const firmId = Number(
        db.prepare(`INSERT INTO TANIM_Firma (unvan) VALUES ('Alfa Ltd.')`).run().lastInsertRowid
      )
      db.prepare(
        `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_toplami_kurus, teklif_durumu)
         VALUES (?, ?, 'Alfa Ltd.', 500000, 'Kazandı')`
      ).run(sourceId, firmId)

      const personelId = Number(
        db
          .prepare(`INSERT INTO TANIM_Personel (ad_soyad, unvan) VALUES ('Ahmet Yılmaz', 'Mühendis')`)
          .run().lastInsertRowid
      )
      db.prepare(
        `INSERT INTO DATA_TeminKomisyon (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol)
         VALUES (?, 1, ?, 'Ahmet Yılmaz', 'Mühendis', 'Başkan', 'Başkan')`
      ).run(sourceId, personelId)

      const res = await useCase.execute({
        sourceDossierId: sourceId,
        options: {
          cloneItems: true,
          cloneFirms: true,
          cloneCommissions: true
        }
      })

      expect(res.success).toBe(true)
      if (!res.success) return

      expect(res.data.success).toBe(true)
      expect(res.data.newId).toBeGreaterThan(sourceId)
      expect(res.data.clonedItemCount).toBe(2)
      expect(res.data.clonedFirmCount).toBe(1)
      expect(res.data.clonedCommissionCount).toBe(1)

      // Ana INSERT dahil tüm yazımlar tek transaction içinde yapılmalı, transaction dışı execute olmamalı
      expect(txSpy).toHaveBeenCalledTimes(1)
      expect(execSpy).not.toHaveBeenCalled()
      expect(txSpy.mock.calls[0][0]).toHaveLength(1 + 2 + 1 + 1)

      const clonedRow = db
        .prepare('SELECT * FROM DATA_TeminDosyasi WHERE id = ?')
        .get(res.data.newId) as Record<string, any>
      expect(clonedRow.temin_no).toBe('2026/2')
      expect(clonedRow.is_locked).toBe(0)
      expect(clonedRow.lock_reason).toBeNull()
      expect(clonedRow.durum_asama_id).toBe(1)
      expect(clonedRow.yaklasik_maliyet).toBe(0)

      const clonedItems = db
        .prepare('SELECT * FROM DATA_TeminKalem WHERE temin_dosya_id = ?')
        .all(res.data.newId) as Array<Record<string, any>>
      const clonedFirms = db
        .prepare('SELECT * FROM DATA_TeminFirma WHERE temin_dosya_id = ?')
        .all(res.data.newId) as Array<Record<string, any>>
      const clonedComms = db
        .prepare('SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?')
        .all(res.data.newId) as Array<Record<string, any>>

      expect(clonedItems).toHaveLength(2)
      expect(clonedFirms).toHaveLength(1)
      expect(clonedFirms[0].teklif_durumu).toBe('Davet Edildi')
      expect(clonedFirms[0].teklif_toplami_kurus).toBeNull()
      expect(clonedComms).toHaveLength(1)
      expect(clonedComms[0].kaynak).toBe('klon')

      // Tüm klonlanan alt kayıtlar kaynak kayıtlardan farklı yeni ID almalı
      const srcItemIds = (
        db.prepare('SELECT id FROM DATA_TeminKalem WHERE temin_dosya_id = ?').all(sourceId) as Array<{ id: number }>
      ).map((r) => r.id)
      const srcFirmIds = (
        db.prepare('SELECT id FROM DATA_TeminFirma WHERE temin_dosya_id = ?').all(sourceId) as Array<{ id: number }>
      ).map((r) => r.id)
      const srcCommIds = (
        db.prepare('SELECT id FROM DATA_TeminKomisyon WHERE temin_dosya_id = ?').all(sourceId) as Array<{ id: number }>
      ).map((r) => r.id)

      expect(clonedItems.map((r) => r.id).some((id) => srcItemIds.includes(id))).toBe(false)
      expect(clonedFirms.map((r) => r.id).some((id) => srcFirmIds.includes(id))).toBe(false)
      expect(clonedComms.map((r) => r.id).some((id) => srcCommIds.includes(id))).toBe(false)

      db.close()
    })

    it('eski dosyadan klonlamada fatura, snapshot ve seçilmeyen alt kapsamlar yeni dosyaya taşınmaz', async () => {
      const db = createWorkspaceDb(true)
      const executor = new BetterSqliteExecutor(db as never)
      const repo = new SqliteDossierCloneRepository(executor)

      db.exec(`
        CREATE TABLE IF NOT EXISTS DATA_Fatura (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          temin_dosya_id INTEGER NOT NULL,
          fatura_no_orijinal TEXT,
          genel_toplam REAL
        );
      `)

      const sourceId = Number(
        db
          .prepare(
            `INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, butce_yili, starred_docs, sablon_tercihleri, status, durum_asama_id)
             VALUES ('2026/20', 'Eski Dosya', 'mal', 2026, '["harcama"]', '{"a":1}', 'tamamlandi', 5)`
          )
          .run().lastInsertRowid
      )

      db.prepare(
        `INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, birim, miktar) VALUES (?, 'Eski Kalem', 'Adet', 5)`
      ).run(sourceId)
      db.prepare(
        `INSERT INTO DATA_Fatura (temin_dosya_id, fatura_no_orijinal, genel_toplam) VALUES (?, 'GIB2026000000001', 15000)`
      ).run(sourceId)
      db.prepare(
        `INSERT INTO DATA_TeminBelgeSnapshot (dosya_id, document_id, sablon_kodu, veri_json) VALUES (?, ?, ?, ?)`
      ).run(sourceId, 'doc_old_1', 'harcama-talimati', '{}')

      const res = await repo.cloneDossier({
        sourceDossierId: sourceId,
        options: {
          cloneItems: false,
          cloneFirms: false,
          cloneCommissions: false
        }
      })

      expect(res.success).toBe(true)
      if (!res.success) return

      const newId = res.data.newId!
      expect(newId).not.toBe(sourceId)

      const clonedDosya = db
        .prepare('SELECT * FROM DATA_TeminDosyasi WHERE id = ?')
        .get(newId) as Record<string, any>
      expect(clonedDosya.status).toBe('devam_ediyor')
      expect(clonedDosya.durum_asama_id).toBe(1)
      expect(clonedDosya.starred_docs).toBeNull()
      expect(clonedDosya.sablon_tercihleri).toBeNull()

      const newItems = db.prepare('SELECT COUNT(*) as c FROM DATA_TeminKalem WHERE temin_dosya_id = ?').get(newId) as { c: number }
      const newInvoices = db.prepare('SELECT COUNT(*) as c FROM DATA_Fatura WHERE temin_dosya_id = ?').get(newId) as { c: number }
      const newSnapshots = db.prepare('SELECT COUNT(*) as c FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ?').get(newId) as { c: number }

      expect(newItems.c).toBe(0)
      expect(newInvoices.c).toBe(0)
      expect(newSnapshots.c).toBe(0)

      // Kaynak dosyanın kendi kayıtları bozulmadan durmalı
      const oldInvoices = db.prepare('SELECT COUNT(*) as c FROM DATA_Fatura WHERE temin_dosya_id = ?').get(sourceId) as { c: number }
      const oldSnapshots = db.prepare('SELECT COUNT(*) as c FROM DATA_TeminBelgeSnapshot WHERE dosya_id = ?').get(sourceId) as { c: number }
      expect(oldInvoices.c).toBe(1)
      expect(oldSnapshots.c).toBe(1)

      db.close()
    })

    it('alt kayıt eklenirken hata oluştuğunda ana dosya ve önceki alt kayıtlar tamamen ROLLBACK edilir', async () => {
      const db = createWorkspaceDb(true)
      const executor = new BetterSqliteExecutor(db as never)
      const repo = new SqliteDossierCloneRepository(executor)

      const sourceId = Number(
        db
          .prepare(
            `INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, butce_yili) VALUES ('2026/10', 'Rollback Test', 'mal', 2026)`
          )
          .run().lastInsertRowid
      )
      db.prepare(
        `INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, birim, miktar) VALUES (?, 'Kalem 1', 'Adet', 2)`
      ).run(sourceId)
      const firmId = Number(
        db.prepare(`INSERT INTO TANIM_Firma (unvan) VALUES ('Beta Ltd.')`).run().lastInsertRowid
      )
      db.prepare(
        `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan) VALUES (?, ?, 'Beta Ltd.')`
      ).run(sourceId, firmId)

      // Kalem eklendikten sonra Firma eklenirken DB düzeyinde hata simülasyonu (TRIGGER ABORT)
      db.exec(`
        CREATE TRIGGER trg_fail_firm_clone
        BEFORE INSERT ON DATA_TeminFirma
        WHEN NEW.temin_dosya_id != ${sourceId}
        BEGIN
          SELECT RAISE(ABORT, 'Simüle edilmiş firma klonlama kısıt hatası');
        END;
      `)

      const res = await repo.cloneDossier({
        sourceDossierId: sourceId,
        options: {
          cloneItems: true,
          cloneFirms: true,
          cloneCommissions: false
        }
      })

      expect(res.success).toBe(false)
      if (!res.success) {
        expect(res.error.message).toContain('Simüle edilmiş firma klonlama kısıt hatası')
      }

      // Hem ana DATA_TeminDosyasi satırı hem de ara DATA_TeminKalem satırı rollback edilmiş olmalı
      const dosyaCount = (
        db.prepare('SELECT COUNT(*) as c FROM DATA_TeminDosyasi').get() as { c: number }
      ).c
      const kalemCount = (
        db.prepare('SELECT COUNT(*) as c FROM DATA_TeminKalem').get() as { c: number }
      ).c
      const firmaCount = (
        db.prepare('SELECT COUNT(*) as c FROM DATA_TeminFirma').get() as { c: number }
      ).c

      expect(dosyaCount).toBe(1)
      expect(kalemCount).toBe(1)
      expect(firmaCount).toBe(1)

      db.close()
    })

    it('CloneDossier.ts içindeki fallback cloneDossierWithDb adaptörü geriye dönük sözleşmeyi korur', async () => {
      const db = createWorkspaceDb(true)
      const sourceId = Number(
        db
          .prepare(
            `INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, butce_yili) VALUES ('2026/20', 'Fallback Kaynak', 'mal', 2026)`
          )
          .run().lastInsertRowid
      )
      db.prepare(
        `INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, birim, miktar) VALUES (?, 'Kalem A', 'Adet', 3)`
      ).run(sourceId)

      const fallbackDb: DossierDbExecutor = {
        query: async <T = any>(sql: string, params: any[] = []) => ({
          success: true,
          data: db.prepare(sql).all(...params) as T[]
        }),
        run: async (sql, params = []) => {
          db.prepare(sql).run(...params)
          return { success: true }
        }
      }

      const addDosyaFn = async (payload: Record<string, any>) => {
        const cols = Object.keys(payload).filter((k) =>
          (db.prepare('PRAGMA table_info(DATA_TeminDosyasi)').all() as Array<{ name: string }>).some(
            (c) => c.name === k
          )
        )
        const info = db
          .prepare(`INSERT INTO DATA_TeminDosyasi (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`)
          .run(...cols.map((c) => payload[c]))
        return { lastInsertRowid: Number(info.lastInsertRowid) }
      }

      const result = await cloneDossierWithDb(
        { id: sourceId, konu: 'Fallback Kaynak', tur: 'mal' },
        [],
        addDosyaFn,
        { cloneItems: true, cloneFirms: false, cloneCommissions: false },
        fallbackDb
      )

      expect(result.success).toBe(true)
      expect(result.nextTeminNo).toBe('2026/21')
      expect(result.clonedItemCount).toBe(1)

      db.close()
    })
  })
})
