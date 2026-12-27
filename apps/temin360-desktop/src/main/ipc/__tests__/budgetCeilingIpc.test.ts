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

describe('Budget Ceiling IPC Handler (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    initializeDatabase(db, 'Araçlar Test Kurumu', '1.0.0-test', 'temin360')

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

  it('returns empty array when no procurement files exist', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.getBudgetCeilingSummary()

    expect(res.success).toBe(true)
    if (res.success) {
      expect(res.data).toEqual([])
    }
  })

  it('returns active procurement files in descending id order and excludes deleted rows', async () => {
    const insertDosya = db.prepare(`
      INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, temin_tarihi, kullanilabilir_odenek, yaklasik_maliyet, is_deleted)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    const d1 = Number(
      insertDosya.run('DT-2026-001', 'Kırtasiye Alımı', 'mal', '2026-01-10', '2000000', 13050.75, 0).lastInsertRowid
    )
    const d2 = Number(
      insertDosya.run('DT-2026-002', 'Donanım Alımı', 'mal', '2026-02-15', '10000000', 150000.5, 0).lastInsertRowid
    )
    const d3 = Number(
      insertDosya.run('DT-2026-003', 'Bakım Hizmeti', 'hizmet', '2026-03-01', null, 0, 0).lastInsertRowid
    )
    // Silinmiş dosya sonuçlara dahil edilmemeli
    insertDosya.run('DT-2026-004', 'Silinmiş Dosya', 'mal', '2026-03-05', '500000', 99999, 1)

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const res = await client.getBudgetCeilingSummary()

    expect(res.success).toBe(true)
    if (!res.success) return

    expect(res.data).toHaveLength(3)
    expect(res.data.map((r) => r.id)).toEqual([d3, d2, d1])

    const row3 = res.data.find((r) => r.id === d3)!
    expect(row3.ad).toBe('Bakım Hizmeti')
    expect(row3.toplam_tutar).toBe(0)
    expect(row3.kullanilabilir_odenek).toBeNull()

    const row2 = res.data.find((r) => r.id === d2)!
    expect(row2.ad).toBe('Donanım Alımı')
    expect(row2.dosya_no).toBe('DT-2026-002')
    expect(row2.toplam_tutar).toBeCloseTo(150000.5, 2)
    expect(row2.kullanilabilir_odenek).toBe('10000000')

    const row1 = res.data.find((r) => r.id === d1)!
    expect(row1.ad).toBe('Kırtasiye Alımı')
    expect(row1.toplam_tutar).toBeCloseTo(13050.75, 2)
  })

  it('registers the canonical procurement:budget-ceiling:summary channel', async () => {
    const raw = await bridge.invoke(IPC_PROCUREMENT_CHANNELS.GET_BUDGET_CEILING_SUMMARY)
    expect(raw.success).toBe(true)
    expect(Array.isArray(raw.data)).toBe(true)
  })
})
