export interface AppInfo {
  appId: string
  name: string
  version: string
  platform: string
}

export interface DesktopShellAPI {
  getAppInfo: () => Promise<AppInfo>
  minimizeWindow: () => void
  maximizeWindow: () => void
  closeWindow: () => void
  isMaximized: () => Promise<boolean>
  onMaximizeChange: (callback: (isMax: boolean) => void) => () => void
}

declare global {
  interface Window {
    gelirAPI?: DesktopShellAPI
  }
}
