import { contextBridge, ipcRenderer } from 'electron'
import type { WorkspaceAPI } from './index.d'

const api: WorkspaceAPI = {
  isElectron: true,
  launchApp: (appId: string) => ipcRenderer.invoke('workspace:launch-app', appId),
  checkAppInstalled: (appId: string) => ipcRenderer.invoke('workspace:check-app', appId),
  installApp: (appId: string) => ipcRenderer.invoke('workspace:install-app', appId),
  uninstallApp: (appId: string) => ipcRenderer.invoke('workspace:uninstall-app', appId),
  revealAppLocation: (appId: string) => ipcRenderer.invoke('workspace:reveal-app', appId),
  getReleaseFeed: (forceRemote?: boolean) =>
    ipcRenderer.invoke('workspace:get-release-feed', Boolean(forceRemote)),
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
