import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { IpcMainLike, SqlStatement } from '@temin360/direct-procurement-core'
import { workspaceManager } from '../database/workspace'
import { MainSqlExecutor, type MainDb, type WorkspaceLike } from '../infrastructure/MainSqlExecutor'
import { validateIpcSender } from './utils/senderGuard'

export const IPC_AMBAR_CHANNELS = {
  LIST: 'ambar:list',
  CREATE: 'ambar:create',
  UPDATE: 'ambar:update',
  DELETE: 'ambar:delete',
  LIST_STOK: 'ambar:stok:list',
  LIST_HAREKET: 'ambar:hareket:list',
  CREATE_HAREKET: 'ambar:hareket:create',
  LIST_TIF: 'ambar:tif:list',
  CREATE_TIF: 'ambar:tif:create',
  DELETE_TIF: 'ambar:tif:delete',
  UPDATE_TIF_DURUM: 'ambar:tif:update-durum'
} as const

const AMBAR_COLUMNS = [
  'ambar_adi',
  'aciklama',
  'adres',
  'semt',
  'posta_kodu',
  'sehir',
  'telefon',
  'faks',
  'web_adresi',
  'email',
  'tasinir_kodu',
  'tasinir_adi'
] as const

const VALID_HAREKET_TURLERI = new Set(['giris', 'cikis', 'zimmet', 'iade', 'hasar'])
const VALID_TIF_DURUMLARI = new Set(['taslak', 'onaylandi', 'iptal'])
const VALID_TIF_TURLERI = new Set(['giris', 'cikis'])

export type AmbarIpcResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string }

export interface AmbarWriteInput {
  ambar_adi: string
  aciklama?: string
  adres?: string
  semt?: string
  posta_kodu?: string
  sehir?: string
  telefon?: string
  faks?: string
  web_adresi?: string
  email?: string
  tasinir_kodu?: string
  tasinir_adi?: string
}

export interface CreateHareketIpcInput {
  ambar_id: number
  stok_id?: number
  temin_dosya_id?: number
  hareket_turu: 'giris' | 'cikis' | 'zimmet' | 'iade' | 'hasar'
  tasinir_kodu?: string
  kalem_adi: string
  miktar: number
  olcu_birimi?: string
  birim_fiyat?: number
  belge_turu?: string
  belge_no?: string
  kisi_veya_birim?: string
  raf_lokasyon?: string
  lot_no?: string
  son_kullanma_tarihi?: string
  aciklama?: string
}

export interface CreateTifIpcInput {
  temin_dosya_id: number
  ambar_id: number
  fis_no: string
  fis_tarihi: string
  fis_turu: 'giris' | 'cikis'
  aciklama?: string
  kisi_veya_birim?: string
  raf_lokasyon?: string
  lot_no?: string
  son_kullanma_tarihi?: string
  durum?: 'taslak' | 'onaylandi'
  kalemler: Array<{
    temin_kalem_id?: number
    kalem_adi: string
    miktar: number
    olcu_birimi?: string
    birim_fiyat?: number
    tasinir_kodu?: string
  }>
}

function createWorkspaceAdapter(): WorkspaceLike {
  return {
    getDb: () => workspaceManager.getDb() as unknown as MainDb,
    recordMutation: (tableName, action, count) =>
      workspaceManager.recordMutation(tableName, action, count),
    isDirty: () => workspaceManager.isDirty(),
    save: () => workspaceManager.save()
  }
}

function assertPositiveInt(value: unknown, label: string): number {
  const num = Number(value)
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error(`Geçersiz ${label}.`)
  }
  return num
}

interface ExistingStokRow {
  id: number
  toplam_miktar: number | null
  birim_fiyat: number | null
  tasinir_kodu: string | null
}

/**
 * Ambar, Stok, Hareket ve TİF işlemlerini Main Composition Root (`MainSqlExecutor`)
 * üzerinden yürüten IPC işleyicilerini kaydeder.
 */
