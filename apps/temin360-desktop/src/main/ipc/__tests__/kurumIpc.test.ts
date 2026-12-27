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

describe('Kurum IPC Handler (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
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

  it('registers canonical procurement:kurum:* channels and reads seeded kurum', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const getRes = await client.getKurum(1)
    const listRes = await client.listKurumlar()

    expect(IPC_PROCUREMENT_CHANNELS.KURUM_GET).toBe('procurement:kurum:get')
    expect(getRes.success).toBe(true)
    expect(listRes.success).toBe(true)
    if (getRes.success) {
      expect(getRes.data).toBeTruthy()
      expect(getRes.data?.id).toBe(1)
    }
    if (listRes.success) {
      expect(listRes.data.length).toBeGreaterThanOrEqual(1)
    }
  })

  it('saves, creates, and soft-deletes kurum profiles with safety guards', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    // Save existing
    const saveRes = await client.saveKurum(1, {
      kurum_adi: 'Güncel Belediye',
      detsis_kodu: '87654321'
    })
    expect(saveRes.success).toBe(true)
    const afterSave = await client.getKurum(1)
    expect(afterSave.success && afterSave.data?.kurum_adi).toBe('Güncel Belediye')
    expect(afterSave.success && afterSave.data?.detsis_kodu).toBe('87654321')

    // Create second profile
    const createRes = await client.createKurum({ kurum_adi: 'İkinci Kurum Profili' })
    expect(createRes.success).toBe(true)
    if (!createRes.success) return
    const secondId = createRes.data.id
    expect(secondId).toBeGreaterThan(1)

    // Guard: active profile cannot be deleted
    const delActive = await client.deleteKurum(secondId, secondId)
    expect(delActive.success).toBe(false)

    // Delete inactive second profile
    const delSecond = await client.deleteKurum(secondId, 1)
    expect(delSecond.success).toBe(true)

    // Guard: last remaining profile cannot be deleted
    const delLast = await client.deleteKurum(1, 999)
    expect(delLast.success).toBe(false)
  })
})
