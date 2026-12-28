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

export function registerNotlarIpc(deps: NotlarIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteNotesRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.NOTLAR_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.NOTLAR_LIST, () => repo.list())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.NOTLAR_LIST_DOSYALAR, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.NOTLAR_LIST_DOSYALAR, () =>
      repo.listDosyalar()
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.NOTLAR_CREATE,
    (event, input: Partial<NotVeGorevDto>) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.NOTLAR_CREATE, () => repo.create(input))
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.NOTLAR_TOGGLE,
    (event, payload: { id: number; tamamlandi: boolean }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.NOTLAR_TOGGLE, () =>
        repo.toggle(payload)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.NOTLAR_TOGGLE_PIN,
    (event, payload: { id: number; sabitlendi: boolean }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.NOTLAR_TOGGLE_PIN, () =>
        repo.togglePin(payload)
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.NOTLAR_UPDATE,
    (event, item: Partial<NotVeGorevDto> & { id: number }) =>
      handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.NOTLAR_UPDATE, () => repo.update(item))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.NOTLAR_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.NOTLAR_DELETE, () => repo.delete(payload))
  )
}
