// @vitest-environment node
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest'
import Database from 'better-sqlite3'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import AdmZip from 'adm-zip'
import {
  BetterSqliteExecutor,
  SqliteProcurementFileRepository,
  ProcurementFileService,
  SqliteDossierCloneRepository
} from '@temin360/direct-procurement-core'
import { initializeDatabase } from '../database/index'
import { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

const { ipcHandlers, dialogMock, workspaceState } = vi.hoisted(() => ({
  ipcHandlers: new Map<string, (event: unknown, ...args: unknown[]) => Promise<any> | any>(),
  dialogMock: {
    showSaveDialog: vi.fn()
  },
  workspaceState: {
    db: null as Database.Database | null,
    filePath: '' as string,
    recordMutation: vi.fn(),
    save: vi.fn()
  }
}))

vi.mock('electron', () => ({
  ipcMain: {
    handle: vi.fn((channel: string, handler: (...args: any[]) => any) => {
      ipcHandlers.set(channel, handler)
    })
  },
  dialog: dialogMock,
  app: {
    getPath: vi.fn(() => os.tmpdir())
  }
}))

vi.mock('../database/workspace', () => ({
  workspaceManager: {
    getDb: () => workspaceState.db,
    getCurrentFilePath: () => workspaceState.filePath,
    getMeta: () => ({ app: 'Temin 360', schema_version: 54 }),
    recordMutation: (...args: unknown[]) => workspaceState.recordMutation(...args),
    save: () => workspaceState.save()
  }
}))

import { registerArchiveHandlers } from '../archive'

describe('Arşiv / Yıl Kapatma ve MainSqlExecutor Bütünlüğü', () => {
  let templateBuffer: Buffer
  let tmpDir: string
  let db: Database.Database

  beforeAll(() => {
    const seedDb = new Database(':memory:')
    seedDb.pragma('foreign_keys = ON')
    initializeDatabase(seedDb, 'Arşiv Test Belediyesi', '1.0.0-rc.95', 'temin360-desktop')
    seedDb.exec(`ALTER TABLE DATA_TeminDosyasi ADD COLUMN durum TEXT DEFAULT 'Tamamlandı'`)
    // archive.ts get-year-summary queries COALESCE(sozlesme_bedeli, 0)
    const cols = seedDb.prepare('PRAGMA table_info(DATA_TeminDosyasi)').all() as Array<{ name: string }>
    if (!cols.some((c) => c.name === 'sozlesme_bedeli')) {
      seedDb.exec(`ALTER TABLE DATA_TeminDosyasi ADD COLUMN sozlesme_bedeli REAL DEFAULT 0`)
    }
    templateBuffer = seedDb.serialize()
    seedDb.close()
  })

  beforeEach(() => {
    ipcHandlers.clear()
    workspaceState.recordMutation.mockReset()
    workspaceState.save.mockReset()
    dialogMock.showSaveDialog.mockReset()

    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'temin-wp12-'))
    const workspaceFile = path.join(tmpDir, 'test.temin')
    db = new Database(templateBuffer)
    db.pragma('foreign_keys = ON')

    workspaceState.db = db
    workspaceState.filePath = workspaceFile
    registerArchiveHandlers()
  })

  afterEach(() => {
    db.close()
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('KlasorVeKapaklar kapatma/açma ile archive.ts özet ve arşivleme filtreleri birebir uyumludur', async () => {
    const repo = new SqliteProcurementFileRepository(new BetterSqliteExecutor(db as never))
    const service = new ProcurementFileService(repo)

    const dClosedViaUi = await service.createFile({
      procurementNumber: '2026/1',
      subject: 'Klasörden Kapatılan',
      procurementType: 'mal',
      budgetYear: 2026
    })
    const dStillActive = await service.createFile({
      procurementNumber: '2026/2',
      subject: 'Hala Aktif (Default durum=Tamamlandı)',
      procurementType: 'mal',
      budgetYear: 2026
    })
    expect(dClosedViaUi.success && dStillActive.success).toBe(true)
    if (!dClosedViaUi.success || !dStillActive.success) return

    // Kullanıcı KlasorVeKapaklar'dan ilk dosyayı kapatır
    await service.updateFile(dClosedViaUi.data.id, {
      isClosed: true,
      status: 'tamamlandi'
    })

    const getSummary = ipcHandlers.get('db:get-year-summary')!
    const summaryRes1 = await getSummary({}, 2026)
    expect(summaryRes1.success, `summaryRes1 error: ${summaryRes1.message}`).toBe(true)
    expect(summaryRes1.summary.totalCount).toBe(2)
    expect(summaryRes1.summary.completedCount).toBe(1)
    expect(summaryRes1.summary.activeCount).toBe(1)

    // Yalnızca tamamlanmış/kapanmışları arşivle -> sadece Klasörden Kapatılan seçilmeli
    const archiveOut = path.join(tmpDir, 'export-2026.tmn360')
    dialogMock.showSaveDialog.mockResolvedValue({ canceled: false, filePath: archiveOut })
    const archiveHandler = ipcHandlers.get('db:archive-old-records')!
    const archiveRes1 = await archiveHandler({}, { year: 2026, deleteFromMain: false, onlyCompleted: true })
    expect(archiveRes1.success).toBe(true)
    expect(archiveRes1.count).toBe(1)
    expect(fs.existsSync(archiveOut)).toBe(true)

    const zip = new AdmZip(archiveOut)
    expect(zip.getEntry('meta.json')).not.toBeNull()

    // Klasörden tekrar açılınca activeCount 2 olmalı
    await service.updateFile(dClosedViaUi.data.id, {
      isClosed: false,
      status: 'devam_ediyor'
    })
    const summaryRes2 = await getSummary({}, 2026)
    expect(summaryRes2.summary.completedCount).toBe(0)
    expect(summaryRes2.summary.activeCount).toBe(2)
  }, 15000)

  it('db:close-year-records yılı kapatınca dosya_kapali_mi, durum ve status alanlarını günceller; openFile isClosed=true görür', async () => {
    const repo = new SqliteProcurementFileRepository(new BetterSqliteExecutor(db as never))
    const created = await repo.create({
      procurementNumber: '2025/10',
      subject: 'Yıl Sonu Kapatılacak Dosya',
      procurementType: 'hizmet',
      status: 'in_progress' as any,
      budgetYear: 2025
    } as any)
    expect(created.success).toBe(true)
    if (!created.success) return

    const closeYearHandler = ipcHandlers.get('db:close-year-records')!
    const closeRes = await closeYearHandler({}, 2025)
    expect(closeRes.success, `closeRes error: ${closeRes.message}`).toBe(true)
    expect(closeRes.count).toBe(1)

    const row = db
      .prepare('SELECT durum, dosya_kapali_mi, status FROM DATA_TeminDosyasi WHERE id = ?')
      .get(created.data.id) as { durum: string; dosya_kapali_mi: number; status: string }
    expect(row).toEqual({
      durum: 'KAPANDI',
      dosya_kapali_mi: 1,
      status: 'tamamlandi'
    })

    const opened = await repo.getById(created.data.id)
    expect(opened.success).toBe(true)
    if (opened.success) {
      expect(opened.data.isClosed).toBe(true)
    }
  })

  it('MainSqlExecutor ile klonlama alt kayıtta hata alırsa ROLLBACK edilir ve recordMutation kirlenmez', async () => {
    const executor = new MainSqlExecutor({
      getDb: () => db as any,
      recordMutation: (...args) => workspaceState.recordMutation(...args),
      isDirty: () => false,
      save: () => workspaceState.save()
    })
    const cloneRepo = new SqliteDossierCloneRepository(executor)

    const sourceId = Number(
      db
        .prepare(
          `INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, butce_yili) VALUES ('2026/77', 'MainExec Kaynak', 'mal', 2026)`
        )
        .run().lastInsertRowid
    )
    db.prepare(
      `INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, birim, miktar) VALUES (?, 'Klavye', 'Adet', 5)`
    ).run(sourceId)

    // DATA_TeminKalem klonunu kasıtlı olarak reddeden trigger
    db.exec(`
      CREATE TRIGGER trg_abort_clone_item
      BEFORE INSERT ON DATA_TeminKalem
      WHEN NEW.temin_dosya_id != ${sourceId}
      BEGIN
        SELECT RAISE(ABORT, 'MainSqlExecutor klonlama hatası');
      END;
    `)

    const cloneRes = await cloneRepo.cloneDossier({
      sourceDossierId: sourceId,
      options: { cloneItems: true, cloneFirms: false, cloneCommissions: false }
    })

    expect(cloneRes.success).toBe(false)
    expect(
      (db.prepare('SELECT COUNT(*) as c FROM DATA_TeminDosyasi').get() as { c: number }).c
    ).toBe(1)
    expect(
      (db.prepare('SELECT COUNT(*) as c FROM DATA_TeminKalem').get() as { c: number }).c
    ).toBe(1)
    // Rollback sonrası recordMutation asla tetiklenmemeli
    expect(workspaceState.recordMutation).not.toHaveBeenCalled()
    expect(workspaceState.save).not.toHaveBeenCalled()
  })
})
