import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI & {
      shell: {
        openExternal: (url: string) => Promise<void>
      }
    }
    api: {
      aiGenerate: (options: {
        prompt: string
        systemInstruction?: string
        enableDatabaseAccess?: boolean
        activeDosyaId?: number | null
      }) => Promise<{ success: boolean; data?: string; error?: string }>
      aiTest: (
        provider: string,
        apiKey: string
      ) => Promise<{ success: boolean; data?: string; error?: string }>
      getAppVersion?: () => Promise<string>
      getPrinters?: () => Promise<{
        success: boolean
        printers: Array<{
          name: string
          displayName: string
          description: string
          status: number
          isDefault: boolean
          options?: Record<string, string>
        }>
        error?: string
      }>
      printHtml?: (
        payload: any,
        options?: any
      ) => Promise<{ success: boolean; error?: string }>
      setDevVersion?: (mode: boolean, version: string) => Promise<void>
      getAuditHistory?: (filter?: {
        recordId?: number
        tableName?: string
        limit?: number
      }) => Promise<Record<string, unknown>[]>
      verifyAuditChain?: () => Promise<{
        isValid: boolean
        totalRecords: number
        unhashedRecords: number
        brokenRecordId?: number
        error?: string
      }>
      getActiveSessionStatus?: () => Promise<{
        isReadOnly: boolean
        isTampered: boolean
        tamperReason?: string
      }>
      templatePlatform: {
        render: (request: {
          templateId: string
          data?: Record<string, unknown>
          orientation?: 'portrait' | 'landscape'
          margins?: { top?: number; right?: number; bottom?: number; left?: number }
        }) => Promise<{
          success: boolean
          html?: string
          error?: string
          templateId?: string
          title?: string
          orientation?: 'portrait' | 'landscape'
        }>
      }
      finance?: {
        getIncomingProcurements: () => Promise<any[]>
        getBudgetSummary: () => Promise<any[]>
        executeDirectPayment: (payload: any) => Promise<{ success: boolean; message?: string; error?: string }>
      }
      accounting?: {
        getMifDrafts: () => Promise<any[]>
        getOebDrafts: () => Promise<any[]>
      }
      workflow?: {
        getInstance: (dosyaId: number) => Promise<any>
        getAvailableActions: (payload: { dosyaId: number; actorRole?: string; actorId?: string }) => Promise<any[]>
        executeTransition: (payload: {
          dosyaId: number
          transitionId: string
          actorRole: string
          actorId?: string
          reason?: string
          faturaNo?: string
          faturaTarihi?: string
        }) => Promise<{ success: boolean; instance?: any; transition?: any; error?: string }>
        getHistory: (dosyaId: number) => Promise<any[]>
        getTasks: (filter?: { dosyaId?: number; role?: string; status?: string }) => Promise<any[]>
        getNotifications: (unreadOnly?: boolean) => Promise<any[]>
        markNotificationRead: (id: string) => Promise<void>
        markAllNotificationsRead: () => Promise<void>
      }
      notifications?: {
        getStatus: () => Promise<any>
        scanNow: () => Promise<any>
        updateConfig: (partial: {
          enabled?: boolean
          desktopNotificationsEnabled?: boolean
          launchAtLogin?: boolean
          startHidden?: boolean
          minimizeToTray?: boolean
          notificationConsentAsked?: boolean
          intervalMs?: number
          staleDaysThreshold?: number
          upcomingDaysThreshold?: number
        }) => Promise<any>
      }
      telemetry?: {
        trackEvent: (payload: {
          event: string
          properties?: Record<string, unknown>
          correlation?: Record<string, unknown>
        }) => Promise<{ ok: boolean }>
        captureError: (payload: Record<string, unknown>) => Promise<{ ok: boolean }>
        reportOperation: (payload: Record<string, unknown>) => Promise<{ ok: boolean }>
        getStatus: () => Promise<{
          enabled: boolean
          environment: string
          release: string
          appVersion: string
          posthogConfigured: boolean
          glitchTipConfigured: boolean
          analyticsEnabled: boolean
          errorReportingEnabled: boolean
          pendingEvents: number
          pendingErrors: number
          activeOperations: number
        }>
        setConsent: (consent: {
          analyticsEnabled?: boolean
          errorReportingEnabled?: boolean
        }) => Promise<{
          enabled: boolean
          environment: string
          release: string
          appVersion: string
          posthogConfigured: boolean
          glitchTipConfigured: boolean
          analyticsEnabled: boolean
          errorReportingEnabled: boolean
          pendingEvents: number
          pendingErrors: number
          activeOperations: number
        }>
        flush: () => Promise<{ ok: boolean }>
      }
    }
  }
}
