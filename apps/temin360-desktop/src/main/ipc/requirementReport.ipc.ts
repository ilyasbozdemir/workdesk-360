import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteRequirementReportRepository,
  type IhtiyacRaporuKalemInput,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainDb, MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface IhtiyacRaporuIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  getDb?: () => MainDb
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

/**
 * İnce IPC adaptörü: tüm SQL sorguları ve tablo hazırlama
 * `@temin360/direct-procurement-core` içindeki `SqliteRequirementReportRepository`'den gelir.
 */
export function registerIhtiyacRaporuIpc(deps: IhtiyacRaporuIpcDeps): void {
  const { targetIpc, sqlExecutor, getDb, handleSafeMainQuery } = deps
  const execDdl = getDb
    ? (sql: string): void => {
        const db = getDb()
        if (typeof db.exec === 'function') {
          db.exec(sql)
        } else {
          db.prepare(sql).run()
        }
      }
    : undefined
  const repo = new SqliteRequirementReportRepository(sqlExecutor, execDdl)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.IHTIYAC_RAPORU_LIST, (event, filters?: Record<string, unknown>) =>
    handleSafeMainQuery(event, C.IHTIYAC_RAPORU_LIST, () => repo.list(filters))
  )

  targetIpc.handle(C.IHTIYAC_RAPORU_GET, (event, params: { id: number }) =>
    handleSafeMainQuery(event, C.IHTIYAC_RAPORU_GET, () => repo.getById(params?.id))
  )

  targetIpc.handle(C.IHTIYAC_RAPORU_GET_KALEMLER, (event, params: { raporId: number }) =>
    handleSafeMainQuery(event, C.IHTIYAC_RAPORU_GET_KALEMLER, () =>
      repo.getKalemler(params?.raporId)
    )
  )

  targetIpc.handle(C.IHTIYAC_RAPORU_NEXT_NO, (event, params?: { year?: number }) =>
    handleSafeMainQuery(event, C.IHTIYAC_RAPORU_NEXT_NO, () => repo.getNextRaporNo(params?.year))
  )

  targetIpc.handle(
    C.IHTIYAC_RAPORU_CREATE,
    (event, params: { rapor: Record<string, unknown>; kalemler?: IhtiyacRaporuKalemInput[] }) =>
      handleSafeMainQuery(event, C.IHTIYAC_RAPORU_CREATE, () => repo.create(params))
  )

  targetIpc.handle(
    C.IHTIYAC_RAPORU_UPDATE,
    (
      event,
      params: { id: number; rapor: Record<string, unknown>; kalemler?: IhtiyacRaporuKalemInput[] }
    ) => handleSafeMainQuery(event, C.IHTIYAC_RAPORU_UPDATE, () => repo.update(params))
  )

  targetIpc.handle(
    C.IHTIYAC_RAPORU_SAVE_KALEMLER,
    (event, params: { raporId: number; kalemler: IhtiyacRaporuKalemInput[] }) =>
      handleSafeMainQuery(event, C.IHTIYAC_RAPORU_SAVE_KALEMLER, () => repo.saveKalemler(params))
  )

  targetIpc.handle(C.IHTIYAC_RAPORU_DELETE, (event, params: { id: number }) =>
    handleSafeMainQuery(event, C.IHTIYAC_RAPORU_DELETE, () => repo.delete(params?.id))
  )

  targetIpc.handle(C.IHTIYAC_RAPORU_DUPLICATE, (event, params: { id: number }) =>
    handleSafeMainQuery(event, C.IHTIYAC_RAPORU_DUPLICATE, () => repo.duplicate(params?.id))
  )

  targetIpc.handle(
    C.IHTIYAC_RAPORU_SAVE_SNAPSHOT,
    (event, params: { raporId: number; templateId: string; data: Record<string, unknown> }) =>
      handleSafeMainQuery(event, C.IHTIYAC_RAPORU_SAVE_SNAPSHOT, () => repo.saveSnapshot(params))
  )

  targetIpc.handle(
    C.IHTIYAC_RAPORU_LINK_TO_DOSYA,
    (
      event,
      params: {
        raporId: number
        dosyaId: number
        options?: { copyItemsToDosya?: boolean; transferMode?: string }
      }
    ) => handleSafeMainQuery(event, C.IHTIYAC_RAPORU_LINK_TO_DOSYA, () => repo.linkToDosya(params))
  )

  targetIpc.handle(C.IHTIYAC_RAPORU_UNLINK_FROM_DOSYA, (event, params: { raporId: number }) =>
    handleSafeMainQuery(event, C.IHTIYAC_RAPORU_UNLINK_FROM_DOSYA, () =>
      repo.unlinkFromDosya(params?.raporId)
    )
  )

  targetIpc.handle(C.IHTIYAC_RAPORU_DOSYA_OPTIONS, (event) =>
    handleSafeMainQuery(event, C.IHTIYAC_RAPORU_DOSYA_OPTIONS, () => repo.listDosyaOptions())
  )

  targetIpc.handle(C.IHTIYAC_RAPORU_LINKED_FOR_DOSYA, (event, params: { dosyaId: number }) =>
    handleSafeMainQuery(event, C.IHTIYAC_RAPORU_LINKED_FOR_DOSYA, () =>
      repo.getLinkedForDosya(params?.dosyaId)
    )
  )
}
