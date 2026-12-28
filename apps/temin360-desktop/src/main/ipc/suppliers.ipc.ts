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
