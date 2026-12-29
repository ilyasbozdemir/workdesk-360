import {
  createProcurementIpcClient,
  type IpcRendererLike
} from '@temin360/direct-procurement-core'

export type ProcurementClient = ReturnType<typeof createProcurementIpcClient>

/**
 * Electron Renderer süreci için `@temin360/direct-procurement-core` IPC istemcisini döner.
 * Testlerde özel `ipcRenderer` enjekte edilebilir.
 */
export function getProcurementClient(ipcRenderer?: IpcRendererLike): ProcurementClient {
  const renderer = ipcRenderer ?? (window as unknown as { electron: { ipcRenderer: IpcRendererLike } }).electron.ipcRenderer
  return createProcurementIpcClient(renderer)
}
