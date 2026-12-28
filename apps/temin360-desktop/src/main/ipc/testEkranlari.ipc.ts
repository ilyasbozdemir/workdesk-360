import {
  IPC_PROCUREMENT_CHANNELS,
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

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.TEST_EKRANLARI_LIST_SNAPSHOTS,
    (event, payload: { dosyaId?: number }) =>
      handleSafeMainQuery(
        event,
        IPC_PROCUREMENT_CHANNELS.TEST_EKRANLARI_LIST_SNAPSHOTS,
        async () => {
          const dosyaId = Number(payload?.dosyaId)
          if (!Number.isFinite(dosyaId) || dosyaId <= 0) return []
          return await sqlExecutor.query(
            `SELECT *
             FROM DATA_TeminBelgeSnapshot
             WHERE dosya_id = ?
               AND is_deleted = 0
             ORDER BY updated_at DESC`,
            [dosyaId]
          )
        }
      )
  )
}
