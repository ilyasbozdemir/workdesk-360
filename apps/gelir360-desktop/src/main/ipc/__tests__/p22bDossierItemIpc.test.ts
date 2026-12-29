// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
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

const ITEM_TEST_SCHEMA = `
  CREATE TABLE DATA_TeminDosyasi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    konu TEXT,
    is_deleted INTEGER DEFAULT 0
  );
  CREATE TABLE TANIM_OlcuBirimi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT NOT NULL,
    aktif_mi INTEGER DEFAULT 1
  );
  CREATE TABLE TANIM_Kalem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kalem_adi TEXT NOT NULL,
    tipi TEXT DEFAULT 'Mal',
    birim TEXT DEFAULT 'Adet',
    kdv_orani REAL DEFAULT 20,
    tasinir_kodu TEXT,
    okas_kodu TEXT,
    ozelligi TEXT,
    aktif_mi INTEGER DEFAULT 1,
    barkod_id TEXT
  );
  CREATE TABLE TANIM_Sablon (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT,
    dosya_adi TEXT
  );
  CREATE TABLE DATA_TeminBelgeSnapshot (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dosya_id INTEGER,
    sablon_id INTEGER,
    sablon_kodu TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE DATA_TeminKalem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    sira_no INTEGER,
    tasinir_kodu TEXT,
    okas_kodu TEXT,
    kalem_adi TEXT NOT NULL,
    tipi TEXT NOT NULL DEFAULT 'Mal',
    birim TEXT DEFAULT 'Adet',
    miktar REAL NOT NULL DEFAULT 1,
    kdv_orani REAL DEFAULT 20,
    aciklama TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE DATA_TeminKalemTeklif (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    temin_kalem_id INTEGER NOT NULL,
    temin_firma_id INTEGER NOT NULL,
    birim_fiyat REAL NOT NULL DEFAULT 0
  );
  CREATE TABLE SYS_AuditLog (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    message TEXT,
    level TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`

function createTestDb(): DatabaseSync {
  const raw = new DatabaseSync(':memory:')
  raw.exec(ITEM_TEST_SCHEMA)
  raw.prepare(`INSERT INTO DATA_TeminDosyasi (id, konu) VALUES (1, 'Kırtasiye Alımı')`).run()
  raw.prepare(`INSERT INTO TANIM_OlcuBirimi (ad, aktif_mi) VALUES ('Adet', 1)`).run()
  return raw
}

describe('P2.2-B Desktop Main DI + Preload Whitelist + Renderer İzolasyonu', () => {
  let db: DatabaseSync
  let client: ReturnType<typeof createProcurementIpcClient>

  beforeEach(() => {
    db = createTestDb()

    const handlers = new Map<string, (event: unknown, ...args: any[]) => Promise<any>>()
    const ipcMain: IpcMainLike = {
      handle(channel, listener) {
        handlers.set(channel, listener)
      }
    }
    const ipcRenderer: IpcRendererLike = {
      async invoke(channel, ...args) {
        const listener = handlers.get(channel)
        if (!listener) throw new Error(`Kayıtlı IPC kanalı yok: ${channel}`)
        return listener(
          { sender: { getURL: () => 'http://localhost:5173/' } },
          ...args
        )
      }
    }

    const workspace: WorkspaceLike = {
      getDb: () => db as unknown as MainDb,
      recordMutation: () => undefined,
      isDirty: () => false,
      save: () => undefined
    }

    registerProcurementIpc({ ipc: ipcMain, workspace })
    client = createProcurementIpcClient(ipcRenderer)
  })

  it('preload/index.ts tüm procurement:items:* kanallarını whitelist içinde barındırır', () => {
    const preloadPath = path.resolve(__dirname, '../../../preload/index.ts')
    const preloadSource = fs.readFileSync(preloadPath, 'utf-8')
    const itemChannels = [
      IPC_PROCUREMENT_CHANNELS.FETCH_DOSSIER_ITEM_BUNDLE,
      IPC_PROCUREMENT_CHANNELS.INSERT_DOSSIER_ITEM,
      IPC_PROCUREMENT_CHANNELS.UPDATE_DOSSIER_ITEM,
      IPC_PROCUREMENT_CHANNELS.DELETE_DOSSIER_ITEM,
      IPC_PROCUREMENT_CHANNELS.REORDER_DOSSIER_ITEMS,
      IPC_PROCUREMENT_CHANNELS.BATCH_INSERT_DOSSIER_ITEMS,
      IPC_PROCUREMENT_CHANNELS.DUPLICATE_DOSSIER_ITEMS,
      IPC_PROCUREMENT_CHANNELS.SYNC_DOSSIER_ITEMS_TO_LIBRARY
    ]
    for (const channel of itemChannels) {
      expect(preloadSource).toContain(`'${channel}'`)
    }
  })

  it('renderer malzemeListesiRepository.ts doğrudan SQLite repository veya DossierItemService instantiate etmez', () => {
    const repoPath = path.resolve(
      __dirname,
      '../../../renderer/src/services/dossier/malzemeListesiRepository.ts'
    )
    const source = fs.readFileSync(repoPath, 'utf-8')
    expect(source).not.toContain('SqliteDossierItemRepository')
    expect(source).not.toContain('new DossierItemService')
    expect(source).not.toContain('rendererSqlExecutor')
    expect(source).not.toContain('dbClient')
    expect(source).toContain('getProcurementClient')
  })

  it('Desktop Main registerProcurementIpc üzerinden kalem ekleme, güncelleme, sıralama ve silme çalışır', async () => {
    const ins = await client.insertDossierItem({
      dosyaId: 1,
      kalemAdi: 'Klasör',
      tipi: 'Mal',
      birim: 'Adet',
      miktar: 10,
      kdvOrani: 20,
      autoAddToLibrary: true
    })
    expect(ins).toEqual({ success: true, data: true })

    const bundle = await client.fetchDossierItemBundle(1)
    expect(bundle.success).toBe(true)
    if (!bundle.success) return
    expect(bundle.data.items).toHaveLength(1)
    const id = bundle.data.items[0].id

    const upd = await client.updateDossierItem(1, id, { miktar: 25 })
    expect(upd).toEqual({ success: true, data: true })

    const reorder = await client.reorderDossierItems(1, [id])
    expect(reorder).toEqual({ success: true, data: true })

    const del = await client.deleteDossierItem(1, id)
    expect(del).toEqual({ success: true, data: true })

    const afterDel = await client.fetchDossierItemBundle(1)
    expect(afterDel.success).toBe(true)
    if (afterDel.success) {
      expect(afterDel.data.items).toHaveLength(0)
    }
  })
})
