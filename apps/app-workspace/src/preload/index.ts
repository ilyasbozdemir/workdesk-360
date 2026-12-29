import { contextBridge, ipcRenderer } from 'electron'
import type { WorkspaceAPI, UpdaterStatusPayload } from './index.d'

const api: WorkspaceAPI = {
  isElectron: true,
  launchApp: (appId: string) => ipcRenderer.invoke('workspace:launch-app', appId),
  checkAppInstalled: (appId: string) => ipcRenderer.invoke('workspace:check-app', appId),
  getSystemInfo: () => ipcRenderer.invoke('workspace:get-system-info'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  onMaximizeChange: (callback: (isMax: boolean) => void) => {
    const handler = (_: unknown, val: boolean) => callback(val)
    ipcRenderer.on('window:maximized-change', handler)
    return () => {
      ipcRenderer.removeListener('window:maximized-change', handler)
    }
  },
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  quitAndInstallUpdate: () => ipcRenderer.invoke('updater:quit-and-install'),
  getAppVersion: () => ipcRenderer.invoke('updater:get-version'),
  onUpdaterStatus: (callback: (payload: UpdaterStatusPayload) => void) => {
    const handler = (_: unknown, payload: UpdaterStatusPayload) => callback(payload)
    ipcRenderer.on('updater:status', handler)
    return () => {
      ipcRenderer.removeListener('updater:status', handler)
    }
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('workspaceAPI', api)
  } catch (error) {
    console.error('Failed to expose workspaceAPI in isolated context:', error)
  }
} else {
  window.workspaceAPI = api
}
