import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteConstructionItemRepository,
  type IpcMainLike,
  type PozItemDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface PozlarIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerPozlarIpc(deps: PozlarIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteConstructionItemRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.POZ_LIST, (event) =>
    handleSafeMainQuery<PozItemDto[]>(event, IPC_PROCUREMENT_CHANNELS.POZ_LIST, () => repo.list())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.POZ_ADD, (event, kayit: Omit<PozItemDto, 'id'>) =>
    handleSafeMainQuery<{ changes: number }>(event, IPC_PROCUREMENT_CHANNELS.POZ_ADD, () =>
      repo.add(kayit)
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.POZ_UPDATE,
    (event, payload: { id: number; data: Partial<PozItemDto> }) =>
      handleSafeMainQuery<{ changes: number }>(event, IPC_PROCUREMENT_CHANNELS.POZ_UPDATE, () =>
        repo.update(payload.id, payload.data)
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.POZ_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery<{ deleted: boolean }>(event, IPC_PROCUREMENT_CHANNELS.POZ_DELETE, () =>
      repo.delete(payload.id)
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.POZ_BULK_ADD,
    (event, payload: { items: Array<Omit<PozItemDto, 'id'>> }) =>
      handleSafeMainQuery<{ successCount: number; total: number }>(
        event,
        IPC_PROCUREMENT_CHANNELS.POZ_BULK_ADD,
        () => repo.bulkAdd(payload?.items ?? [])
      )
  )
}
