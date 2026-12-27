import { ipcMain } from 'electron'
import { validateIpcSender } from '../ipc/utils/senderGuard'
import { notificationManager, type NotificationManagerConfig } from './NotificationManager'

export function registerNotificationIpcHandlers(): void {
  ipcMain.handle('notifications:get-status', async (event) => {
    validateIpcSender(event, 'notifications:get-status')
    return notificationManager.getStatus()
  })

  ipcMain.handle('notifications:scan-now', async (event) => {
    validateIpcSender(event, 'notifications:scan-now')
    return notificationManager.scanNow({ reason: 'manual', notifyDesktop: true })
  })

  ipcMain.handle(
    'notifications:update-config',
    async (event, partial: Partial<NotificationManagerConfig>) => {
      validateIpcSender(event, 'notifications:update-config')
      return notificationManager.updateConfig(partial || {})
    }
  )
}
