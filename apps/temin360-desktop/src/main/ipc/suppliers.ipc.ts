import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteSuppliersRepository,
  type IpcMainLike,
  type SupplierMergeInputDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface SuppliersIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

/**
 * İnce IPC adaptörü: tüm SQL sorguları ve doğrulamalar
 * `@temin360/direct-procurement-core` içindeki `SqliteSuppliersRepository`'den gelir.
 */
export function registerSuppliersIpc(deps: SuppliersIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteSuppliersRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.SUPPLIERS_LIST_MATCHING_DATA, (event) =>
    handleSafeMainQuery(event, C.SUPPLIERS_LIST_MATCHING_DATA, () => repo.listMatchingData())
  )

  targetIpc.handle(C.SUPPLIERS_LIST_ATTACHED_DOSSIERS, (event, params: { supplierId?: number }) =>
    handleSafeMainQuery(event, C.SUPPLIERS_LIST_ATTACHED_DOSSIERS, () =>
      repo.listAttachedDossiers(params)
    )
  )

  targetIpc.handle(C.SUPPLIERS_MERGE, (event, params: SupplierMergeInputDto) =>
    handleSafeMainQuery(event, C.SUPPLIERS_MERGE, () => repo.merge(params))
  )

  targetIpc.handle(C.SUPPLIERS_ASSIGN_CODE, (event, params: { supplierId?: number }) =>
    handleSafeMainQuery(event, C.SUPPLIERS_ASSIGN_CODE, () => repo.assignCode(params))
  )

  targetIpc.handle(C.SUPPLIERS_DELETE_STUB, (event, params: { supplierId?: number }) =>
    handleSafeMainQuery(event, C.SUPPLIERS_DELETE_STUB, () => repo.deleteStub(params))
  )

  targetIpc.handle(C.SUPPLIERS_AUTO_ASSIGN_CODES, (event) =>
    handleSafeMainQuery(event, C.SUPPLIERS_AUTO_ASSIGN_CODES, () => repo.autoAssignCodes())
  )

  targetIpc.handle(C.SUPPLIERS_SYNC_ORPHAN_BIDS, (event) =>
    handleSafeMainQuery(event, C.SUPPLIERS_SYNC_ORPHAN_BIDS, () => repo.syncOrphanBids())
  )

  targetIpc.handle(C.SUPPLIERS_LIST_HISTORY, (event, params: { supplierId?: number }) =>
    handleSafeMainQuery(event, C.SUPPLIERS_LIST_HISTORY, () => repo.listHistory(params))
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SUPPLIERS_MERGE,
    (event, params: SupplierMergeInputDto) =>
      handleSafeMainQuery<SupplierMergeResultDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.SUPPLIERS_MERGE,
        async () => {
          const sourceId = validatePositiveId(params?.sourceId, 'kaynak firma kimliği')
          const targetId = validatePositiveId(params?.targetId, 'hedef firma kimliği')
          if (sourceId === targetId) {
            throw new Error('Bir firma kendisiyle birleştirilemez.')
          }

          const sourceRows = await sqlExecutor.query<Record<string, unknown>>(
            'SELECT * FROM TANIM_Firma WHERE id = ? LIMIT 1',
            [sourceId]
          )
          const targetRows = await sqlExecutor.query<Record<string, unknown>>(
            'SELECT * FROM TANIM_Firma WHERE id = ? LIMIT 1',
            [targetId]
          )
          const stub = sourceRows[0]
          const master = targetRows[0]
          if (!stub || !master) {
            throw new Error('Geçerli bir kaynak ve hedef firma bulunamadı.')
          }

          const tableRows = await sqlExecutor.query<{ name: string }>(
            "SELECT name FROM sqlite_master WHERE type = 'table'"
          )
          const existingTables = new Set(tableRows.map((r) => r.name))

          const txQueries: Array<{ sql: string; params: unknown[] }> = []

          if (existingTables.has('DATA_TeminFirma')) {
            txQueries.push({
              sql: `UPDATE DATA_TeminFirma
                    SET firma_id = ?,
                        unvan = COALESCE(NULLIF(?, ''), unvan),
                        vergi_no = COALESCE(NULLIF(?, ''), vergi_no)
                    WHERE firma_id = ?`,
              params: [master.id, master.unvan ?? '', master.vergi_no || null, stub.id]
            })
          }

          if (existingTables.has('DATA_TeminDosyasi')) {
            txQueries.push({
              sql: `UPDATE DATA_TeminDosyasi SET firma_id = ? WHERE firma_id = ?`,
              params: [master.id, stub.id]
            })
          }

          if (existingTables.has('TANIM_FirmaIletisimNotu')) {
            txQueries.push({
              sql: `UPDATE TANIM_FirmaIletisimNotu SET firma_id = ? WHERE firma_id = ?`,
              params: [master.id, stub.id]
            })
          }

          if (existingTables.has('DATA_IhaleFirma')) {
            txQueries.push({
              sql: `UPDATE DATA_IhaleFirma
                    SET firma_id = ?,
                        unvan = COALESCE(NULLIF(?, ''), unvan),
                        vergi_no = COALESCE(NULLIF(?, ''), vergi_no)
                    WHERE firma_id = ?`,
              params: [master.id, master.unvan ?? '', master.vergi_no || null, stub.id]
            })
          }

          if (existingTables.has('DATA_IhaleDosyasi')) {
            txQueries.push({
              sql: `UPDATE DATA_IhaleDosyasi SET firma_id = ? WHERE firma_id = ?`,
              params: [master.id, stub.id]
            })
          }

          txQueries.push({
            sql: `UPDATE TANIM_Firma
                  SET telefon = CASE WHEN (telefon IS NULL OR TRIM(telefon) = '') THEN ? ELSE telefon END,
                      email = CASE WHEN (email IS NULL OR TRIM(email) = '') THEN ? ELSE email END,
                      adres = CASE WHEN (adres IS NULL OR TRIM(adres) = '') THEN ? ELSE adres END,
                      il = CASE WHEN (il IS NULL OR TRIM(il) = '') THEN ? ELSE il END,
                      ilce = CASE WHEN (ilce IS NULL OR TRIM(ilce) = '') THEN ? ELSE ilce END
                  WHERE id = ?`,
            params: [
              stub.telefon || null,
              stub.email || null,
              stub.adres || null,
              stub.il || null,
              stub.ilce || null,
              master.id
            ]
          })

          txQueries.push({
            sql: 'DELETE FROM TANIM_Firma WHERE id = ?',
            params: [stub.id]
          })

          await sqlExecutor.transaction(txQueries)
          return { merged: true, sourceId, targetId }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SUPPLIERS_ASSIGN_CODE,
    (event, params: { supplierId?: number }) =>
      handleSafeMainQuery<SupplierAssignCodeResultDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.SUPPLIERS_ASSIGN_CODE,
        async () => {
          const supplierId = validatePositiveId(params?.supplierId, 'firma kimliği')
          const codeRows = await sqlExecutor.query<{ firma_kodu: string }>(
            `SELECT firma_kodu FROM TANIM_Firma WHERE firma_kodu GLOB '[0-9][0-9][0-9][0-9]' ORDER BY CAST(firma_kodu AS INTEGER) DESC LIMIT 1`
          )
          const nextNum =
            codeRows.length > 0 ? (parseInt(codeRows[0].firma_kodu, 10) || 0) + 1 : 1
          const nextCode = String(nextNum).padStart(4, '0')

          await sqlExecutor.transaction([
            {
              sql: 'UPDATE TANIM_Firma SET firma_kodu = ? WHERE id = ?',
              params: [nextCode, supplierId]
            }
          ])
          return { supplierId, code: nextCode }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SUPPLIERS_DELETE_STUB,
    (event, params: { supplierId?: number }) =>
      handleSafeMainQuery<SupplierDeleteResultDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.SUPPLIERS_DELETE_STUB,
        async () => {
          const supplierId = validatePositiveId(params?.supplierId, 'firma kimliği')
          await sqlExecutor.transaction([
            {
              sql: 'DELETE FROM TANIM_Firma WHERE id = ?',
              params: [supplierId]
            }
          ])
          return { deleted: true, supplierId }
        }
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SUPPLIERS_AUTO_ASSIGN_CODES, (event) =>
    handleSafeMainQuery<SupplierAutoAssignCodesResultDto>(
      event,
      IPC_PROCUREMENT_CHANNELS.SUPPLIERS_AUTO_ASSIGN_CODES,
      async () => {
        const existingCodeRows = await sqlExecutor.query<{ firma_kodu: string }>(
          "SELECT firma_kodu FROM TANIM_Firma WHERE firma_kodu GLOB '[0-9][0-9][0-9][0-9]'"
        )
        let maxNum = 0
        for (const row of existingCodeRows) {
          const n = parseInt(row.firma_kodu, 10)
          if (!Number.isNaN(n) && n > maxNum) maxNum = n
        }

        const stubs = await sqlExecutor.query<{ id: number }>(
          "SELECT id FROM TANIM_Firma WHERE firma_kodu IS NULL OR TRIM(firma_kodu) = '' OR TRIM(firma_kodu) = '0000' ORDER BY id ASC"
        )
        if (stubs.length === 0) {
          return { assignedCount: 0 }
        }

        const txQueries = stubs.map((s) => {
          maxNum += 1
          return {
            sql: 'UPDATE TANIM_Firma SET firma_kodu = ? WHERE id = ?',
            params: [String(maxNum).padStart(4, '0'), s.id]
          }
        })
        await sqlExecutor.transaction(txQueries)
        return { assignedCount: stubs.length }
      }
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SUPPLIERS_SYNC_ORPHAN_BIDS, (event) =>
    handleSafeMainQuery<SupplierSyncOrphanBidsResultDto>(
      event,
      IPC_PROCUREMENT_CHANNELS.SUPPLIERS_SYNC_ORPHAN_BIDS,
      async () => {
        const countRows = await sqlExecutor.query<{ count: number }>(
          `SELECT COUNT(*) as count
           FROM DATA_TeminFirma
           WHERE (firma_id IS NULL OR firma_id = 0)
           AND EXISTS (
             SELECT 1 FROM TANIM_Firma f
             WHERE LOWER(TRIM(f.unvan)) = LOWER(TRIM(DATA_TeminFirma.unvan))
           )`
        )
        const updatedCount = Number(countRows[0]?.count ?? 0)
        if (updatedCount > 0) {
          await sqlExecutor.transaction([
            {
              sql: `UPDATE DATA_TeminFirma
               SET firma_id = (
                 SELECT f.id FROM TANIM_Firma f
                 WHERE LOWER(TRIM(f.unvan)) = LOWER(TRIM(DATA_TeminFirma.unvan))
                 LIMIT 1
               )
               WHERE (firma_id IS NULL OR firma_id = 0)
               AND EXISTS (
                 SELECT 1 FROM TANIM_Firma f
                 WHERE LOWER(TRIM(f.unvan)) = LOWER(TRIM(DATA_TeminFirma.unvan))
               )`
            }
          ])
        }
        return { updatedCount }
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SUPPLIERS_LIST_HISTORY,
    (event, params: { supplierId?: number }) =>
      handleSafeMainQuery<SupplierHistoryRecordDto[]>(
        event,
        IPC_PROCUREMENT_CHANNELS.SUPPLIERS_LIST_HISTORY,
        async () => {
          const supplierId = validatePositiveId(params?.supplierId, 'firma kimliği')
          return await sqlExecutor.query<SupplierHistoryRecordDto>(
            `SELECT
              d.id as dosya_id,
              d.temin_no,
              d.konu,
              d.tur,
              d.dosya_acilis_tarihi,
              d.temin_tarihi,
              d.status,
              d.yaklasik_maliyet,
              d.firma_id as firma_id_kazanan,
              ROUND(COALESCE(df.teklif_toplami_kurus, 0) / 100.0, 2) as teklif_toplami,
              CASE WHEN df.teklif_durumu = 'Kazandı' THEN 1 ELSE 0 END as kazandi_mi,
              df.teklif_durumu,
              df.davet_tarihi,
              COALESCE(winner.unvan, '') as firma_unvan_kazanan
            FROM DATA_TeminFirma df
            JOIN DATA_TeminDosyasi d ON df.temin_dosya_id = d.id
            LEFT JOIN TANIM_Firma winner ON d.firma_id = winner.id
            WHERE df.firma_id = ? AND d.is_deleted = 0
            ORDER BY d.dosya_acilis_tarihi DESC, d.id DESC`,
            [supplierId]
          )
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.SUPPLIERS_LIST_DOSSIER_ITEMS,
    C.SUPPLIERS_LIST_DOSSIER_ITEMS,
    (event, params: { dossierId?: number; supplierId?: number }) =>
      handleSafeMainQuery(event, C.SUPPLIERS_LIST_DOSSIER_ITEMS, () =>
        repo.listDossierItems(params)
      )
  )

  targetIpc.handle(C.SUPPLIERS_LIST_WON_DOSSIERS, (event, params: { supplierId?: number }) =>
    handleSafeMainQuery(event, C.SUPPLIERS_LIST_WON_DOSSIERS, () => repo.listWonDossiers(params))
  )
}
