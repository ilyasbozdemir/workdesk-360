import { app, BrowserWindow, ipcMain } from 'electron'
import electronUpdater from 'electron-updater'

const { autoUpdater } = electronUpdater

export type UpdaterStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'

export interface UpdaterStatusPayload {
  status: UpdaterStatus
  version?: string
  percent?: number
  error?: string
}

function sendUpdaterStatus(payload: UpdaterStatusPayload): void {
  const windows = BrowserWindow.getAllWindows()
  for (const w of windows) {
    if (!w.isDestroyed()) {
      w.webContents.send('updater:status', payload)
    }
  }
}

export function registerUpdaterIpcHandlers(): void {
  const currentVersion = app.getVersion()
  const isPrerelease = currentVersion.includes('-')

  autoUpdater.allowPrerelease = isPrerelease
  autoUpdater.allowDowngrade = false
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false

  if (!app.isPackaged) {
    autoUpdater.logger = console
  }

  // Only auto-check for updates in packaged production builds
  if (app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch((err: unknown) => {
        console.error('[Updater] Auto check error:', err instanceof Error ? err.message : err)
      })
    }, 5000)
  }

  autoUpdater.on('checking-for-update', () => {
    sendUpdaterStatus({ status: 'checking' })
  })

  autoUpdater.on('update-available', (info) => {
    sendUpdaterStatus({ status: 'available', version: info.version })
    autoUpdater.downloadUpdate().catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err)
      console.error('[Updater] Download error:', msg)
      sendUpdaterStatus({ status: 'error', error: msg })
    })
  })

  autoUpdater.on('update-not-available', (info) => {
    sendUpdaterStatus({ status: 'not-available', version: info?.version || currentVersion })
  })

  autoUpdater.on('download-progress', (progress) => {
    sendUpdaterStatus({
      status: 'downloading',
      percent: Math.round(progress.percent)
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdaterStatus({ status: 'downloaded', version: info.version })
  })

  autoUpdater.on('error', (err: Error) => {
    if (err.message && err.message.includes('No published versions on GitHub')) {
      sendUpdaterStatus({ status: 'not-available', version: app.getVersion() })
      return
    }
    console.error('[Updater] Error:', err.message)
    sendUpdaterStatus({ status: 'error', error: err.message })
  })

  ipcMain.handle('updater:get-version', () => {
    return app.getVersion()
  })

  ipcMain.handle('updater:check', async () => {
    try {
      if (!app.isPackaged && !autoUpdater.forceDevUpdateConfig) {
        sendUpdaterStatus({ status: 'not-available', version: app.getVersion() })
        return {
          success: true,
          version: app.getVersion(),
          devMode: true
        }
      }
      const result = await autoUpdater.checkForUpdates()
      if (result === null) {
        return {
          success: false,
          error: 'Güncelleme kontrolü bu ortamda atlandı veya desteklenmiyor.'
        }
      }
      return { success: true, version: result.updateInfo.version }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error)
      if (msg.includes('No published versions on GitHub')) {
        sendUpdaterStatus({ status: 'not-available', version: app.getVersion() })
        return { success: true, version: app.getVersion() }
      }
      console.error('[Updater] Manual check error:', msg)
      sendUpdaterStatus({ status: 'error', error: msg })
      return { success: false, error: msg }
    }
  })

  ipcMain.handle('updater:quit-and-install', () => {
    try {
      autoUpdater.quitAndInstall()
      return { success: true }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error)
      console.error('[Updater] Quit and install error:', msg)
      return { success: false, error: msg }
    }
  })
}
