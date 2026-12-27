// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Database from 'better-sqlite3'
import {
  createProcurementIpcClient,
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

describe('İhtiyaç Raporu IPC Handlers (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    initializeDatabase(db, 'İhtiyaç Test Kurumu', '1.0.0-test', 'temin360')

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

  it('creates, lists, updates, duplicates, saves snapshot, and deletes an ihtiyaç raporu', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    const nextNoRes = await client.getNextIhtiyacRaporuNo(2026)
    expect(nextNoRes.success).toBe(true)
    if (!nextNoRes.success) return
    expect(nextNoRes.data).toBe('IR-2026/001')

    const createRes = await client.createIhtiyacRaporu({
      rapor: {
        rapor_no: 'IR-2026/001',
        baslik: 'Kırtasiye İhtiyacı',
        gerekce: 'Yıllık ofis ihtiyacı',
        birim_adi: 'Bilgi İşlem'
      },
      kalemler: [
        {
          kalem_adi: 'A4 Kağıt',
          birim: 'Koli',
          miktar: 5,
          kdv_orani: 20,
          tahmini_birim_fiyat: 500
        }
      ]
    })
    expect(createRes, JSON.stringify(createRes)).toMatchObject({ success: true })
    if (!createRes.success) return
    const id = createRes.data
    expect(id).toBeGreaterThan(0)

    const listRes = await client.listIhtiyacRaporlari({ search: 'Kırtasiye' })
    expect(listRes, JSON.stringify(listRes)).toMatchObject({ success: true })
    if (!listRes.success) return
    expect(listRes.data).toHaveLength(1)
    expect(listRes.data[0].kalem_sayisi).toBe(1)

    const snapRes = await client.saveIhtiyacRaporuSnapshot({
      raporId: id,
      templateId: 'luzum_muzekkeresi',
      data: {
        dosyaKonusu: 'Güncellenmiş Kırtasiye',
        gerekce: 'Snapshot gerekçe'
      }
    })
    expect(snapRes.success).toBe(true)
    if (!snapRes.success) return
    expect(snapRes.data.rapor.baslik).toBe('Güncellenmiş Kırtasiye')

    const dupRes = await client.duplicateIhtiyacRaporu(id)
    expect(dupRes.success).toBe(true)
    if (!dupRes.success) return
    expect(dupRes.data).not.toBe(id)

    const delRes = await client.deleteIhtiyacRaporu(dupRes.data)
    expect(delRes.success).toBe(true)

    const afterDel = await client.getIhtiyacRaporuById(dupRes.data)
    expect(afterDel.success).toBe(true)
    if (afterDel.success) expect(afterDel.data).toBeNull()
  })

  it('links rapor to dosya atomically, skips duplicate items, and unlinks cleanly', async () => {
    const dosyaId = Number(
      db
        .prepare(
          'INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, is_deleted) VALUES (?, ?, ?, 0)'
        )
        .run('2026/55', 'Donanım Alımı', 'mal').lastInsertRowid
    )
    db.prepare(
      `INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani)
       VALUES (?, 1, 'Klavye', 'Mal', 'Adet', 2, 20)`
    ).run(dosyaId)

    const client = createProcurementIpcClient({ invoke: bridge.invoke })
    const createRes = await client.createIhtiyacRaporu({
      rapor: {
        rapor_no: 'IR-2026/010',
        baslik: 'Donanım Raporu',
        birim_adi: 'Bilgi İşlem'
      },
      kalemler: [
        { kalem_adi: 'Klavye', tipi: 'Mal', birim: 'Adet', miktar: 3, kdv_orani: 20 },
        { kalem_adi: 'Mouse', tipi: 'Mal', birim: 'Adet', miktar: 4, kdv_orani: 20 }
      ]
    })
    expect(createRes, JSON.stringify(createRes)).toMatchObject({ success: true })
    if (!createRes.success) return
    const raporId = createRes.data

    const linkRes = await client.linkIhtiyacRaporuToDosya({
      raporId,
      dosyaId,
      options: { copyItemsToDosya: true, transferMode: 'append_if_missing' }
    })
    expect(linkRes, JSON.stringify(linkRes)).toMatchObject({ success: true })
    if (!linkRes.success) return
    expect(linkRes.data.transferredCount).toBe(1)
    expect(linkRes.data.skippedCount).toBe(1)
    expect(linkRes.data.totalRaporKalemCount).toBe(2)

    const linkedRes = await client.getLinkedIhtiyacRaporuForDosya(dosyaId)
    expect(linkedRes.success).toBe(true)
    if (linkedRes.success) expect(linkedRes.data?.id).toBe(raporId)

    const unlinkRes = await client.unlinkIhtiyacRaporuFromDosya(raporId)
    expect(unlinkRes.success).toBe(true)

    const afterUnlink = await client.getLinkedIhtiyacRaporuForDosya(dosyaId)
    expect(afterUnlink.success).toBe(true)
    if (afterUnlink.success) expect(afterUnlink.data).toBeNull()
  })
})
