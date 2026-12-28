import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteOkasCodeRepository,
  type IpcMainLike,
  type OkasKodDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface OkasKodIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerOkasKodIpc(deps: OkasKodIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteOkasCodeRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.OKASKOD_LIST, (event) =>
    handleSafeMainQuery<OkasKodDto[]>(event, IPC_PROCUREMENT_CHANNELS.OKASKOD_LIST, () =>
      repo.list()
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.OKASKOD_ADD, (event, kayit: Omit<OkasKodDto, 'id'>) =>
    handleSafeMainQuery<{ changes: number }>(event, IPC_PROCUREMENT_CHANNELS.OKASKOD_ADD, () =>
      repo.add(kayit)
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.OKASKOD_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery<{ deleted: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.OKASKOD_DELETE,
      () => repo.delete(payload.id)
    )
  )
}
