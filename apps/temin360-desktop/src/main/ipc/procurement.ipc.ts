import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import {
  createDirectProcurementContainer,
  registerAllProcurementIpcHandlers,
  TOKENS,
  type DirectProcurementContainer,
  type DirectProcurementFacade,
  type DirectProcurementService,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import { workspaceManager } from '../database/workspace'
import { MainSqlExecutor, type MainDb, type WorkspaceLike } from '../infrastructure/MainSqlExecutor'
import { validateIpcSender } from './utils/senderGuard'

export interface MainProcurementRuntime {
  sqlExecutor: MainSqlExecutor
  container: DirectProcurementContainer
  service: DirectProcurementService
  facade: DirectProcurementFacade
}

/**
 * `workspaceManager` üzerinde `WorkspaceLike` uyumlu ince sarmalayıcı.
 * Her sorgu ve işlemde aktif açık `.temin` veritabanını dinamik olarak okur.
 */
function createWorkspaceAdapter(): WorkspaceLike {
  return {
    getDb: () => workspaceManager.getDb() as unknown as MainDb,
    recordMutation: (tableName, action, count) =>
      workspaceManager.recordMutation(tableName, action, count),
    isDirty: () => workspaceManager.isDirty(),
    save: () => workspaceManager.save()
  }
}

/**
 * Electron Main Composition Root:
 * `MainSqlExecutor` üzerinden `@temin360/direct-procurement-core` konteynerini,
 * `DirectProcurementService` ve `DirectProcurementFacade` örneklerini oluşturur.
 */
export function createMainProcurementRuntime(
  workspace: WorkspaceLike = createWorkspaceAdapter()
): MainProcurementRuntime {
  const sqlExecutor = new MainSqlExecutor(workspace)
  const container = createDirectProcurementContainer(sqlExecutor)
  const service = container.resolve<DirectProcurementService>(TOKENS.DirectProcurementService)
  const facade = container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade)

  return {
    sqlExecutor,
    container,
    service,
    facade
  }
}

let activeRuntime: MainProcurementRuntime | null = null

export function getMainProcurementRuntime(): MainProcurementRuntime {
  if (!activeRuntime) {
    activeRuntime = createMainProcurementRuntime()
  }
  return activeRuntime
}

/**
 * `@temin360/direct-procurement-core` IPC kanallarını (`procurement:*`) Main sürecine kaydeder.
 * Testlerde bağımlılık enjeksiyonu için özel `ipc` ve `workspace` verilebilir.
 */
export function registerProcurementIpc(options?: {
  ipc?: IpcMainLike
  workspace?: WorkspaceLike
  skipSenderGuard?: boolean
}): MainProcurementRuntime {
  const runtime = options?.workspace
    ? createMainProcurementRuntime(options.workspace)
    : getMainProcurementRuntime()

  const targetIpc: IpcMainLike = options?.ipc ?? ipcMain

  registerAllProcurementIpcHandlers(
    targetIpc,
    {
      service: runtime.service,
      facade: runtime.facade
    },
    options?.skipSenderGuard
      ? undefined
      : {
          onBeforeHandle: (event, channel) => {
            validateIpcSender(event as IpcMainInvokeEvent, channel)
          }
        }
  )

  return runtime
}
