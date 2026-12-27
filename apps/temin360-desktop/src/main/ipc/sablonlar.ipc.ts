import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface SablonlarIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerSablonlarIpc(deps: SablonlarIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_LIST, async () => {
      return await sqlExecutor.query(
        'SELECT * FROM TANIM_Sablon WHERE id IN (SELECT MAX(id) FROM TANIM_Sablon WHERE aktif_mi = 1 GROUP BY COALESCE(parent_id, id)) ORDER BY id DESC'
      )
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SABLON_HISTORY,
    (event, payload: { parentId?: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_HISTORY, async () => {
        const parentId = Number(payload?.parentId)
        if (!Number.isFinite(parentId) || parentId <= 0) return []
        return await sqlExecutor.query(
          'SELECT * FROM TANIM_Sablon WHERE id = ? OR parent_id = ? ORDER BY versiyon DESC',
          [parentId, parentId]
        )
      })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_LIST_PLACEHOLDERS, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_LIST_PLACEHOLDERS, async () => {
      return await sqlExecutor.query('SELECT * FROM TANIM_Placeholder ORDER BY etiket ASC')
    })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_TABLES, (event) =>
    handleSafeMainQuery<string[]>(event, IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_TABLES, async () => {
      const rows = await sqlExecutor.query<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC"
      )
      return rows.map((r) => r.name)
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_COLUMNS,
    (event, payload: { tableName?: string }) =>
      handleSafeMainQuery<string[]>(
        event,
        IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_COLUMNS,
        async () => {
          const tableName = String(payload?.tableName ?? '').trim()
          if (!tableName || !/^[A-Za-z0-9_]+$/.test(tableName)) return []
          const rows = await sqlExecutor.query<{ name: string }>(`PRAGMA table_info(${tableName})`)
          return rows.map((r) => r.name)
        }
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_SAVE, (event, payload: Record<string, any>) =>
    handleSafeMainQuery<{ id: number }>(event, IPC_PROCUREMENT_CHANNELS.SABLON_SAVE, async () => {
      const {
        ad,
        dosya_adi,
        dosya_turu,
        icerik,
        aciklama,
        test_verisi,
        oldSablon,
        extractedPlaceholders = []
      } = payload ?? {}

      if (oldSablon) {
        const parent_id = oldSablon.parent_id || oldSablon.id
        await sqlExecutor.transaction([
          {
            sql: 'UPDATE TANIM_Sablon SET aktif_mi = 0 WHERE (id = ? OR parent_id = ?) AND aktif_mi = 1',
            params: [parent_id, parent_id]
          },
          {
            sql: `INSERT INTO TANIM_Sablon (ad, dosya_adi, dosya_turu, icerik, aciklama, test_verisi, aktif_mi, parent_id, versiyon)
                  VALUES (?, ?, ?, ?, ?, ?, 1, ?, (SELECT COALESCE(MAX(versiyon), 0) + 1 FROM TANIM_Sablon WHERE id = ? OR parent_id = ?))`,
            params: [
              ad,
              dosya_adi,
              dosya_turu,
              icerik,
              aciklama,
              test_verisi || null,
              parent_id,
              parent_id,
              parent_id
            ]
          }
        ])
        const idRows = await sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
        const newSablonId = Number(idRows[0]?.id ?? 0)
        const followUp: Array<{ sql: string; params: unknown[] }> = []
        for (const p of extractedPlaceholders) {
          followUp.push({
            sql: 'INSERT INTO SABLON_Placeholder (sablon_id, placeholder_id) VALUES (?, ?)',
            params: [newSablonId, p.id]
          })
        }
        followUp.push(
          {
            sql: 'UPDATE TANIM_Komisyon_Sablon SET sablon_id = ? WHERE sablon_id = ?',
            params: [newSablonId, oldSablon.id]
          },
          {
            sql: 'UPDATE TANIM_AlimTuru_Sablon SET sablon_id = ? WHERE sablon_id = ?',
            params: [newSablonId, oldSablon.id]
          }
        )
        await sqlExecutor.transaction(followUp)
        return { id: newSablonId }
      }

      await sqlExecutor.transaction([
        {
          sql: `INSERT INTO TANIM_Sablon (ad, dosya_adi, dosya_turu, icerik, aciklama, test_verisi, aktif_mi, parent_id, versiyon)
                VALUES (?, ?, ?, ?, ?, ?, 1, NULL, 1)`,
          params: [ad, dosya_adi, dosya_turu, icerik, aciklama, test_verisi || null]
        }
      ])
      const idRows = await sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
      const newSablonId = Number(idRows[0]?.id ?? 0)
      if (extractedPlaceholders.length > 0) {
        await sqlExecutor.transaction(
          extractedPlaceholders.map((p: { id: number }) => ({
            sql: 'INSERT INTO SABLON_Placeholder (sablon_id, placeholder_id) VALUES (?, ?)',
            params: [newSablonId, p.id]
          }))
        )
      }
      return { id: newSablonId }
    })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery<{ id: number }>(event, IPC_PROCUREMENT_CHANNELS.SABLON_DELETE, async () => {
      await sqlExecutor.transaction([
        { sql: 'DELETE FROM TANIM_Sablon WHERE id = ?', params: [payload.id] }
      ])
      return { id: payload.id }
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SABLON_ADD_PLACEHOLDER,
    (event, data: Record<string, any>) =>
      handleSafeMainQuery<{ id: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.SABLON_ADD_PLACEHOLDER,
        async () => {
          await sqlExecutor.transaction([
            {
              sql: 'INSERT INTO TANIM_Placeholder (anahtar, etiket, kaynak_tablo, kaynak_sutun, varsayilan, aciklama) VALUES (?, ?, ?, ?, ?, ?)',
              params: [
                data.anahtar,
                data.etiket,
                data.kaynak_tablo || null,
                data.kaynak_sutun || null,
                data.varsayilan || null,
                data.aciklama || null
              ]
            }
          ])
          const idRows = await sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
          return { id: Number(idRows[0]?.id ?? 0) }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SABLON_UPDATE_PLACEHOLDER,
    (event, payload: { id: number; data: Record<string, any> }) =>
      handleSafeMainQuery<{ id: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.SABLON_UPDATE_PLACEHOLDER,
        async () => {
          const { id, data } = payload
          await sqlExecutor.transaction([
            {
              sql: 'UPDATE TANIM_Placeholder SET anahtar = ?, etiket = ?, kaynak_tablo = ?, kaynak_sutun = ?, varsayilan = ?, aciklama = ? WHERE id = ?',
              params: [
                data.anahtar,
                data.etiket,
                data.kaynak_tablo || null,
                data.kaynak_sutun || null,
                data.varsayilan || null,
                data.aciklama || null,
                id
              ]
            }
          ])
          return { id }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SABLON_DELETE_PLACEHOLDER,
    (event, payload: { id: number }) =>
      handleSafeMainQuery<{ deleted: boolean }>(
        event,
        IPC_PROCUREMENT_CHANNELS.SABLON_DELETE_PLACEHOLDER,
        async () => {
          await sqlExecutor.transaction([
            { sql: 'DELETE FROM TANIM_Placeholder WHERE id = ?', params: [payload.id] }
          ])
          return { deleted: true }
        }
      )
  )
}
