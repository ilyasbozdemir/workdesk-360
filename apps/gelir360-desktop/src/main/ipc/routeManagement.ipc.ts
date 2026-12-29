import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteRouteManagementRepository,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface RotaYonetimiIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerRotaYonetimiIpc(deps: RotaYonetimiIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteRouteManagementRepository(sqlExecutor)

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.ROTA_GET_BOOTSTRAP_DATA,
    (event, payload: { dosyaId?: number | null }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.ROTA_GET_BOOTSTRAP_DATA, () =>
        repo.getBootstrapData(payload?.dosyaId)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.ROTA_AUTO_LINK_DOSYA_BIRIM,
    (
      event,
      payload: {
        dosyaId: number
        birimAdi: string
        antetEkSatir: string
        sunumMakami: string
        ihtiyacYeriEki: string
      }
    ) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.ROTA_AUTO_LINK_DOSYA_BIRIM, () =>
        repo.autoLinkDosyaBirim(payload)
      )
  )
}
