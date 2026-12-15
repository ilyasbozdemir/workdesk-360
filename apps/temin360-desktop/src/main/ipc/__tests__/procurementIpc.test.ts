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
  CREATE TABLE TANIM_Firma (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    firma_kodu TEXT,
    firma_tipi TEXT NOT NULL DEFAULT 'TUZEL',
    unvan TEXT NOT NULL,
    vergi_no TEXT,
    tc_kimlik_no TEXT,
    vergi_dairesi TEXT,
    ilgili_adi TEXT,
    telefon TEXT,
    email TEXT,
    adres TEXT,
    il TEXT,
    ilce TEXT,
    istigal_konusu TEXT,
    kara_liste INTEGER DEFAULT 0,
    kara_liste_neden TEXT,
    deneyim_skoru REAL DEFAULT 0,
    aktif_mi INTEGER DEFAULT 1
  );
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
  CREATE TABLE TANIM_FirmaKisi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    firma_id INTEGER NOT NULL,
    ad_soyad TEXT NOT NULL,
    gorev TEXT,
    departman TEXT,
    kisi_rolu TEXT NOT NULL DEFAULT 'Yetkili',
    imza_yetkilisi_mi INTEGER NOT NULL DEFAULT 0,
    imza_sirkuleri_bitis_tarihi TEXT,
    birincil_mi INTEGER NOT NULL DEFAULT 0,
    telefon TEXT,
    dahili TEXT,
    cep_telefonu TEXT,
    email TEXT,
    notlar TEXT,
    aktif_mi INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE DATA_TeminFirma (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    firma_id INTEGER NOT NULL,
    ilgili_kisi_id INTEGER,
    unvan TEXT NOT NULL,
    ilgili_kisi TEXT,
    telefon TEXT,
    email TEXT,
    aktif_mi INTEGER NOT NULL DEFAULT 1,
    teklif_toplami_kurus INTEGER,
    para_birimi TEXT NOT NULL DEFAULT 'TRY',
    kur REAL DEFAULT 1,
    teklif_toplami_try_kurus INTEGER,
    kdv_dahil_mi INTEGER NOT NULL DEFAULT 0,
    iskonto_orani REAL DEFAULT 0,
    davet_tarihi TEXT,
    davet_yontemi TEXT,
    cevap_tarihi TEXT,
    teklif_tarihi TEXT,
    teklif_gecerlilik_tarihi TEXT,
    teklif_belgesi_yolu TEXT,
    teslim_suresi TEXT,
    teknik_uygunluk TEXT NOT NULL DEFAULT 'Değerlendirilmedi',
    teknik_uygunluk_notu TEXT,
    siralama INTEGER,
    kazanma_nedeni TEXT,
    red_nedeni TEXT,
    notlar TEXT,
    teklif_durumu TEXT NOT NULL DEFAULT 'Davet Edildi',
    yasaklilik_durumu TEXT NOT NULL DEFAULT 'Sorgulanmadı',
    yasaklilik_sorgu_tarihi TEXT,
    yasaklilik_sorgulayan_id INTEGER,
    yasaklilik_kaynagi TEXT,
    yasaklilik_belgesi TEXT,
    yasaklilik_belge_gecerlilik TEXT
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
  const handlers = new Map<string, (event: unknown, ...args: unknown[]) => Promise<unknown> | unknown>()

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
  let mutatedTables: string[]

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    db.exec(TEST_SCHEMA)
    let dirty = false
    mutatedTables = []
    saveSpy = vi.fn()
    workspace = {
      getDb: () => db as unknown as MainDb,
      recordMutation: (tableName) => {
        mutatedTables.push(tableName)
        dirty = true
      },
      isDirty: () => dirty,
      save: () => {
        saveSpy()
        dirty = false
      }
    }
  })

  it('registers all procurement and firm IPC channels once without duplicate collision', () => {
    const mock = createMockIpcPair()
    registerProcurementIpc({ ipc: mock.ipcMain, workspace })
    const channels = mock.channels

    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.GET_FILE)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.ENTER_QUOTE)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.SELECT_WINNER)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.GET_FILE_DETAIL_VIEW)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.LIST_POOL_FIRMS)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.LIST_DOSSIER_FIRMS)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.INVITE_FIRMS)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.CREATE_AND_INVITE_FIRM)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.UPDATE_DOSSIER_FIRM)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.REMOVE_DOSSIER_FIRM)
    expect(channels).toContain(IPC_PROCUREMENT_CHANNELS.CHECK_COMPLIANCE)
    expect(new Set(channels).size).toBe(channels.length)
  })

  it('doğrudan teminde ek fiyat farkını backend seviyesinde reddeder ve denetim kaydı yazar', async () => {
    const { ipcMain, ipcRenderer } = createMockIpcPair()
    registerProcurementIpc({ ipc: ipcMain, workspace })

    const res: any = await ipcRenderer.invoke(
      IPC_PROCUREMENT_CHANNELS.CHECK_COMPLIANCE,
      {
        procurementType: 'DOGRUDAN_TEMIN',
        feature: 'EK_FIYAT_FARKI',
        referenceDate: '2026-12-01'
      },
      'TEST_USER'
    )

    expect(res.success).toBe(false)
    expect(res.error.code).toBe('LEGISLATION_RULE_VIOLATION')
    expect(res.error.message).toContain('ek fiyat farkı kapsamına girmez')
    expect(Array.isArray(res.error.details?.legalBasis)).toBe(true)

    const log = db
      .prepare("SELECT * FROM LOG_SystemLog WHERE title = 'PRICE_DIFF_RULE_BLOCKED'")
      .get() as { message?: string } | undefined
    expect(log).toBeTruthy()
    expect(log?.message).toContain('EK_FIYAT_FARKI')
  })

  it('sözleşme ve şartlar sağlandığında fiyat farkını backend doğrulamasından geçirir', async () => {
    const { ipcMain, ipcRenderer } = createMockIpcPair()
    registerProcurementIpc({ ipc: ipcMain, workspace })

    const res: any = await ipcRenderer.invoke(
      IPC_PROCUREMENT_CHANNELS.CHECK_COMPLIANCE,
      {
        procurementType: 'DOGRUDAN_TEMIN',
        feature: 'FIYAT_FARKI',
        alimKonusu: 'mal',
        hasContract: true,
        declaredBeforeOffer: true,
        hasContractPriceDiffClause: true,
        referenceDate: '2026-12-01'
      },
      'TEST_USER'
    )

    expect(res.success).toBe(true)
    expect(res.data.allowed).toBe(true)
    expect(res.data.applicableBasisHint).toContain('2013/5216')

    const log = db
      .prepare("SELECT * FROM LOG_SystemLog WHERE title = 'PRICE_DIFF_RULE_ALLOWED'")
      .get()
    expect(log).toBeTruthy()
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

  it('executes full Firma CRUD lifecycle over IPC while preserving other firms offers and pool data', async () => {
    const { ipcMain, ipcRenderer } = createMockIpcPair()
    registerProcurementIpc({ ipc: ipcMain, workspace })
    const client = createProcurementIpcClient(ipcRenderer)

    const fileId = Number(
      db
        .prepare(
          "INSERT INTO DATA_TeminDosyasi (konu, dosya_acilis_tarihi, ihale_tipi) VALUES ('Yazılım ve Donanım', '2026-12-02', 'Doğrudan Temin')"
        )
        .run().lastInsertRowid
    )
    const itemId = Number(
      db
        .prepare(
          "INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, miktar, birim, kdv_orani) VALUES (?, 1, 'SSD Disk', 4, 'Adet', 20)"
        )
        .run(fileId).lastInsertRowid
    )

    // 1. Create & invite Firm A over IPC
    const createA = await client.createAndInviteFirm(fileId, {
      unvan: 'Kuzey Teknoloji Ltd.',
      vergi_no: '7778889990',
      telefon: '0312 444 00 11',
      email: 'kuzey@example.com'
    })
    expect(createA.success).toBe(true)
    if (!createA.success || !createA.data.dossierFirm) return
    const firmALinkId = createA.data.dossierFirm.temin_firma_id
    const firmAPoolId = createA.data.poolFirm.id

    // 2. Create Firm B in pool and invite via inviteFirms
    const createB = await client.createAndInviteFirm(null, {
      unvan: 'Güney Bilişim A.Ş.',
      vergi_no: '1112223334'
    })
    expect(createB.success).toBe(true)
    if (!createB.success) return

    const inviteB = await client.inviteFirms(fileId, [createB.data.poolFirm.id])
    expect(inviteB.success).toBe(true)
    if (!inviteB.success) return
    expect(inviteB.data.firms).toHaveLength(2)
    const firmBLinkId = inviteB.data.added[0].temin_firma_id

    // 3. Enter quotes for both firms via IPC
    const qA = await client.enterQuote({
      fileId,
      itemId,
      bidderId: firmALinkId,
      unitPriceTL: '3200.00',
      at: '2026-12-02'
    })
    const qB = await client.enterQuote({
      fileId,
      itemId,
      bidderId: firmBLinkId,
      unitPriceTL: '2950.00',
      at: '2026-12-02'
    })
    expect(qA.success).toBe(true)
    expect(qB.success).toBe(true)

    // 4. Update Firm B prohibition status & document over IPC
    const updB = await client.updateDossierFirm(fileId, firmBLinkId, {
      yasaklilik_durumu: 'Temiz',
      yasaklilik_belgesi: 'attachments/guney-ekap.pdf'
    })
    expect(updB.success).toBe(true)
    if (!updB.success) return
    expect(updB.data.yasaklilik_durumu).toBe('Temiz')
    expect(updB.data.yasaklilik_belgesi).toBe('attachments/guney-ekap.pdf')
    expect(updB.data.offer_count).toBe(1)

    // 5. Remove Firm A -> Firm A's offer removed, Firm B's offer + Firm A pool record preserved
    const remA = await client.removeDossierFirm(fileId, firmALinkId)
    expect(remA.success).toBe(true)
    if (!remA.success) return
    expect(remA.data.deletedOfferCount).toBe(1)
    expect(remA.data.firms).toHaveLength(1)
    expect(remA.data.firms[0].temin_firma_id).toBe(firmBLinkId)
    expect(remA.data.firms[0].offer_count).toBe(1)

    const poolRes = await client.listPoolFirms()
    expect(poolRes.success).toBe(true)
    if (poolRes.success) {
      expect(poolRes.data.some((p) => p.id === firmAPoolId)).toBe(true)
    }

    // Verify MainSqlExecutor recorded mutations & persisted workspace
    expect(mutatedTables).toContain('TANIM_Firma')
    expect(mutatedTables).toContain('DATA_TeminFirma')
    expect(mutatedTables).toContain('DATA_TeminKalemTeklif')
    expect(saveSpy).toHaveBeenCalled()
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

    const res = await client.listPoolFirms()
    expect(res.success).toBe(false)
    if (!res.success) {
      expect(res.error.message).toContain('IPC Security')
    }
  })
})
