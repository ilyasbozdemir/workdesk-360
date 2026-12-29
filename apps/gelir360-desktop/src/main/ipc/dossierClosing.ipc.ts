import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteDossierClosingRepository,
  type ClosingCloseInputDto,
  type ClosingSetLockInputDto,
  type ClosingUpdateEkapInputDto,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface DosyaKapatmaIpcDeps {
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
 * `@temin360/direct-procurement-core` içindeki `SqliteDossierClosingRepository`'den gelir.
 */
export function registerDosyaKapatmaIpc(deps: DosyaKapatmaIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteDossierClosingRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.CLOSING_LIST_DOSSIERS, (event) =>
    handleSafeMainQuery(event, C.CLOSING_LIST_DOSSIERS, () => repo.listDossiers())
  )

  targetIpc.handle(C.CLOSING_SET_LOCK, (event, params: ClosingSetLockInputDto) =>
    handleSafeMainQuery(event, C.CLOSING_SET_LOCK, () => repo.setLock(params))
  )

  targetIpc.handle(C.CLOSING_CLOSE, (event, params: ClosingCloseInputDto) =>
    handleSafeMainQuery(event, C.CLOSING_CLOSE, () => repo.close(params))
  )

  targetIpc.handle(C.CLOSING_UPDATE_EKAP, (event, params: ClosingUpdateEkapInputDto) =>
    handleSafeMainQuery(event, C.CLOSING_UPDATE_EKAP, () => repo.updateEkap(params))
  )

  targetIpc.handle(C.CLOSING_NORMALIZE_TEMIN_NOS, (event) =>
    handleSafeMainQuery(event, C.CLOSING_NORMALIZE_TEMIN_NOS, () => repo.normalizeTeminNos())
  )
}
