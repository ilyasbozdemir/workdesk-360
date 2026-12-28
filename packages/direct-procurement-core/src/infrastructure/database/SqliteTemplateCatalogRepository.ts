import type { SqlExecutor } from "@worksuite-360/core";

/**
 * SqliteTemplateCatalogRepository
 *
 * Tek kaynak SQLite veri erişim katmanı (@temin360/direct-procurement-core).
 */
export class SqliteTemplateCatalogRepository {
    constructor(private readonly sqlExecutor: SqlExecutor) {}

    async sablonList(): Promise<any> {
      return await this.sqlExecutor.query(
        'SELECT * FROM TANIM_Sablon WHERE id IN (SELECT MAX(id) FROM TANIM_Sablon WHERE aktif_mi = 1 GROUP BY COALESCE(parent_id, id)) ORDER BY id DESC'
      )
    }

    async sablonHistory(payload: { parentId?: number }): Promise<any> {
        const parentId = Number(payload?.parentId)
        if (!Number.isFinite(parentId) || parentId <= 0) return []
        return await this.sqlExecutor.query(
          'SELECT * FROM TANIM_Sablon WHERE id = ? OR parent_id = ? ORDER BY versiyon DESC',
          [parentId, parentId]
        )
    }

    async sablonListPlaceholders(): Promise<any> {
      return await this.sqlExecutor.query('SELECT * FROM TANIM_Placeholder ORDER BY etiket ASC')
    }

    async sablonListDbTables(): Promise<any> {
      const rows = await this.sqlExecutor.query<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC"
      )
      return rows.map((r) => r.name)
    }

    async sablonListDbColumns(payload: { tableName?: string }): Promise<any> {
          const tableName = String(payload?.tableName ?? '').trim()
          if (!tableName || !/^[A-Za-z0-9_]+$/.test(tableName)) return []
          const rows = await this.sqlExecutor.query<{ name: string }>(`PRAGMA table_info(${tableName})`)
          return rows.map((r) => r.name)
    }

    async sablonSave(payload: Record<string, any>): Promise<any> {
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
        await this.sqlExecutor.transaction([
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
        const idRows = await this.sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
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
        await this.sqlExecutor.transaction(followUp)
        return { id: newSablonId }
      }

      await this.sqlExecutor.transaction([
        {
          sql: `INSERT INTO TANIM_Sablon (ad, dosya_adi, dosya_turu, icerik, aciklama, test_verisi, aktif_mi, parent_id, versiyon)
                VALUES (?, ?, ?, ?, ?, ?, 1, NULL, 1)`,
          params: [ad, dosya_adi, dosya_turu, icerik, aciklama, test_verisi || null]
        }
      ])
      const idRows = await this.sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
      const newSablonId = Number(idRows[0]?.id ?? 0)
      if (extractedPlaceholders.length > 0) {
        await this.sqlExecutor.transaction(
          extractedPlaceholders.map((p: { id: number }) => ({
            sql: 'INSERT INTO SABLON_Placeholder (sablon_id, placeholder_id) VALUES (?, ?)',
            params: [newSablonId, p.id]
          }))
        )
      }
      return { id: newSablonId }
    }

    async sablonDelete(payload: { id: number }): Promise<any> {
      await this.sqlExecutor.transaction([
        { sql: 'DELETE FROM TANIM_Sablon WHERE id = ?', params: [payload.id] }
      ])
      return { id: payload.id }
    }

    async sablonAddPlaceholder(data: Record<string, any>): Promise<any> {
          await this.sqlExecutor.transaction([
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
          const idRows = await this.sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
          return { id: Number(idRows[0]?.id ?? 0) }
    }

    async sablonUpdatePlaceholder(payload: { id: number; data: Record<string, any> }): Promise<any> {
          const { id, data } = payload
          await this.sqlExecutor.transaction([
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

    async sablonDeletePlaceholder(payload: { id: number }): Promise<any> {
          await this.sqlExecutor.transaction([
            { sql: 'DELETE FROM TANIM_Placeholder WHERE id = ?', params: [payload.id] }
          ])
          return { deleted: true }
    }
}
