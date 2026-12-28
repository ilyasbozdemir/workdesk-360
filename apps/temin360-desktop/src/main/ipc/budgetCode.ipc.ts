import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteBudgetCodeRepository,
  type ButceKodInputDto,
  type ButceKodUpdateInputDto,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface ButceKodIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

/**
 * İnce IPC adaptörü: tüm SQL sorguları, seed ve doğrulamalar
 * `@temin360/direct-procurement-core` içindeki `SqliteBudgetCodeRepository`'den gelir.
 */
export function registerButceKodIpc(deps: ButceKodIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteBudgetCodeRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.BUTCEKOD_LIST, (event) =>
    handleSafeMainQuery(event, C.BUTCEKOD_LIST, () => repo.list())
  )

  targetIpc.handle(C.BUTCEKOD_CREATE, (event, input: ButceKodInputDto) =>
    handleSafeMainQuery(event, C.BUTCEKOD_CREATE, () => repo.create(input))
  )

  targetIpc.handle(C.BUTCEKOD_UPDATE, (event, input: ButceKodUpdateInputDto) =>
    handleSafeMainQuery(event, C.BUTCEKOD_UPDATE, () => repo.update(input))
  )

  targetIpc.handle(C.BUTCEKOD_DELETE, (event, params: { id: number }) =>
    handleSafeMainQuery(event, C.BUTCEKOD_DELETE, () => repo.delete(params))
  )
}
