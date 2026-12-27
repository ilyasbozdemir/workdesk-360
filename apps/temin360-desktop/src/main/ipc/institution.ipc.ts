import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteInstitutionRepository,
  type IpcMainLike,
  type KurumDto,
  type KurumSaveInputDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface KurumIpcDeps {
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
 * `@temin360/direct-procurement-core` içindeki `SqliteInstitutionRepository`'den gelir.
 */
export function registerKurumIpc(deps: KurumIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteInstitutionRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.KURUM_GET, (event, params?: { id?: number }) =>
    handleSafeMainQuery(event, C.KURUM_GET, () => repo.get(params))
  )

  targetIpc.handle(C.KURUM_LIST, (event) =>
    handleSafeMainQuery(event, C.KURUM_LIST, () => repo.list())
  )

  targetIpc.handle(C.KURUM_SAVE, (event, params: KurumSaveInputDto) =>
    handleSafeMainQuery(event, C.KURUM_SAVE, () => repo.save(params))
  )

  targetIpc.handle(C.KURUM_CREATE, (event, input: Partial<KurumDto>) =>
    handleSafeMainQuery(event, C.KURUM_CREATE, () => repo.create(input))
  )

  targetIpc.handle(
    C.KURUM_DELETE,
    (event, params: { id: number; activeKurumId?: number | null }) =>
      handleSafeMainQuery(event, C.KURUM_DELETE, () => repo.delete(params))
  )

  targetIpc.handle(C.KURUM_LIST_BUTCE_ODENEK, (event, params?: { butceYili?: number }) =>
    handleSafeMainQuery(event, C.KURUM_LIST_BUTCE_ODENEK, () => repo.listButceOdenek(params))
  )

  targetIpc.handle(C.KURUM_DELETE_BUTCE_ODENEK, (event, params: { id: number }) =>
    handleSafeMainQuery(event, C.KURUM_DELETE_BUTCE_ODENEK, () => repo.deleteButceOdenek(params))
  )

  targetIpc.handle(C.KURUM_LIST_KOD_SOZLUGU, (event) =>
    handleSafeMainQuery(event, C.KURUM_LIST_KOD_SOZLUGU, () => repo.listKodSozlugu())
  )
}
