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

describe('Mali Yönetim IPC Handler (Real SQLite + In-Memory IPC)', () => {
  let db: Database.Database
  let bridge: InMemoryIpc
  let dosyaId: number

  beforeEach(() => {
    db = new Database(':memory:')
    db.pragma('foreign_keys = ON')
    initializeDatabase(db, 'Mali Yönetim Test Kurumu', '1.0.0-test', 'temin360')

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

    const info = db
      .prepare(
        `INSERT INTO DATA_TeminDosyasi (temin_no, konu, tur, yaklasik_maliyet, net_odenen, butce_kodu, status, durum_asama_id, butce_yili, sablon_tercihleri)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        '2026/DT-001',
        'Kırtasiye Malzemesi Alımı',
        'mal',
        25000,
        24000,
        '03.2.1.01',
        'tamamlandi',
        4,
        2026,
        JSON.stringify({})
      )
    dosyaId = Number(info.lastInsertRowid)
  })

  afterEach(() => {
    db.close()
  })

  it('loads overview bundle and dosya-fatura list', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    const overviewRes = await client.loadMaliYonetimOverview()
    expect(overviewRes.success).toBe(true)
    if (!overviewRes.success) throw new Error('overviewRes failed')
    expect(overviewRes.data.dosyalar.length).toBeGreaterThanOrEqual(1)
    expect(overviewRes.data.dosyalar.some((d) => d.temin_no === '2026/DT-001')).toBe(true)

    const listRes = await client.listMaliYonetimDosyaFaturalar(100)
    expect(listRes.success).toBe(true)
    if (!listRes.success) throw new Error('listRes failed')
    expect(listRes.data.dosyalar.some((d) => d.id === dosyaId)).toBe(true)
  })

  it('saves, rejects duplicate, toggles status, and deletes an invoice atomically', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    // 1. Save invoice
    const saveRes = await client.saveMaliYonetimFatura({
      dosyaId,
      invoice: {
        id: 'fat-1',
        faturaNo: 'GIB202600000001',
        faturaTarihi: '2026-03-10',
        firmaTutar: 12000,
        kdvOrani: 20,
        matrah: 10000,
        kdvTutari: 2000,
        damgaVergisi: 94.8,
        netOdenecek: 11905.2,
        durum: 'beklemede',
        kaynak: 'mali_giris'
      }
    })
    expect(saveRes.success).toBe(true)
    if (!saveRes.success) throw new Error('saveRes failed')
    expect(saveRes.data.saved).toBe(true)

    // 2. Reject duplicate invoice number with different id
    const dupRes = await client.saveMaliYonetimFatura({
      dosyaId,
      invoice: {
        id: 'fat-2',
        faturaNo: 'GIB202600000001',
        faturaTarihi: '2026-03-11',
        firmaTutar: 5000,
        durum: 'beklemede'
      }
    })
    expect(dupRes.success).toBe(true)
    if (!dupRes.success) throw new Error('dupRes failed')
    expect(dupRes.data.saved).toBe(false)
    expect(dupRes.data.duplicateError).toContain('GIB202600000001')

    // 3. Toggle status to odendi
    const toggleRes = await client.toggleMaliYonetimFaturaDurum({
      dosyaId,
      faturaId: 'fat-1',
      faturaNo: 'GIB202600000001',
      yeniDurum: 'odendi'
    })
    expect(toggleRes.success).toBe(true)

    const afterToggle = db
      .prepare('SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?')
      .get(dosyaId) as { sablon_tercihleri: string }
    const prefsAfterToggle = JSON.parse(afterToggle.sablon_tercihleri)
    expect(prefsAfterToggle.faturalar[0].durum).toBe('odendi')
    expect(prefsAfterToggle.kabulTutanaklari.length).toBe(1)

    // 4. Delete invoice -> cleans faturalar, kabulTutanaklari, top-level faturaNo, and records silinenFaturaNolari
    const delRes = await client.deleteMaliYonetimFatura({
      dosyaId,
      faturaId: 'fat-1',
      faturaNo: 'GIB202600000001'
    })
    expect(delRes.success).toBe(true)

    const afterDel = db
      .prepare('SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?')
      .get(dosyaId) as { sablon_tercihleri: string }
    const prefsAfterDel = JSON.parse(afterDel.sablon_tercihleri)
    expect(prefsAfterDel.faturalar).toHaveLength(0)
    expect(prefsAfterDel.kabulTutanaklari).toHaveLength(0)
    expect(prefsAfterDel.faturaNo).toBeUndefined()
    expect(prefsAfterDel.silinenFaturaNolari).toContain('gib202600000001')
  })

  it('toggles sozlesme flag and snapshot dosya lock', async () => {
    const client = createProcurementIpcClient({ invoke: bridge.invoke })

    const sozRes = await client.toggleMaliYonetimSozlesme({
      dosyaId,
      sozlesmeYapilacakMi: true
    })
    expect(sozRes.success).toBe(true)

    let row = db
      .prepare('SELECT sozlesme_yapilacak_mi, is_locked, lock_reason, sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?')
      .get(dosyaId) as {
      sozlesme_yapilacak_mi: number
      is_locked: number
      lock_reason: string | null
      sablon_tercihleri: string
    }
    expect(row.sozlesme_yapilacak_mi).toBe(1)

    // Lock with snapshot
    const lockRes = await client.toggleMaliYonetimDosyaLock({
      dosyaId,
      unlock: false,
      lockedByRole: 'mali_hizmetler',
      faturalar: [{ id: 'fat-1', firmaTutar: 1000, netOdenecek: 990 }]
    })
    expect(lockRes.success).toBe(true)

    row = db
      .prepare('SELECT sozlesme_yapilacak_mi, is_locked, lock_reason, sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?')
      .get(dosyaId) as typeof row
    expect(row.is_locked).toBe(1)
    expect(row.lock_reason).toContain('Mali Hizmetler Snapshot Kilidi')
    const lockedPrefs = JSON.parse(row.sablon_tercihleri)
    expect(lockedPrefs.faturaKilitSnapshot.faturaSayisi).toBe(1)
    expect(lockedPrefs.faturaKilitSnapshot.toplamBrut).toBe(1000)
    expect(lockedPrefs.faturaKilitSnapshot.toplamNet).toBe(990)

    // Unlock
    const unlockRes = await client.toggleMaliYonetimDosyaLock({
      dosyaId,
      unlock: true
    })
    expect(unlockRes, JSON.stringify(unlockRes)).toMatchObject({ success: true })

    row = db
      .prepare('SELECT sozlesme_yapilacak_mi, is_locked, lock_reason, sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?')
      .get(dosyaId) as typeof row
    expect(row.is_locked).toBe(0)
    expect(row.lock_reason).toBeNull()
  })
})
