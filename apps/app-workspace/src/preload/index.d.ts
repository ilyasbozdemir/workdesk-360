export interface SystemInfo {
  platform: string
  arch: string
  nodeVersion: string
  electronVersion: string
}

export interface AppDetectionResult {
  installed: boolean
  isDevSource?: boolean
  path?: string
  details?: string
  sourceAvailable?: boolean
  launchable?: boolean
  canUninstall?: boolean
  installerAvailable?: boolean
  installerPath?: string
  version?: string
  packageName?: string
}

export interface WorkspaceActionResult {
  success: boolean
  message?: string
  action?: 'launched' | 'installer-started' | 'uninstaller-started' | 'opened-url' | 'revealed'
}

export interface EcosystemReleaseEntry {
  version: string
  releaseTag?: string
  releaseChannel?: string
  publishedAt?: string
  assetName?: string
  downloadUrl?: string
  notes?: string
  sha256?: string
}

export interface EcosystemReleaseFeed {
  schemaVersion: number
  updatedAt: string
  repository: string
  source: 'local' | 'github'
  releases: Record<string, EcosystemReleaseEntry>
}

export interface WorkspaceAPI {
  isElectron: boolean
  launchApp: (appId: string) => Promise<WorkspaceActionResult>
  checkAppInstalled: (appId: string) => Promise<AppDetectionResult>
  installApp?: (appId: string) => Promise<WorkspaceActionResult>
  uninstallApp?: (appId: string) => Promise<WorkspaceActionResult>
  revealAppLocation?: (appId: string) => Promise<WorkspaceActionResult>
  getReleaseFeed?: (forceRemote?: boolean) => Promise<EcosystemReleaseFeed | null>
  getSystemInfo: () => Promise<SystemInfo>
  minimizeWindow: () => void
  maximizeWindow: () => void
  closeWindow: () => void
  isMaximized?: () => Promise<boolean>
  onMaximizeChange?: (callback: (isMax: boolean) => void) => () => void
}

declare global {
  interface Window {
    workspaceAPI?: WorkspaceAPI
  }
}
