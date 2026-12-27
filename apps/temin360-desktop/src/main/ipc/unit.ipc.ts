import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteUnitRepository,
  type AddPersonelToBirimDto,
  type AssignPersonelToBirimDto,
  type BirimInputDto,
  type BirimUpdateInputDto,
  type IpcMainLike,
  type RemovePersonelFromBirimDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface BirimlerIpcDeps {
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
 * `@temin360/direct-procurement-core` içindeki `SqliteUnitRepository`'den gelir.
 */
export function registerBirimlerIpc(deps: BirimlerIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteUnitRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.BIRIMLER_LIST, (event) =>
    handleSafeMainQuery(event, C.BIRIMLER_LIST, () => repo.list())
  )

  targetIpc.handle(C.BIRIMLER_LIST_PERSONEL, (event) =>
    handleSafeMainQuery(event, C.BIRIMLER_LIST_PERSONEL, () => repo.listPersonel())
  )

  targetIpc.handle(C.BIRIMLER_LIST_KURUMSAL_KODLAR, (event) =>
    handleSafeMainQuery(event, C.BIRIMLER_LIST_KURUMSAL_KODLAR, () => repo.listKurumsalKodlar())
  )

  targetIpc.handle(C.BIRIMLER_CREATE, (event, input: BirimInputDto) =>
    handleSafeMainQuery(event, C.BIRIMLER_CREATE, () => repo.create(input))
  )

  targetIpc.handle(C.BIRIMLER_UPDATE, (event, params: BirimUpdateInputDto) =>
    handleSafeMainQuery(event, C.BIRIMLER_UPDATE, () => repo.update(params))
  )

  targetIpc.handle(C.BIRIMLER_DELETE, (event, params: { id: number }) =>
    handleSafeMainQuery(event, C.BIRIMLER_DELETE, () => repo.delete(params))
  )

  targetIpc.handle(C.BIRIMLER_ADD_PERSONEL, (event, input: AddPersonelToBirimDto) =>
    handleSafeMainQuery(event, C.BIRIMLER_ADD_PERSONEL, () => repo.addPersonel(input))
  )

  targetIpc.handle(C.BIRIMLER_ASSIGN_PERSONEL, (event, input: AssignPersonelToBirimDto) =>
    handleSafeMainQuery(event, C.BIRIMLER_ASSIGN_PERSONEL, () => repo.assignPersonel(input))
  )

  targetIpc.handle(C.BIRIMLER_REMOVE_PERSONEL, (event, input: RemovePersonelFromBirimDto) =>
    handleSafeMainQuery(event, C.BIRIMLER_REMOVE_PERSONEL, () => repo.removePersonel(input))
  )
}
