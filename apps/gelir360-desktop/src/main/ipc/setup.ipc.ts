import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteSetupRepository,
  type IpcMainLike,
  type KurulumApplySetupInputDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface KurulumIpcDeps {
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
 * `@temin360/direct-procurement-core` içindeki `SqliteSetupRepository`'den gelir.
 */
export function registerKurulumIpc(deps: KurulumIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteSetupRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.KURULUM_SYNC_AND_FETCH_TAKIP, (event) =>
    handleSafeMainQuery(event, C.KURULUM_SYNC_AND_FETCH_TAKIP, () => repo.syncAndFetchTakip())
  )

  targetIpc.handle(C.KURULUM_DISMISS, (event) =>
    handleSafeMainQuery(event, C.KURULUM_DISMISS, () => repo.dismiss())
  )

  targetIpc.handle(C.KURULUM_COMPLETE, (event) =>
    handleSafeMainQuery(event, C.KURULUM_COMPLETE, () => repo.complete())
  )

  targetIpc.handle(
    C.KURULUM_CHECK_SETUP_STATUS,
    (event, input?: { sessionDismissed?: boolean }) =>
      handleSafeMainQuery(event, C.KURULUM_CHECK_SETUP_STATUS, () => repo.checkSetupStatus(input))
  )

  targetIpc.handle(C.KURULUM_APPLY_SETUP, (event, input: KurulumApplySetupInputDto) =>
    handleSafeMainQuery(event, C.KURULUM_APPLY_SETUP, () => repo.applySetup(input))
  )
}
