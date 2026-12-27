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

describe('Calendar Dossiers IPC Handler (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    initializeDatabase(db, 'Takvim Test Kurumu', '1.0.0-test', 'temin360')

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

  it('returns empty array when no dossiers exist', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.listCalendarDossiers(500)

    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data).toEqual([])
    }
  })

  it('returns active dossiers ordered by id desc, excludes deleted, and honors limit', async () => {
    const insertDosya = db.prepare(`
      INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, temin_tarihi, is_deleted)
      VALUES (?, ?, ?, ?, ?)
    `)
    const d1 = Number(
      insertDosya.run('DT-2026-001', 'Kırtasiye', 'mal', '2026-01-10', 0).lastInsertRowid
    )
    const d2 = Number(
      insertDosya.run('DT-2026-002', 'Yazılım', 'hizmet', '2026-02-15', 0).lastInsertRowid
    )
    const d3 = Number(
      insertDosya.run('DT-2026-003', 'Donanım', 'mal', '2026-03-01', 0).lastInsertRowid
    )
    insertDosya.run('DT-2026-004', 'Silinmiş', 'mal', '2026-03-05', 1)

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const allRes = await client.listCalendarDossiers(500)
    expect(allRes.success).toBe(true)
    if (!allRes.success) return
    expect(allRes.data.map((r) => r.id)).toEqual([d3, d2, d1])

    const limitedRes = await client.listCalendarDossiers(2)
    expect(limitedRes.success).toBe(true)
    if (!limitedRes.success) return
    expect(limitedRes.data.map((r) => r.id)).toEqual([d3, d2])
  })

  it('registers the canonical procurement:calendar:list-dossiers channel', async () => {
    const raw = await bridge.invoke(IPC_PROCUREMENT_CHANNELS.LIST_CALENDAR_DOSSIERS, { limit: 10 })
    expect(raw.success).toBe(true)
    expect(Array.isArray(raw.data)).toBe(true)
  })
})