export function registerAmbarIpcHandlers(options?: {
  ipc?: IpcMainLike
  workspace?: WorkspaceLike
  skipSenderGuard?: boolean
}): void {
  const targetIpc: IpcMainLike = options?.ipc ?? ipcMain
  const sqlExecutor = new MainSqlExecutor(options?.workspace ?? createWorkspaceAdapter())

  const register = <T>(
    channel: string,
    handler: (...args: unknown[]) => Promise<T>
  ): void => {
    targetIpc.handle(channel, async (event, ...args: unknown[]): Promise<AmbarIpcResult<T>> => {
      if (!options?.skipSenderGuard) {
        validateIpcSender(event as IpcMainInvokeEvent, channel)
      }
      try {
        const data = await handler(...args)
        return { success: true, data }
      } catch (err: unknown) {
        return {
          success: false,
          error: err instanceof Error ? err.message : String(err)
        }
      }
    })
  }

  // 1. TANIM_Ambar CRUD
  register(IPC_AMBAR_CHANNELS.LIST, async () => {
    return await sqlExecutor.query('SELECT * FROM TANIM_Ambar ORDER BY ambar_adi ASC')
  })

  register(IPC_AMBAR_CHANNELS.CREATE, async (rawInput) => {
    const ambar = (rawInput ?? {}) as Record<string, unknown>
    const placeholders = AMBAR_COLUMNS.map(() => '?').join(', ')
    const values = AMBAR_COLUMNS.map((col) => ambar[col] || '')
    await sqlExecutor.transaction([
      {
        sql: `INSERT INTO TANIM_Ambar (${AMBAR_COLUMNS.join(', ')}) VALUES (${placeholders})`,
        params: values
      }
    ])
    const [lastRow] = await sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
    return { lastInsertRowid: lastRow?.id ?? null }
  })

  register(IPC_AMBAR_CHANNELS.UPDATE, async (rawPayload) => {
    const payload = (rawPayload ?? {}) as { id?: unknown; data?: Record<string, unknown> }
    const id = assertPositiveInt(payload.id, 'ambar ID')
    const data = payload.data ?? {}
    const cols = AMBAR_COLUMNS.filter((col) => col in data)
    if (cols.length === 0) {
      throw new Error('Güncellenecek alan bulunamadı.')
    }
    const setClause = cols.map((col) => `${col} = ?`).join(', ')
    const values = cols.map((col) => data[col] || '')
    await sqlExecutor.transaction([
      {
        sql: `UPDATE TANIM_Ambar SET ${setClause} WHERE id = ?`,
        params: [...values, id]
      }
    ])
    return { updated: true }
  })

  register(IPC_AMBAR_CHANNELS.DELETE, async (rawId) => {
    const id = assertPositiveInt(rawId, 'ambar ID')
    await sqlExecutor.transaction([
      {
        sql: 'DELETE FROM TANIM_Ambar WHERE id = ?',
        params: [id]
      }
    ])
    return { deleted: true }
  })

  // 2. DATA_AmbarStok Listeleme
  register(IPC_AMBAR_CHANNELS.LIST_STOK, async (rawAmbarId) => {
    let sql = `
      SELECT
        s.*,
        a.ambar_adi,
        (s.toplam_miktar * COALESCE(s.birim_fiyat, 0)) as toplam_tutar
      FROM DATA_AmbarStok s
      LEFT JOIN TANIM_Ambar a ON a.id = s.ambar_id
    `
    const params: unknown[] = []
    if (rawAmbarId !== undefined && rawAmbarId !== null) {
      sql += ' WHERE s.ambar_id = ?'
      params.push(assertPositiveInt(rawAmbarId, 'ambar ID'))
    }
    sql += ' ORDER BY s.kalem_adi ASC'
    return await sqlExecutor.query(sql, params)
  })

  // 3. DATA_AmbarHareket Listeleme ve Atomik Oluşturma (+ DATA_AmbarStok upsert)
  register(IPC_AMBAR_CHANNELS.LIST_HAREKET, async (rawAmbarId) => {
    let sql = `
      SELECT
        h.*,
        a.ambar_adi,
        COALESCE(d.temin_no, '') as dosya_no,
        COALESCE(d.konu, '') as dosya_adi
      FROM DATA_AmbarHareket h
      LEFT JOIN TANIM_Ambar a ON a.id = h.ambar_id
      LEFT JOIN DATA_TeminDosyasi d ON d.id = h.temin_dosya_id
    `
    const params: unknown[] = []
    if (rawAmbarId !== undefined && rawAmbarId !== null) {
      sql += ' WHERE h.ambar_id = ?'
      params.push(assertPositiveInt(rawAmbarId, 'ambar ID'))
    }
    sql += ' ORDER BY h.islem_tarihi DESC, h.id DESC'
    return await sqlExecutor.query(sql, params)
  })

  register(IPC_AMBAR_CHANNELS.CREATE_HAREKET, async (rawInput) => {
    const input = (rawInput ?? {}) as CreateHareketIpcInput
    const ambarId = assertPositiveInt(input.ambar_id, 'ambar ID')
    if (!VALID_HAREKET_TURLERI.has(input.hareket_turu)) {
      throw new Error(`Geçersiz hareket türü: ${String(input.hareket_turu)}`)
    }
    if (!input.kalem_adi || !String(input.kalem_adi).trim()) {
      throw new Error('Kalem adı zorunludur.')
    }

    const miktar = Number(input.miktar) || 0
    const birimFiyat = Number(input.birim_fiyat) || 0
    const toplamTutar = miktar * birimFiyat
    const isIncrease = input.hareket_turu === 'giris' || input.hareket_turu === 'iade'
    const delta = isIncrease ? miktar : -miktar

    const existingRows = await sqlExecutor.query<ExistingStokRow>(
      'SELECT * FROM DATA_AmbarStok WHERE ambar_id = ? AND kalem_adi = ?',
      [ambarId, input.kalem_adi]
    )

    const statements: SqlStatement[] = [
      {
        sql: `INSERT INTO DATA_AmbarHareket (
          ambar_id, stok_id, temin_dosya_id, hareket_turu, tasinir_kodu, kalem_adi,
          miktar, olcu_birimi, birim_fiyat, toplam_tutar, belge_turu, belge_no,
          kisi_veya_birim, raf_lokasyon, lot_no, son_kullanma_tarihi, aciklama
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          ambarId,
          input.stok_id || null,
          input.temin_dosya_id || null,
          input.hareket_turu,
          input.tasinir_kodu || '',
          input.kalem_adi,
          miktar,
          input.olcu_birimi || '',
          birimFiyat,
          toplamTutar,
          input.belge_turu || '',
          input.belge_no || '',
          input.kisi_veya_birim || '',
          input.raf_lokasyon || '',
          input.lot_no || '',
          input.son_kullanma_tarihi || null,
          input.aciklama || ''
        ]
      }
    ]

    if (existingRows.length > 0) {
      const existing = existingRows[0]
      const newMiktar = Math.max(0, (existing.toplam_miktar || 0) + delta)
      statements.push({
        sql: `UPDATE DATA_AmbarStok
              SET toplam_miktar = ?,
                  birim_fiyat = ?,
                  tasinir_kodu = COALESCE(NULLIF(?, ''), tasinir_kodu),
                  son_guncelleme = CURRENT_TIMESTAMP
              WHERE id = ?`,
        params: [
          newMiktar,
          birimFiyat || existing.birim_fiyat || 0,
          input.tasinir_kodu || '',
          existing.id
        ]
      })
    } else {
      const initialMiktar = isIncrease ? miktar : 0
      statements.push({
        sql: `INSERT INTO DATA_AmbarStok (
                ambar_id, tasinir_kodu, kalem_adi, olcu_birimi, toplam_miktar, birim_fiyat
              ) VALUES (?, ?, ?, ?, ?, ?)`,
        params: [
          ambarId,
          input.tasinir_kodu || '',
          input.kalem_adi,
          input.olcu_birimi || '',
          initialMiktar,
          birimFiyat
        ]
      })
    }

    await sqlExecutor.transaction(statements)
    const [lastHareket] = await sqlExecutor.query<{ id: number }>(
      'SELECT id FROM DATA_AmbarHareket WHERE ambar_id = ? AND kalem_adi = ? ORDER BY id DESC LIMIT 1',
      [ambarId, input.kalem_adi]
    )
    return { lastInsertRowid: lastHareket?.id ?? null }
  })

  // 4. DATA_TIF & DATA_TIF_Kalem Listeleme, Atomik Oluşturma, Durum Güncelleme, Atomik Silme
  register(IPC_AMBAR_CHANNELS.LIST_TIF, async (rawTeminDosyaId) => {
    let sql = `
      SELECT
        t.*,
        a.ambar_adi,
        COALESCE(d.temin_no, '') as dosya_no,
        COALESCE(d.konu, '') as dosya_adi,
        (SELECT COUNT(*) FROM DATA_TIF_Kalem k WHERE k.tif_id = t.id) as kalem_sayisi,
        (SELECT SUM(k.miktar * COALESCE(k.birim_fiyat, 0)) FROM DATA_TIF_Kalem k WHERE k.tif_id = t.id) as toplam_tutar
      FROM DATA_TIF t
      LEFT JOIN TANIM_Ambar a ON a.id = t.ambar_id
      LEFT JOIN DATA_TeminDosyasi d ON d.id = t.temin_dosya_id
    `
    const params: unknown[] = []
    if (rawTeminDosyaId !== undefined && rawTeminDosyaId !== null) {
      sql += ' WHERE t.temin_dosya_id = ?'
      params.push(assertPositiveInt(rawTeminDosyaId, 'temin dosya ID'))
    }
    sql += ' ORDER BY t.created_at DESC, t.id DESC'
    return await sqlExecutor.query(sql, params)
  })

  register(IPC_AMBAR_CHANNELS.CREATE_TIF, async (rawInput) => {
    const input = (rawInput ?? {}) as CreateTifIpcInput
    const teminDosyaId = assertPositiveInt(input.temin_dosya_id, 'temin dosya ID')
    const ambarId = assertPositiveInt(input.ambar_id, 'ambar ID')
    const fisTuru = input.fis_turu || 'giris'
    if (!VALID_TIF_TURLERI.has(fisTuru)) {
      throw new Error(`Geçersiz fiş türü: ${String(fisTuru)}`)
    }
    const durum = input.durum || 'onaylandi'
    if (!VALID_TIF_DURUMLARI.has(durum)) {
      throw new Error(`Geçersiz TİF durumu: ${String(durum)}`)
    }

    const statements: SqlStatement[] = [
      {
        sql: `INSERT INTO DATA_TIF (temin_dosya_id, dosya_id, ambar_id, fis_no, fis_tarihi, fis_turu, aciklama, durum)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          teminDosyaId,
          teminDosyaId,
          ambarId,
          input.fis_no,
          input.fis_tarihi,
          fisTuru,
          input.aciklama || '',
          durum
        ]
      }
    ]

    const kalemler = Array.isArray(input.kalemler) ? input.kalemler : []
    const stokState = new Map<
      string,
      { id?: number; toplam_miktar: number; birim_fiyat: number; existsInDb: boolean; insertedInTx: boolean }
    >()

    for (const item of kalemler) {
      if (!item?.kalem_adi) continue

      const miktar = Number(item.miktar) || 0
      const birimFiyat = Number(item.birim_fiyat) || 0
      const toplamTutar = miktar * birimFiyat

      // TIF Kalem kaydı ({ __txRef: 'ROOT_ID' } ile üst DATA_TIF satırının id'si bağlanır)
      statements.push({
        sql: `INSERT INTO DATA_TIF_Kalem (tif_id, temin_kalem_id, kalem_adi, miktar, olcu_birimi, birim_fiyat, tasinir_kodu)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        params: [
          { __txRef: 'ROOT_ID' },
          item.temin_kalem_id || null,
          item.kalem_adi,
          miktar,
          item.olcu_birimi || '',
          birimFiyat,
          item.tasinir_kodu || ''
        ]
      })

      // Ambar Hareket kaydı
      statements.push({
        sql: `INSERT INTO DATA_AmbarHareket (
                ambar_id, temin_dosya_id, hareket_turu, tasinir_kodu, kalem_adi,
                miktar, olcu_birimi, birim_fiyat, toplam_tutar, belge_turu,
                belge_no, kisi_veya_birim, raf_lokasyon, lot_no, son_kullanma_tarihi, aciklama
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        params: [
          ambarId,
          teminDosyaId,
          fisTuru,
          item.tasinir_kodu || '',
          item.kalem_adi,
          miktar,
          item.olcu_birimi || '',
          birimFiyat,
          toplamTutar,
          fisTuru === 'cikis' ? 'TIF_CIKIS' : 'TIF_GIRIS',
          input.fis_no,
          input.kisi_veya_birim || '',
          input.raf_lokasyon || '',
          input.lot_no || '',
          input.son_kullanma_tarihi || null,
          input.aciklama || 'Temin dosyasından otomatik TİF aktarımı'
        ]
      })

      // Stok miktarını artır / güncelle (aynı payload içinde tekrar eden kalem_adi güvenli takip edilir)
      let current = stokState.get(item.kalem_adi)
      if (!current) {
        const existingRows = await sqlExecutor.query<ExistingStokRow>(
          'SELECT * FROM DATA_AmbarStok WHERE ambar_id = ? AND kalem_adi = ?',
          [ambarId, item.kalem_adi]
        )
        if (existingRows.length > 0) {
          current = {
            id: existingRows[0].id,
            toplam_miktar: existingRows[0].toplam_miktar || 0,
            birim_fiyat: existingRows[0].birim_fiyat || 0,
            existsInDb: true,
            insertedInTx: false
          }
        } else {
          current = {
            toplam_miktar: 0,
            birim_fiyat: 0,
            existsInDb: false,
            insertedInTx: false
          }
        }
        stokState.set(item.kalem_adi, current)
      }

      if (current.existsInDb && current.id !== undefined) {
        current.toplam_miktar += miktar
        current.birim_fiyat = birimFiyat || current.birim_fiyat || 0
        statements.push({
          sql: `UPDATE DATA_AmbarStok
                SET toplam_miktar = ?,
                    birim_fiyat = ?,
                    tasinir_kodu = COALESCE(NULLIF(?, ''), tasinir_kodu),
                    son_guncelleme = CURRENT_TIMESTAMP
                WHERE id = ?`,
          params: [current.toplam_miktar, current.birim_fiyat, item.tasinir_kodu || '', current.id]
        })
      } else if (!current.insertedInTx) {
        current.toplam_miktar = miktar
        current.birim_fiyat = birimFiyat
        current.insertedInTx = true
        statements.push({
          sql: `INSERT INTO DATA_AmbarStok (
                  ambar_id, tasinir_kodu, kalem_adi, olcu_birimi, toplam_miktar, birim_fiyat
                ) VALUES (?, ?, ?, ?, ?, ?)`,
          params: [
            ambarId,
            item.tasinir_kodu || '',
            item.kalem_adi,
            item.olcu_birimi || '',
            miktar,
            birimFiyat
          ]
        })
      } else {
        current.toplam_miktar += miktar
        current.birim_fiyat = birimFiyat || current.birim_fiyat || 0
        statements.push({
          sql: `UPDATE DATA_AmbarStok
                SET toplam_miktar = ?,
                    birim_fiyat = ?,
                    tasinir_kodu = COALESCE(NULLIF(?, ''), tasinir_kodu),
                    son_guncelleme = CURRENT_TIMESTAMP
                WHERE ambar_id = ? AND kalem_adi = ?`,
          params: [
            current.toplam_miktar,
            current.birim_fiyat,
            item.tasinir_kodu || '',
            ambarId,
            item.kalem_adi
          ]
        })
      }
    }

    await sqlExecutor.transaction(statements)
    const [createdTif] = await sqlExecutor.query<{ id: number }>(
      'SELECT id FROM DATA_TIF WHERE temin_dosya_id = ? AND ambar_id = ? AND fis_no = ? ORDER BY id DESC LIMIT 1',
      [teminDosyaId, ambarId, input.fis_no]
    )
    return { tifId: createdTif?.id ?? null }
  })

  register(IPC_AMBAR_CHANNELS.DELETE_TIF, async (rawTifId) => {
    const tifId = assertPositiveInt(rawTifId, 'TİF ID')
    await sqlExecutor.transaction([
      {
        sql: 'DELETE FROM DATA_TIF_Kalem WHERE tif_id = ?',
        params: [tifId]
      },
      {
        sql: 'DELETE FROM DATA_TIF WHERE id = ?',
        params: [tifId]
      }
    ])
    return { deleted: true }
  })

  register(IPC_AMBAR_CHANNELS.UPDATE_TIF_DURUM, async (rawPayload) => {
    const payload = (rawPayload ?? {}) as { id?: unknown; durum?: unknown }
    const id = assertPositiveInt(payload.id, 'TİF ID')
    const durum = String(payload.durum ?? '')
    if (!VALID_TIF_DURUMLARI.has(durum)) {
      throw new Error(`Geçersiz TİF durumu: ${durum}`)
    }
    await sqlExecutor.transaction([
      {
        sql: 'UPDATE DATA_TIF SET durum = ? WHERE id = ?',
        params: [durum, id]
      }
    ])
    return { updated: true }
  })
}
