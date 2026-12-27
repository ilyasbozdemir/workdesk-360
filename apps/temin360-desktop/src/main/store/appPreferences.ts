import { app } from 'electron'
import path from 'path'
import fs from 'fs'

export interface AppPreferences {
  launchAtLogin: boolean
  startHidden: boolean
  minimizeToTray: boolean
  desktopNotificationsEnabled: boolean
  backgroundMonitoringEnabled: boolean
  notificationConsentAsked: boolean
}

export const DEFAULT_APP_PREFERENCES: AppPreferences = {
  launchAtLogin: false,
  startHidden: true,
  minimizeToTray: false,
  desktopNotificationsEnabled: true,
  backgroundMonitoringEnabled: true,
  notificationConsentAsked: false
}

class AppPreferencesStore {
  private cached: AppPreferences | null = null

  private getFilePath(): string {
    return path.join(app.getPath('userData'), 'app-preferences.json')
  }

  public get(): AppPreferences {
    if (this.cached) return { ...this.cached }
    try {
      const filePath = this.getFilePath()
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8')
        const parsed = JSON.parse(raw) as Partial<AppPreferences>
        this.cached = {
          launchAtLogin:
            typeof parsed.launchAtLogin === 'boolean'
              ? parsed.launchAtLogin
              : DEFAULT_APP_PREFERENCES.launchAtLogin,
          startHidden:
            typeof parsed.startHidden === 'boolean'
              ? parsed.startHidden
              : DEFAULT_APP_PREFERENCES.startHidden,
          minimizeToTray:
            typeof parsed.minimizeToTray === 'boolean'
              ? parsed.minimizeToTray
              : DEFAULT_APP_PREFERENCES.minimizeToTray,
          desktopNotificationsEnabled:
            typeof parsed.desktopNotificationsEnabled === 'boolean'
              ? parsed.desktopNotificationsEnabled
              : DEFAULT_APP_PREFERENCES.desktopNotificationsEnabled,
          backgroundMonitoringEnabled:
            typeof parsed.backgroundMonitoringEnabled === 'boolean'
              ? parsed.backgroundMonitoringEnabled
              : DEFAULT_APP_PREFERENCES.backgroundMonitoringEnabled,
          notificationConsentAsked:
            typeof parsed.notificationConsentAsked === 'boolean'
              ? parsed.notificationConsentAsked
              : DEFAULT_APP_PREFERENCES.notificationConsentAsked
        }
        return { ...this.cached }
      }
    } catch (e) {
      console.warn('[AppPreferencesStore] read failed:', e)
    }
    this.cached = { ...DEFAULT_APP_PREFERENCES }
    return { ...this.cached }
  }

  public update(partial: Partial<AppPreferences>): AppPreferences {
    const current = this.get()
    const next: AppPreferences = {
      launchAtLogin:
        typeof partial.launchAtLogin === 'boolean' ? partial.launchAtLogin : current.launchAtLogin,
      startHidden:
        typeof partial.startHidden === 'boolean' ? partial.startHidden : current.startHidden,
      minimizeToTray:
        typeof partial.minimizeToTray === 'boolean'
          ? partial.minimizeToTray
          : current.minimizeToTray,
      desktopNotificationsEnabled:
        typeof partial.desktopNotificationsEnabled === 'boolean'
          ? partial.desktopNotificationsEnabled
          : current.desktopNotificationsEnabled,
      backgroundMonitoringEnabled:
        typeof partial.backgroundMonitoringEnabled === 'boolean'
          ? partial.backgroundMonitoringEnabled
          : current.backgroundMonitoringEnabled,
      notificationConsentAsked:
        typeof partial.notificationConsentAsked === 'boolean'
          ? partial.notificationConsentAsked
          : current.notificationConsentAsked
    }
    this.cached = next
    try {
      fs.writeFileSync(this.getFilePath(), JSON.stringify(next, null, 2), 'utf-8')
    } catch (e) {
      console.warn('[AppPreferencesStore] write failed:', e)
    }
    return { ...next }
  }

  public resetCache(): void {
    this.cached = null
  }
}

export const appPreferencesStore = new AppPreferencesStore()

export function applyLoginItemSettings(prefs: Pick<AppPreferences, 'launchAtLogin' | 'startHidden'>): void {
  try {
    if (!app.isPackaged) {
      // Development modunda Electron binary'sini Windows başlangıcına eklemeyelim
      return
    }
    const args: string[] = []
    if (prefs.launchAtLogin && prefs.startHidden) {
      args.push('--hidden')
    }
    app.setLoginItemSettings({
      openAtLogin: prefs.launchAtLogin,
      args
    })
  } catch (e) {
    console.warn('[AppPreferencesStore] setLoginItemSettings failed:', e)
  }
}
