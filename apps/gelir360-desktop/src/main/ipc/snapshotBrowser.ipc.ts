import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteSnapshotBrowserRepository,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface TestEkranlariIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerTestEkranlariIpc(deps: TestEkranlariIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteSnapshotBrowserRepository(sqlExecutor)

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.TEST_EKRANLARI_LIST_SNAPSHOTS,
    (event, payload: { dosyaId?: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.TEST_EKRANLARI_LIST_SNAPSHOTS, () =>
        repo.listSnapshots(payload?.dosyaId)
      )
  )
}
