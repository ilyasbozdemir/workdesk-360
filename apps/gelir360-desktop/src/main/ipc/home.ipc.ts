import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteHomeRepository,
  type HomeDashboardStatsInputDto,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface HomeIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

/**
 * İnce IPC adaptörü: tüm dashboard/istatistik SQL sorguları
 * `@temin360/direct-procurement-core` içindeki `SqliteHomeRepository`'den gelir.
 */
export function registerHomeIpc(deps: HomeIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteHomeRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(
    C.HOME_GET_DASHBOARD_STATS,
    (event, input?: HomeDashboardStatsInputDto) =>
      handleSafeMainQuery(event, C.HOME_GET_DASHBOARD_STATS, () => repo.getDashboardStats(input))
  )

  targetIpc.handle(C.HOME_GET_ACTIVE_DOSYA_SUMMARY, (event, params: { dossierId: number }) =>
    handleSafeMainQuery(event, C.HOME_GET_ACTIVE_DOSYA_SUMMARY, () =>
      repo.getActiveDosyaSummary(params)
    )
  )

  targetIpc.handle(C.HOME_LIST_ANNOUNCEMENTS_DATA, (event) =>
    handleSafeMainQuery(event, C.HOME_LIST_ANNOUNCEMENTS_DATA, () => repo.listAnnouncementsData())
  )

  targetIpc.handle(C.HOME_GET_REFERENCE_META, (event) =>
    handleSafeMainQuery(event, C.HOME_GET_REFERENCE_META, () => repo.getReferenceMeta())
  )

  targetIpc.handle(C.HOME_LIST_PRICE_RESEARCH_TABLE, (event) =>
    handleSafeMainQuery(event, C.HOME_LIST_PRICE_RESEARCH_TABLE, () =>
      repo.listPriceResearchTable()
    )
  )
}
