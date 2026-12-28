import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteMovableCodeRepository,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface TasinirKodIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerTasinirKodIpc(deps: TasinirKodIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteMovableCodeRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.TASINIRKOD_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.TASINIRKOD_LIST, () => repo.list())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.TASINIRKOD_ADD, (event, kod: Record<string, any>) =>
    handleSafeMainQuery<{ changes: number }>(event, IPC_PROCUREMENT_CHANNELS.TASINIRKOD_ADD, () =>
      repo.add(kod)
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.TASINIRKOD_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery<{ deleted: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.TASINIRKOD_DELETE,
      () => repo.delete(payload.id)
    )
  )
}
