import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteAuditDeskRepository,
  type DenetimMasasiToggleCompletedInputDto,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface DenetimMasasiIpcDeps {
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
 * `@temin360/direct-procurement-core` içindeki `SqliteAuditDeskRepository`'den gelir.
 */
export function registerDenetimMasasiIpc(deps: DenetimMasasiIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteAuditDeskRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.DENETIM_MASASI_LOAD_OVERVIEW, (event) =>
    handleSafeMainQuery(event, C.DENETIM_MASASI_LOAD_OVERVIEW, () => repo.loadOverview())
  )

  targetIpc.handle(
    C.DENETIM_MASASI_LOAD_DOSYA_DETAIL,
    (event, params: { dosyaId: number }) =>
      handleSafeMainQuery(event, C.DENETIM_MASASI_LOAD_DOSYA_DETAIL, () =>
        repo.loadDosyaDetail(params?.dosyaId)
      )
  )

  targetIpc.handle(
    C.DENETIM_MASASI_TOGGLE_DOSYA_COMPLETED,
    (event, input: DenetimMasasiToggleCompletedInputDto) =>
      handleSafeMainQuery(event, C.DENETIM_MASASI_TOGGLE_DOSYA_COMPLETED, () =>
        repo.toggleDosyaCompleted(input)
      )
  )
}
