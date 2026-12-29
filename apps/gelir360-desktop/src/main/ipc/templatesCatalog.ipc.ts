import {
  IPC_PROCUREMENT_CHANNELS,
  SqliteTemplateCatalogRepository,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface SablonlarIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerSablonlarIpc(deps: SablonlarIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps
  const repo = new SqliteTemplateCatalogRepository(sqlExecutor)

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_LIST, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_LIST, () => repo.sablonList())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_HISTORY, (event, payload: { parentId?: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_HISTORY, () => repo.sablonHistory(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_LIST_PLACEHOLDERS, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_LIST_PLACEHOLDERS, () => repo.sablonListPlaceholders())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_TABLES, (event) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_TABLES, () => repo.sablonListDbTables())
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_COLUMNS, (event, payload: { tableName?: string }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_LIST_DB_COLUMNS, () => repo.sablonListDbColumns(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_SAVE, (event, payload: Record<string, any>) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_SAVE, () => repo.sablonSave(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_DELETE, (event, payload: { id: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_DELETE, () => repo.sablonDelete(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_ADD_PLACEHOLDER, (event, data: Record<string, any>) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_ADD_PLACEHOLDER, () => repo.sablonAddPlaceholder(data))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_UPDATE_PLACEHOLDER, (event, payload: { id: number; data: Record<string, any> }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_UPDATE_PLACEHOLDER, () => repo.sablonUpdatePlaceholder(payload))
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.SABLON_DELETE_PLACEHOLDER, (event, payload: { id: number }) =>
    handleSafeMainQuery(event, IPC_PROCUREMENT_CHANNELS.SABLON_DELETE_PLACEHOLDER, () => repo.sablonDeletePlaceholder(payload))
  )
}
