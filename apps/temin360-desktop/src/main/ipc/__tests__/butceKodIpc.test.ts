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

describe('ButceKod IPC Handler (Real SQLite + In-Memory IPC)', () => {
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

  it('registers canonical procurement:butcekod:* channels and seeds 28 default records once', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    expect(IPC_PROCUREMENT_CHANNELS.BUTCEKOD_LIST).toBe('procurement:butcekod:list')
    expect(IPC_PROCUREMENT_CHANNELS.BUTCEKOD_CREATE).toBe('procurement:butcekod:create')
    expect(IPC_PROCUREMENT_CHANNELS.BUTCEKOD_UPDATE).toBe('procurement:butcekod:update')
    expect(IPC_PROCUREMENT_CHANNELS.BUTCEKOD_DELETE).toBe('procurement:butcekod:delete')

    const initialCount = (await client.listButceKodlar())
    expect(initialCount.success).toBe(true)
    if (!initialCount.success) return
    expect(initialCount.data.length).toBeGreaterThan(0)

    // Calling list again on non-empty DB must not duplicate rows
    const secondCheck = await client.listButceKodlar()
    expect(secondCheck.success).toBe(true)
    if (!secondCheck.success) return
    expect(secondCheck.data).toHaveLength(initialCount.data.length)

    // Clear table to verify empty-DB fallback seeding of 28 default records
    db.exec('DELETE FROM TANIM_ButceKod')
    const seededList = await client.listButceKodlar()
    expect(seededList.success).toBe(true)
    if (!seededList.success) return
    expect(seededList.data).toHaveLength(28)
    expect(seededList.data.some((r) => r.kod === '03.2.1.01')).toBe(true)
    expect(seededList.data.some((r) => r.kod === '06.5.1.01')).toBe(true)

    // Calling list again must not duplicate seeded rows
    const secondList = await client.listButceKodlar()
    expect(secondList.success).toBe(true)
    if (!secondList.success) return
    expect(secondList.data).toHaveLength(28)
  })

  it('supports create (with 4-level parse & duplicate guard), update, and delete', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const initialList = await client.listButceKodlar()
    expect(initialList.success).toBe(true)
    if (!initialList.success) return
    const baseCount = initialList.data.length

    // Create new 4-level code
    const createRes = await client.createButceKod({
      kod: '03.9.1.01',
      hesap_adi: 'Özel Test Gideri',
      butce_turu: 'Mal Alımı',
      aciklama: 'Test açıklaması',
      aktif_mi: 1
    })
    expect(createRes.success).toBe(true)
    if (!createRes.success) return
    const createdId = createRes.data.id
    expect(createdId).toBeGreaterThan(0)

    const listAfterCreate = await client.listButceKodlar()
    expect(listAfterCreate.success).toBe(true)
    if (!listAfterCreate.success) return
    const created = listAfterCreate.data.find((r) => r.id === createdId)
    expect(created).toBeDefined()
    expect(created?.duzey).toBe(4)
    expect(created?.duzey_1).toBe('03')
    expect(created?.duzey_2).toBe('03.9')
    expect(created?.duzey_3).toBe('03.9.1')
    expect(created?.duzey_4).toBe('03.9.1.01')
    expect(created?.hesap_kodu).toBe('03.9.1.01')

    // Duplicate kod guard
    const dupRes = await client.createButceKod({
      kod: '03.9.1.01',
      hesap_adi: 'Mükerrer Kayıt'
    })
    expect(dupRes.success).toBe(false)

    // Update
    const updateRes = await client.updateButceKod({
      id: createdId,
      kod: '03.9.1.02',
      hesap_kodu: '630.03.09.01.02',
      hesap_adi: 'Güncellenmiş Test Gideri',
      butce_turu: 'Hizmet Alımı',
      aciklama: 'Yeni açıklama',
      aktif_mi: 0
    })
    expect(updateRes.success).toBe(true)

    const listAfterUpdate = await client.listButceKodlar()
    expect(listAfterUpdate.success).toBe(true)
    if (!listAfterUpdate.success) return
    const updated = listAfterUpdate.data.find((r) => r.id === createdId)
    expect(updated?.kod).toBe('03.9.1.02')
    expect(updated?.hesap_kodu).toBe('630.03.09.01.02')
    expect(updated?.hesap_adi).toBe('Güncellenmiş Test Gideri')
    expect(updated?.butce_turu).toBe('Hizmet Alımı')
    expect(updated?.aktif_mi).toBe(0)

    // Delete
    const delRes = await client.deleteButceKod(createdId)
    expect(delRes.success).toBe(true)

    const listAfterDelete = await client.listButceKodlar()
    expect(listAfterDelete.success).toBe(true)
    if (!listAfterDelete.success) return
    expect(listAfterDelete.data.find((r) => r.id === createdId)).toBeUndefined()
    expect(listAfterDelete.data).toHaveLength(baseCount)
  })

  it('rejects empty kod or hesap_adi on create and update', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const badCreate = await client.createButceKod({ kod: '   ', hesap_adi: 'Ad Var' })
    expect(badCreate.success).toBe(false)

    const badUpdate = await client.updateButceKod({ id: 1, kod: '03.1', hesap_adi: '   ' })
    expect(badUpdate.success).toBe(false)
  })
})
