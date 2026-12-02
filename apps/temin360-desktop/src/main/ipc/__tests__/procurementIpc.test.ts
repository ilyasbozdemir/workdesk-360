// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import {
  createProcurementIpcClient,
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike,
  type IpcRendererLike
} from '@temin360/direct-procurement-core'
import type { MainDb, WorkspaceLike } from '../../infrastructure/MainSqlExecutor'
import { registerProcurementIpc } from '../procurement.ipc'

const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
type DatabaseSync = InstanceType<typeof DatabaseSync>

const TEST_SCHEMA = `
  CREATE TABLE DATA_TeminDosyasi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    konu TEXT,
    dosya_acilis_tarihi TEXT,
    ihale_tipi TEXT,
    firma_id INTEGER,
    is_deleted INTEGER DEFAULT 0,
    durum_asama_id INTEGER,
    is_locked INTEGER DEFAULT 0,
    lock_reason TEXT,
    sablon_tercihleri TEXT DEFAULT '{}'
  );
  CREATE TABLE DATA_TeminKalem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER,
    sira_no INTEGER,
    kalem_adi TEXT,
    miktar REAL,
    birim TEXT,
    kdv_orani REAL
  );
  CREATE TABLE DATA_TeminFirma (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER,
    firma_id INTEGER,
    unvan TEXT,
    vergi_no TEXT,
    aktif_mi INTEGER DEFAULT 1,
    kazandi_mi INTEGER DEFAULT 0,
    kazanan_mi INTEGER DEFAULT 0,
    teklif_toplami REAL,
    teklif_verdi_mi INTEGER,
    teklif_durumu TEXT
  );
  CREATE TABLE DATA_TeminKalemTeklif (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER,
    temin_kalem_id INTEGER,
    temin_firma_id INTEGER,
    birim_fiyat REAL,
    kdv_tutari REAL,
    teklif_verildi_mi INTEGER
  );
  CREATE TABLE DATA_TeminBelge (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER,
    belge_adi TEXT,
    durum TEXT,
    bekleme_nedeni TEXT
  );
  CREATE TABLE TANIM_Asama (id INTEGER PRIMARY KEY AUTOINCREMENT, asama_sira INTEGER);
  CREATE TABLE LOG_SystemLog (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, message TEXT, type TEXT);
`

function createMockIpcPair(eventOverride?: unknown): {
  ipcMain: IpcMainLike
  ipcRenderer: IpcRendererLike
  channels: string[]
} {
  const handlers = new Map<string, (event: unknown, ...args: any[]) => Promise<any> | any>()

  const ipcMain: IpcMainLike = {
    handle(channel, listener) {
      if (handlers.has(channel)) {
        throw new Error(`Duplicate IPC handler registered for channel: ${channel}`)
      }
      handlers.set(channel, listener)
    }
  }

  const defaultEvent = {
    sender: { getURL: () => 'file:///app/index.html' },
    senderFrame: { url: 'file:///app/index.html' }
  }

  const ipcRenderer: IpcRendererLike = {
    async invoke(channel, ...args) {
      const fn = handlers.get(channel)
      if (!fn) throw new Error(`No IPC handler registered for channel: ${channel}`)
      return fn(eventOverride ?? defaultEvent, ...args)
    }
  }

  return {
    ipcMain,
    ipcRenderer,
    get channels() {
      return Array.from(handlers.keys())
    }
  }
}

describe('Main Composition Root & Procurement IPC Bridge', () => {
  let db: DatabaseSync
  let workspace: WorkspaceLike
  let saveSpy: ReturnType<typeof vi.fn<() => void>>

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec(TEST_SCHEMA)
    let dirty = false
    saveSpy = vi.fn()
    workspace = {
      getDb: () => db as unknown as MainDb,
      recordMutation: () => {
        dirty = true
      },
      isDirty: () => dirty,
      save: () => {
        saveSpy()
        dirty = false
      }
    }
  })

  it('registers all procurement IPC channels once without duplicate collision', () => {
    const mock = createMockIpcPair()
    registerProcurementIpc({ ipc: mock.ipcMain, workspace })
    const channels = mock.channels

    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.GET_FILE)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.ENTER_QUOTE)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.SELECT_WINNER)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.GET_FILE_DETAIL_VIEW)
    expect(new Set(channels).size).toBe(channels.length)
  })

  it('executes getFile and enterQuote over IPC with dynamically created records', async () => {
    const { ipcMain, ipcRenderer } = createMockIpcPair()
    registerProcurementIpc({ ipc: ipcMain, workspace })
    const client = createProcurementIpcClient(ipcRenderer)

    const fileId = Number(
      db
        .prepare(
          "INSERT INTO DATA_TeminDosyasi (konu, dosya_acilis_tarihi, ihale_tipi) VALUES ('Büro Malzemesi', '2026-12-01', 'Doğrudan Temin')"
        )
        .run().lastInsertRowid
    )
    const itemId = Number(
      db
        .prepare(
          "INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, miktar, birim, kdv_orani) VALUES (?, 1, 'A4 Kağıt', 10, 'Paket', 20)"
        )
        .run(fileId).lastInsertRowid
    )
    const bidderId = Number(
      db
        .prepare(
          "INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan) VALUES (?, 1, 'Test Kırtasiye Ltd.')"
        )
        .run(fileId).lastInsertRowid
    )

    const quoteRes = await client.enterQuote({
      fileId,
      itemId,
      bidderId,
      unitPriceTL: '125.50',
      at: '2026-12-01'
    })
    expect(quoteRes.success).toBe(true)
    expect(saveSpy).toHaveBeenCalled()

    const fileRes = await client.getFile(fileId)
    expect(fileRes.success).toBe(true)
    if (fileRes.success) {
      expect(fileRes.data).toBeTruthy()
    }
  })

  it('returns serialized error envelope when file does not exist', async () => {
    const { ipcMain, ipcRenderer } = createMockIpcPair()
    registerProcurementIpc({ ipc: ipcMain, workspace })
    const client = createProcurementIpcClient(ipcRenderer)

    const res = await client.getFile(999999)
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.code).toBeTruthy()
      expect(typeof res.error.message).toBe('string')
    }
  })

  it('rejects unauthorized sender URLs via senderGuard with serialized IPC error', async () => {
    const untrustedEvent = {
      sender: { getURL: () => 'https://evil.example.com/phish' },
      senderFrame: { url: 'https://evil.example.com/phish' }
    }
    const { ipcMain, ipcRenderer } = createMockIpcPair(untrustedEvent)
    registerProcurementIpc({ ipc: ipcMain, workspace })
    const client = createProcurementIpcClient(ipcRenderer)

    const res = await client.getFile(1)
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.message).toContain('IPC Security')
    }
  })
})
