import { contextBridge, ipcRenderer } from 'electron'

const api = {
  getAppInfo: () => ipcRenderer.invoke('app:get-info'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  onMaximizeChange: (callback: (isMax: boolean) => void) => {
    const handler = (_: unknown, val: boolean) => callback(val)
    ipcRenderer.on('window:maximized-change', handler)
    return () => ipcRenderer.removeListener('window:maximized-change', handler)
  }
}

if (process.contextIsolated) {
  contextBridge.exposeInMainWorld('gelirAPI', api)
} else {
  ;(window as unknown as { gelirAPI: typeof api }).gelirAPI = api
}
