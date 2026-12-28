import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteMarketResearchRepository,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface PfaIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerPfaIpc(deps: PfaIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteMarketResearchRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.PFA_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.PFA_LIST, () => repo.pfaList())
  )
}
