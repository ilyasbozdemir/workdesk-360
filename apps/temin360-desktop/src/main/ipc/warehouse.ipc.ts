import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { validateTifEligibility } from '@temin360/direct-procurement-core'
import {
  InventoryService,
  IPC_INVENTORY_CHANNELS,
  registerInventoryIpcHandlers,
  SqliteInventoryRepository,
  type InventoryIpcMainLike,
  type InventoryIpcResult
} from '@temin360/inventory-core'
import { workspaceManager } from '../database/workspace'
import { MainSqlExecutor, type MainDb, type WorkspaceLike } from '../infrastructure/MainSqlExecutor'
import { validateIpcSender } from './utils/senderGuard'

export const IPC_AMBAR_CHANNELS = IPC_INVENTORY_CHANNELS
export type AmbarIpcResult<T = unknown> = InventoryIpcResult<T>

function createWorkspaceAdapter(): WorkspaceLike {
  return {
    getDb: () => workspaceManager.getDb() as unknown as MainDb,
    recordMutation: (tableName, action, count) =>
      workspaceManager.recordMutation(tableName, action, count),
    isDirty: () => workspaceManager.isDirty(),
    save: () => workspaceManager.save()
  }
}

export interface MainInventoryRuntime {
  sqlExecutor: MainSqlExecutor
  repository: SqliteInventoryRepository
  service: InventoryService
}

export function createMainInventoryRuntime(
  workspace: WorkspaceLike = createWorkspaceAdapter()
): MainInventoryRuntime {
  const sqlExecutor = new MainSqlExecutor(workspace)
  const repository = new SqliteInventoryRepository(sqlExecutor)
  const service = new InventoryService(repository, {
    tifEligibilityGuard: validateTifEligibility
  })
  return { sqlExecutor, repository, service }
}

/**
 * Ambar, Stok, Hareket ve TİF IPC kanallarını `@temin360/inventory-core` ve
 * Main Composition Root (`MainSqlExecutor`) üzerinden kaydeder.
 */
export function registerAmbarIpcHandlers(options?: {
  ipc?: InventoryIpcMainLike
  workspace?: WorkspaceLike
  skipSenderGuard?: boolean
}): MainInventoryRuntime {
  const runtime = createMainInventoryRuntime(options?.workspace)
  const targetIpc: InventoryIpcMainLike = options?.ipc ?? ipcMain

  registerInventoryIpcHandlers(
    targetIpc,
    runtime.service,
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
