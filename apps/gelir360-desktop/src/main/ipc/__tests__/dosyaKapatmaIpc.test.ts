// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import {
  createProcurementIpcClient,
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import { initializeDatabase } from '../../database/index'
import type { MainDb, WorkspaceLike } from '../../infrastructure/MainSqlExecutor'
import { registerProcurementIpc } from '../procurement.ipc'

interface InMemoryIpc {
  ipc: IpcMainLike
  invoke: (channel: string, ...args: unknown[]) => Promise<any>
}

function createInMemoryIpc(): InMemoryIpc {
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => unknown>()
  const ipc: IpcMainLike = {
    handle(channel, handler) {
      handlers.set(channel, handler)
    },
    removeHandler(channel) {
      handlers.delete(channel)
    }
  }
  return {
    ipc,
    invoke: async (channel, ...args) => {
      const fn = handlers.get(channel)
      if (!fn) {
        throw new Error(`No IPC handler registered for channel: ${channel}`)
      }
      return await fn({ sender: {} }, ...args)
    }
  }
}

describe('DosyaKapatma IPC Handler (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = OFF')
    initializeDatabase(db, 'Test Belediyesi', '1.0.0-test', 'temin360')

    const workspace: WorkspaceLike = {
      getDb: () => db as unknown as MainDb,
      recordMutation: () => {},
      isDirty: () => false,
      save: () => {}
    }

    bridge = createInMemoryIpc()
    registerProcurementIpc({
      ipc: bridge.ipc,
      workspace,
      skipSenderGuard: true
    })
  })

  afterEach(() => {
    db.close()
  })

  it('registers canonical procurement:closing:* channels and returns empty list on empty DB', async () => {
    expect(IPC_PROCUREMENT_CHANNELS.CLOSING_LIST_DOSSIERS).toBe('procurement:closing:list-dossiers')
    expect(IPC_PROCUREMENT_CHANNELS.CLOSING_SET_LOCK).toBe('procurement:closing:set-lock')
    expect(IPC_PROCUREMENT_CHANNELS.CLOSING_CLOSE).toBe('procurement:closing:close')
    expect(IPC_PROCUREMENT_CHANNELS.CLOSING_UPDATE_EKAP).toBe('procurement:closing:update-ekap')

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.listClosingDossiers()
    expect(res.success).toBe(true)
    if (res.success) {
      expect(Array.isArray(res.data)).toBe(true)
      expect(res.data).toHaveLength(0)
    }
  })

  it('lists active dossiers with ready_count and excludes deleted rows', async () => {
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, status, is_deleted)
       VALUES (1, '2026/1', 'Kırtasiye', 'mal', 'devam_ediyor', 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, status, is_deleted)
       VALUES (2, '2026/2', 'Silinmiş', 'mal', 'devam_ediyor', 1)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (document_id, dosya_id, sablon_kodu, veri_json, is_deleted)
       VALUES ('snap-1', 1, 'onay_belgesi', '{}', 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminBelgeSnapshot (document_id, dosya_id, sablon_kodu, veri_json, is_deleted)
       VALUES ('snap-2', 1, 'eski_belge', '{}', 1)`
    ).run()

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.listClosingDossiers()
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data).toHaveLength(1)
      expect(res.data[0].id).toBe(1)
      expect(res.data[0].ready_count).toBe(1)
    }
  })

  it('closes, locks, unlocks, and updates EKAP info transactionally', async () => {
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, status, is_locked, dosya_kapali_mi, is_deleted)
       VALUES (10, '2026/10', 'Temizlik Alımı', 'hizmet', 'devam_ediyor', 0, 0, 0)`
    ).run()

    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    const closeRes = await client.closeClosingDossier({ id: 10 })
    expect(closeRes.success).toBe(true)
    const afterClose = db
      .prepare('SELECT status, dosya_kapali_mi FROM DATA_TeminDosyasi WHERE id = 10')
      .get() as { status: string; dosya_kapali_mi: number }
    expect(afterClose.status).toBe('kapandi')
    expect(afterClose.dosya_kapali_mi).toBe(1)

    const lockRes = await client.setClosingDossierLock({
      id: 10,
      isLocked: 1,
      lockReason: '  Aylık kapanış  '
    })
    expect(lockRes.success).toBe(true)
    const afterLock = db
      .prepare('SELECT is_locked, lock_reason FROM DATA_TeminDosyasi WHERE id = 10')
      .get() as { is_locked: number; lock_reason: string | null }
    expect(afterLock.is_locked).toBe(1)
    expect(afterLock.lock_reason).toBe('Aylık kapanış')

    const unlockRes = await client.setClosingDossierLock({
      id: 10,
      isLocked: 0,
      lockReason: null
    })
    expect(unlockRes.success).toBe(true)
    const afterUnlock = db
      .prepare('SELECT is_locked, lock_reason FROM DATA_TeminDosyasi WHERE id = 10')
      .get() as { is_locked: number; lock_reason: string | null }
    expect(afterUnlock.is_locked).toBe(0)
    expect(afterUnlock.lock_reason).toBeNull()

    const ekapRes = await client.updateClosingDossierEkap({
      id: 10,
      ekapNo: '  2026/DT-999  ',
      isEkapSent: 1
    })
    expect(ekapRes.success).toBe(true)
    const afterEkap = db
      .prepare('SELECT ekap_no, is_ekap_sent FROM DATA_TeminDosyasi WHERE id = 10')
      .get() as { ekap_no: string | null; is_ekap_sent: number }
    expect(afterEkap.ekap_no).toBe('2026/DT-999')
    expect(afterEkap.is_ekap_sent).toBe(1)
  })

  it('rejects invalid or missing dossier IDs', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    const invalidClose = await client.closeClosingDossier({ id: 0 })
    expect(invalidClose.success).toBe(false)

    const missingLock = await client.setClosingDossierLock({
      id: 9999,
      isLocked: 1,
      lockReason: 'Test'
    })
    expect(missingLock.success).toBe(false)

    const missingEkap = await client.updateClosingDossierEkap({
      id: 9999,
      ekapNo: 'DT-1',
      isEkapSent: 1
    })
    expect(missingEkap.success).toBe(false)
  })

  it('normalizes bare numeric temin_no values using dossier year', async () => {
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, temin_tarihi, status, is_deleted)
       VALUES (20, '42', 'Yıl Eksik 2026', 'mal', '2026-09-17', 'devam_ediyor', 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, temin_tarihi, status, is_deleted)
       VALUES (21, '10', 'Yıl Eksik 2025', 'mal', '2025-11-24', 'kapandi', 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, tur, temin_tarihi, status, is_deleted)
       VALUES (22, '2026/50', 'Zaten Doğru', 'mal', '2026-10-13', 'devam_ediyor', 0)`
    ).run()

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.normalizeClosingTeminNos()
    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data.updatedCount).toBe(2)
    }

    const rows = db
      .prepare('SELECT id, temin_no FROM DATA_TeminDosyasi WHERE id IN (20, 21, 22) ORDER BY id')
      .all() as Array<{ id: number; temin_no: string }>
    expect(rows).toEqual([
      { id: 20, temin_no: '2026/42' },
      { id: 21, temin_no: '2025/10' },
      { id: 22, temin_no: '2026/50' }
    ])
  })
})
