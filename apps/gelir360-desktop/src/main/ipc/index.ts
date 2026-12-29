import { registerDbIpcHandlers } from './db.ipc'
import { registerWorkspaceIpcHandlers } from './workspace.ipc'
import { registerNetworkIpcHandlers } from './network.ipc'
import { registerDocumentIpcHandlers } from './document.ipc'
import { registerTemplateIpcHandlers } from './template.ipc'
import { registerTemplatePlatformIpcHandlers } from './templatePlatform.ipc'
import { registerAppIpcHandlers } from './app.ipc'
import { registerDialogIpcHandlers } from './dialog.ipc'
import { registerAiIpcHandlers } from './ai.ipc'
import { registerUpdaterIpcHandlers } from './updater.ipc'
import { registerTestIpcHandlers } from './test.ipc'
import { registerLoggerIpcHandlers } from '../logger'
import { registerArchiveHandlers } from '../archive'
import { registerKutuphaneIpc } from './library.ipc'
import { registerFinanceServiceHandlers } from './finance/financeServiceHandlers'
import { registerWorkflowHandlers } from './workflow/workflowHandlers'
import { registerProcurementIpc } from './procurement.ipc'
import { registerCalendarIpcHandlers } from './calendar/icsExportHandlers'
import { registerExportIpcHandlers } from '../export/ElectronExportHandlers'
import { registerFaturaHandlers } from './fatura/faturaHandlers'
import { registerSearchHandlers } from './search/searchHandlers'
import { registerSablonDogrulamaHandlers } from './sablonDogrulama/sablonDogrulamaHandlers'
import { registerAmbarIpcHandlers } from './warehouse.ipc'
import { registerSecurityIpcHandlers } from './security.ipc'
import { registerTelemetryIpcHandlers, getMainTelemetry } from '../telemetry'
import { registerNotificationIpcHandlers } from '../notifications/notificationHandlers'
import { workspaceManager } from '../database/workspace'

export interface IpcRegistrationOptions {
  closeAllSecondaryWindows: () => void
  setForceQuit: () => void
  safeExitApp?: () => void
  initialFilePath: string | null
}

export function registerAllIpcHandlers(options: IpcRegistrationOptions): void {
  const safeRegister = (name: string, fn: () => void): void => {
    try {
      fn()
    } catch (err: unknown) {
      console.error(`[IPC Register Error] ${name} kaydedilirken hata oluştu:`, err)
      try {
        getMainTelemetry().captureError(err, {
          code: 'IPC_REGISTER_ERROR',
          severity: 'error',
          processType: 'main',
          component: `ipc:${name}`,
          handled: true
        })
      } catch {
        // ignore telemetry errors during IPC registration
      }
    }
  }

  safeRegister('Db', () => registerDbIpcHandlers())
  safeRegister('Workspace', () => registerWorkspaceIpcHandlers(options.closeAllSecondaryWindows))
  safeRegister('Network', () => registerNetworkIpcHandlers())
  safeRegister('Document', () => registerDocumentIpcHandlers())
  safeRegister('Template', () => registerTemplateIpcHandlers())
  safeRegister('TemplatePlatform', () => registerTemplatePlatformIpcHandlers())
  safeRegister('App', () =>
    registerAppIpcHandlers(options.setForceQuit, options.initialFilePath, options.safeExitApp)
  )
  safeRegister('Dialog', () => registerDialogIpcHandlers())
  safeRegister('Ai', () => registerAiIpcHandlers())
  safeRegister('Updater', () => registerUpdaterIpcHandlers())
  safeRegister('Test', () => registerTestIpcHandlers())
  safeRegister('Logger', () => registerLoggerIpcHandlers())
  safeRegister('Archive', () => registerArchiveHandlers())
  safeRegister('Kutuphane', () => registerKutuphaneIpc())
  safeRegister('Finance', () => registerFinanceServiceHandlers())
  safeRegister('Workflow', () => registerWorkflowHandlers())
  safeRegister('Procurement', () => registerProcurementIpc())
  safeRegister('Calendar', () => registerCalendarIpcHandlers())
  safeRegister('Export', () => registerExportIpcHandlers())
  safeRegister('Fatura', () => registerFaturaHandlers(() => workspaceManager.getDb()))
  safeRegister('Search', () => registerSearchHandlers(() => workspaceManager.getDb()))
  safeRegister('SablonDogrulama', () => registerSablonDogrulamaHandlers(() => workspaceManager.getDb()))
  safeRegister('Ambar', () => registerAmbarIpcHandlers())
  safeRegister('Security', () => registerSecurityIpcHandlers())
  safeRegister('Telemetry', () => registerTelemetryIpcHandlers())
  safeRegister('Notifications', () => registerNotificationIpcHandlers())
}
