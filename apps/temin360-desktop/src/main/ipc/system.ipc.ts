import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface SystemIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerSystemIpc(deps: SystemIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_LIST, async () => {
      return await sqlExecutor.query(
        'SELECT * FROM TANIM_KikLimitDonemleri ORDER BY donem_kodu DESC'
      )
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_UPSERT,
    (event, payload: Record<string, any>) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_UPSERT, async () => {
        await sqlExecutor.transaction([
          {
            sql: `INSERT INTO TANIM_KikLimitDonemleri (donem_kodu, baslangic_tarihi, bitis_tarihi, buyuksehir_limit, diger_limit, kaynak)
                  VALUES (?, ?, ?, ?, ?, ?)
                  ON CONFLICT(donem_kodu) DO UPDATE SET
                  baslangic_tarihi = excluded.baslangic_tarihi,
                  bitis_tarihi = excluded.bitis_tarihi,
                  buyuksehir_limit = excluded.buyuksehir_limit,
                  diger_limit = excluded.diger_limit,
                  kaynak = excluded.kaynak`,
            params: [
              payload.donem_kodu,
              payload.baslangic_tarihi,
              payload.bitis_tarihi,
              payload.buyuksehir_limit,
              payload.diger_limit,
              payload.kaynak || 'Kullanıcı Güncelledi'
            ]
          }
        ])
        return { changes: 1 }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_DELETE,
    (event, payload: { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_KIK_LIMIT_DELETE, async () => {
        await sqlExecutor.transaction([
          { sql: 'DELETE FROM TANIM_KikLimitDonemleri WHERE id = ?', params: [payload.id] }
        ])
        return { deleted: true }
      })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_LIST_KOD_SOZLUGU, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_LIST_KOD_SOZLUGU, async () => {
      return await sqlExecutor.query('SELECT * FROM TANIM_KodSozlugu WHERE aktif_mi = 1')
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_SAVE_KOD_SOZLUGU,
    (
      event,
      payload: {
        kodRows: Array<{ tur: string; kod: string; aciklama: string }>
        birimUpdates: Array<{ id: number; e_butce: string; say2000i: string }>
      }
    ) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_MALI_SAVE_KOD_SOZLUGU, async () => {
        const statements: Array<{ sql: string; params: unknown[] }> = [
          { sql: 'DELETE FROM TANIM_KodSozlugu', params: [] },
          ...(payload?.kodRows || []).map((c) => ({
            sql: 'INSERT INTO TANIM_KodSozlugu (tur, kod, aciklama) VALUES (?, ?, ?)',
            params: [c.tur, c.kod, c.aciklama]
          })),
          { sql: 'UPDATE TANIM_Birim SET e_butce = NULL, say2000i = NULL', params: [] },
          ...(payload?.birimUpdates || []).map((lb) => ({
            sql: 'UPDATE TANIM_Birim SET e_butce = ?, say2000i = ? WHERE id = ?',
            params: [lb.e_butce, lb.say2000i, lb.id]
          }))
        ]
        await sqlExecutor.transaction(statements)
        return { saved: true }
      })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_LIST_ASAMALAR, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_LIST_ASAMALAR, async () => {
      return await sqlExecutor.query(
        'SELECT * FROM TANIM_Asama WHERE aktif_mi = 1 ORDER BY asama_sira ASC'
      )
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_GET_STARRED_DOCS,
    (event, payload: { dosyaId: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_GET_STARRED_DOCS, async () => {
        const rows = await sqlExecutor.query<{ starred_docs?: string | null }>(
          'SELECT starred_docs FROM DATA_TeminDosyasi WHERE id = ?',
          [payload.dosyaId]
        )
        return { starredDocs: rows[0]?.starred_docs ?? null }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_SET_STARRED_DOCS,
    (event, payload: { dosyaId: number; starredDocs: string }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_SET_STARRED_DOCS, async () => {
        await sqlExecutor.transaction([
          {
            sql: 'UPDATE DATA_TeminDosyasi SET starred_docs = ? WHERE id = ?',
            params: [payload.starredDocs, payload.dosyaId]
          }
        ])
        return { updated: true }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_DOSYA,
    (event, payload: Record<string, any>) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_DOSYA, async () => {
        await sqlExecutor.transaction([
          {
            sql: 'UPDATE DATA_TeminDosyasi SET status = ?, dosya_acilis_tarihi = ?, son_teklif_verme_tarihi = ?, temin_tarihi = ?, teslim_tarihi = ?, notlar = ? WHERE id = ?',
            params: [
              payload.status,
              payload.acilisTarihi || null,
              payload.sonTeklifTarihi || null,
              payload.teminTarihi || null,
              payload.teslimTarihi || null,
              payload.notlar || null,
              payload.dosyaId
            ]
          }
        ])
        return { updated: true }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_BELGELER,
    (event, payload: { dosyaId: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_BELGELER, async () => {
        return await sqlExecutor.query(
          'SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ?',
          [payload.dosyaId]
        )
      })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_ALL_BELGELER, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_ALL_BELGELER, async () => {
      return await sqlExecutor.query(
        'SELECT id, belge_adi, is_signed, temin_dosya_id FROM DATA_TeminBelge'
      )
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_KOMISYONLAR,
    (event, payload: { dosyaId: number }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_LIST_KOMISYONLAR,
        async () => {
          return await sqlExecutor.query(
            'SELECT * FROM DATA_TeminKomisyon WHERE temin_dosya_id = ? ORDER BY id ASC',
            [payload.dosyaId]
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_TOGGLE_SIGN,
    (event, payload: { belgeId: number; isSigned: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_TOGGLE_SIGN, async () => {
        await sqlExecutor.transaction([
          {
            sql: 'UPDATE DATA_TeminBelge SET is_signed = ? WHERE id = ?',
            params: [payload.isSigned ? 1 : 0, payload.belgeId]
          }
        ])
        return { updated: true }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPSERT_BELGE,
    (
      event,
      payload: { dosyaId: number; belgeAdi: string; isSigned: boolean; existingId?: number }
    ) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPSERT_BELGE, async () => {
        const signedVal = payload.isSigned ? 1 : 0
        if (payload.existingId) {
          await sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminBelge SET is_signed = ? WHERE id = ?',
              params: [signedVal, payload.existingId]
            }
          ])
        } else {
          const today = new Date().toISOString().slice(0, 10)
          await sqlExecutor.transaction([
            {
              sql: 'INSERT INTO DATA_TeminBelge (temin_dosya_id, belge_adi, is_signed, belge_tarihi) VALUES (?, ?, ?, ?)',
              params: [payload.dosyaId, payload.belgeAdi, signedVal, today]
            }
          ])
        }
        return { updated: true }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_BELGE,
    (event, payload: { belgeId: number; patch: Record<string, any> }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_UPDATE_BELGE, async () => {
        const patch = payload?.patch || {}
        const sets: string[] = []
        const params: unknown[] = []
        if (patch.belge_adi !== undefined) {
          sets.push('belge_adi = ?')
          params.push(String(patch.belge_adi).trim())
        }
        if (patch.is_signed !== undefined) {
          sets.push('is_signed = ?')
          params.push(patch.is_signed ? 1 : 0)
        }
        if (patch.belge_tarihi !== undefined) {
          sets.push('belge_tarihi = ?')
          params.push(patch.belge_tarihi || null)
        }
        if (patch.durum !== undefined) {
          sets.push('durum = ?')
          params.push(patch.durum || 'hazirlaniyor')
        }
        if (patch.bekleme_nedeni !== undefined) {
          sets.push('bekleme_nedeni = ?')
          params.push(patch.bekleme_nedeni || null)
        }
        if (sets.length === 0) return { updated: false }
        params.push(payload.belgeId)
        await sqlExecutor.transaction([
          { sql: `UPDATE DATA_TeminBelge SET ${sets.join(', ')} WHERE id = ?`, params }
        ])
        return { updated: true }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_DELETE_BELGE,
    (event, payload: { belgeId: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_TAKIP_DELETE_BELGE, async () => {
        await sqlExecutor.transaction([
          { sql: 'DELETE FROM DATA_TeminBelge WHERE id = ?', params: [payload.belgeId] }
        ])
        return { deleted: true }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_HESAPLAMA_ESASI,
    (event, payload: { dosyaId: number; hesaplamaEsasi: string }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_HESAPLAMA_ESASI,
        async () => {
          await sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET hesaplama_esasi = ? WHERE id = ?',
              params: [payload.hesaplamaEsasi, payload.dosyaId]
            }
          ])
          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_KAYNAK_ID,
    (event, payload: { dosyaId: number; kaynakKayitId: string }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_KAYNAK_ID,
        async () => {
          await sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET kaynak_kayit_id = ?, kayit_kaynagi = COALESCE(kayit_kaynagi, ?) WHERE id = ?',
              params: [payload.kaynakKayitId, 'eski_sistem', payload.dosyaId]
            }
          ])
          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_STAGE_STATUS,
    (event, payload: { dosyaId: number; stageId: number; status: string }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_UPDATE_STAGE_STATUS,
        async () => {
          await sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET durum_asama_id = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              params: [payload.stageId, payload.status, payload.dosyaId]
            }
          ])
          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_TOGGLE_LOCK,
    (event, payload: { dosyaId: number; isLocked: boolean; reason?: string }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_TOGGLE_LOCK, async () => {
        await sqlExecutor.transaction([
          {
            sql: 'UPDATE DATA_TeminDosyasi SET is_locked = ?, lock_reason = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            params: [
              payload.isLocked ? 1 : 0,
              payload.isLocked ? payload.reason || 'Kullanıcı tarafından kilitlendi' : null,
              payload.dosyaId
            ]
          }
        ])
        return { updated: true }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_PERSIST_PROGRESS,
    (
      event,
      payload: {
        dosyaId: number
        nextChecklist: Record<string, boolean>
        targetStageId: number
        targetStatus: string
      }
    ) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.SYSTEM_DOSYA_PERSIST_PROGRESS,
        async () => {
          const rows = await sqlExecutor.query<{ sablon_tercihleri?: string | null }>(
            'SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
            [payload.dosyaId]
          )
          let prefs: Record<string, unknown> = {}
          const raw = rows[0]?.sablon_tercihleri
          if (raw) {
            try {
              const parsed = JSON.parse(raw)
              if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                prefs = parsed
              }
            } catch {
              prefs = {}
            }
          }
          if (Object.keys(payload.nextChecklist || {}).length > 0) {
            prefs.progress_checklist = payload.nextChecklist
          } else {
            delete prefs.progress_checklist
          }
          await sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET sablon_tercihleri = ?, durum_asama_id = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              params: [
                JSON.stringify(prefs),
                payload.targetStageId,
                payload.targetStatus,
                payload.dosyaId
              ]
            }
          ])
          return { updated: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_LIST,
    (event, payload: { limit?: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_LIST, async () => {
        const limit = Math.max(1, Math.min(500, Number(payload?.limit ?? 50)))
        return await sqlExecutor.query(
          `SELECT id, temin_no, ekap_no, konu, isin_aciklamasi, ihale_tipi, ihale_sekli,
                  dosya_acilis_tarihi, son_teklif_verme_tarihi, teslim_tarihi, status, tur
           FROM DATA_TeminDosyasi
           WHERE is_deleted = 0
           ORDER BY COALESCE(dosya_acilis_tarihi, created_at) DESC, id DESC
           LIMIT ?`,
          [limit]
        )
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_SOFT_DELETE,
    (event, payload: { id: number }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_SOFT_DELETE,
        async () => {
          await sqlExecutor.transaction([
            {
              sql: 'UPDATE DATA_TeminDosyasi SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              params: [payload.id]
            }
          ])
          return { deleted: true }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_INSERT,
    (event, row: Record<string, any>) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_INSERT, async () => {
        await sqlExecutor.transaction([
          {
            sql: `INSERT INTO DATA_TeminDosyasi
                  (temin_no, ekap_no, konu, isin_aciklamasi, ihale_tipi, ihale_sekli,
                   dosya_acilis_tarihi, son_teklif_verme_tarihi, teslim_tarihi, status, tur, is_deleted)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
            params: [
              row.dosya_no || null,
              row.dt_no || null,
              row.dosya_adi,
              row.aciklama || null,
              'Doğrudan Temin',
              row.temin_sekli || '22/d',
              row.dosya_acilis_tarihi || null,
              row.son_teklif_verme_tarihi || null,
              row.teslim_tarihi || null,
              row.status,
              row.tur
            ]
          }
        ])
        return { inserted: true }
      })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_UPDATE,
    (event, row: Record<string, any>) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HIZLI_DOSYA_UPDATE, async () => {
        await sqlExecutor.transaction([
          {
            sql: `UPDATE DATA_TeminDosyasi SET
                  temin_no = ?, ekap_no = ?, konu = ?, isin_aciklamasi = ?,
                  ihale_tipi = ?, ihale_sekli = ?,
                  dosya_acilis_tarihi = ?, son_teklif_verme_tarihi = ?, teslim_tarihi = ?,
                  status = ?, tur = ?, updated_at = CURRENT_TIMESTAMP
                  WHERE id = ?`,
            params: [
              row.dosya_no || null,
              row.dt_no || null,
              row.dosya_adi,
              row.aciklama || null,
              'Doğrudan Temin',
              row.temin_sekli || '22/d',
              row.dosya_acilis_tarihi || null,
              row.son_teklif_verme_tarihi || null,
              row.teslim_tarihi || null,
              row.status,
              row.tur,
              row.id
            ]
          }
        ])
        return { updated: true }
      })
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_LIST_DOSSIERS, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_LIST_DOSSIERS, async () => {
      return await sqlExecutor.query(
        `SELECT id, temin_no, ekap_no, konu, butce_yili, durum_asama_id, yaklasik_maliyet, created_at,
                kayit_kaynagi, kaynak_kayit_id, is_locked, lock_reason
         FROM DATA_TeminDosyasi
         WHERE is_deleted = 0
         ORDER BY id DESC
         LIMIT 1000`
      )
    })
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_SEARCH_DOSSIERS,
    (event, payload: { query?: string }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_SEARCH_DOSSIERS,
        async () => {
          const q = String(payload?.query ?? '').trim()
          if (!q) return []
          const pattern = `%${q}%`
          return await sqlExecutor.query(
            `SELECT id, temin_no, ekap_no, konu, butce_yili, durum_asama_id, yaklasik_maliyet, created_at,
                    kayit_kaynagi, kaynak_kayit_id, is_locked, lock_reason
             FROM DATA_TeminDosyasi
             WHERE is_deleted = 0 AND (temin_no LIKE ? OR ekap_no LIKE ? OR konu LIKE ?)
             ORDER BY id DESC
             LIMIT 50`,
            [pattern, pattern, pattern]
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_EXECUTE_TX,
    (event, payload: { queries: Array<{ sql: string; params?: unknown[] }> }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SYSTEM_HARICI_EXECUTE_TX, async () => {
        const queries = Array.isArray(payload?.queries) ? payload.queries : []
        if (queries.length > 0) {
          await sqlExecutor.transaction(
            queries.map((q) => ({ sql: q.sql, params: q.params ?? [] }))
          )
        }
        const idRows = await sqlExecutor.query<{ id: number }>('SELECT last_insert_rowid() as id')
        const id = Number(idRows[0]?.id ?? 0)
        return { rootInsertRowid: id, lastInsertRowid: id }
      })
  )
}
