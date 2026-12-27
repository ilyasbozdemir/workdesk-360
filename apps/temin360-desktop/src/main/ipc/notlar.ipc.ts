import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteNotesRepository,
  type IpcMainLike,
  type NotVeGorevDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface NotlarIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

/**
 * İnce IPC adaptörü: tüm SQL sorguları ve veri işlemleri
 * `@temin360/direct-procurement-core` içindeki `SqliteNotesRepository`'den gelir.
 */
export function registerNotlarIpc(deps: NotlarIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteNotesRepository(sqlExecutor)
  const C = IPC_PROCUREMENT_CHANNELS

  targetIpc.handle(C.NOTLAR_LIST, (event) =>
    handleSafeMainQuery(event, C.NOTLAR_LIST, () => repo.list())
  )

  targetIpc.handle(C.NOTLAR_LIST_DOSYALAR, (event) =>
    handleSafeMainQuery(event, C.NOTLAR_LIST_DOSYALAR, () => repo.listDosyalar())
  )

  targetIpc.handle(C.NOTLAR_CREATE, (event, input: Partial<NotVeGorevDto>) =>
    handleSafeMainQuery(event, C.NOTLAR_CREATE, () => repo.create(input))
  )

  targetIpc.handle(
    C.NOTLAR_TOGGLE,
    (event, payload: { id: number; tamamlandi: boolean }) =>
      handleSafeMainQuery(event, C.NOTLAR_TOGGLE, () => repo.toggle(payload))
  )

  targetIpc.handle(
    C.NOTLAR_TOGGLE_PIN,
    (event, payload: { id: number; sabitlendi: boolean }) =>
      handleSafeMainQuery(event, C.NOTLAR_TOGGLE_PIN, () => repo.togglePin(payload))
  )

  targetIpc.handle(C.NOTLAR_UPDATE, (event, item: Partial<NotVeGorevDto> & { id: number }) =>
    handleSafeMainQuery(event, C.NOTLAR_UPDATE, () => repo.update(item))
  )

  targetIpc.handle(C.NOTLAR_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery(event, C.NOTLAR_DELETE, () => repo.delete(payload))
  )
}
