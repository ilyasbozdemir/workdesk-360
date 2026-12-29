/**
 * @module main/telemetry/telemetry.ipc
 * Renderer -> Main telemetry IPC köprüsü.
 * Tüm gelen veriler validateIpcSender ile doğrulanır ve TelemetrySanitizer ile temizlenir.
 */

import { ipcMain } from 'electron'
import { validateIpcSender } from '../ipc/utils/senderGuard'
import { getMainTelemetry, getMainTelemetryStatus } from './mainTelemetry'
import type {
  OperationLifecycleEvent,
  OperationSource,
  TelemetryConsentSettings,
  TelemetryErrorPayload,
  TelemetryEventName
} from '../../shared/telemetry'

interface RendererOperationReport {
  lifecycleEvent: OperationLifecycleEvent
  operationId: string
  correlationId: string
  parentOperationId?: string
  operationName: string
  source: OperationSource
  screen?: string
  component?: string
  durationMs?: number
  errorCode?: string
  metadata?: Record<string, unknown>
}

export function registerTelemetryIpcHandlers(): void {
  ipcMain.handle(
    'telemetry:track-event',
    (
      event,
      payload: {
        event: TelemetryEventName
        properties?: Record<string, unknown>
        correlation?: {
          operationId?: string
          correlationId?: string
          parentOperationId?: string
          operationName?: string
          source?: OperationSource
          screen?: string
          component?: string
        }
      }
    ) => {
      try {
        validateIpcSender(event, 'telemetry:track-event')
        if (!payload || typeof payload.event !== 'string') return { ok: false }
        getMainTelemetry().trackEvent(payload.event, payload.properties, payload.correlation)
        return { ok: true }
      } catch {
        return { ok: false }
      }
    }
  )

  ipcMain.handle('telemetry:capture-error', (event, payload: TelemetryErrorPayload) => {
    try {
      validateIpcSender(event, 'telemetry:capture-error')
      if (!payload || typeof payload.message !== 'string') return { ok: false }
      getMainTelemetry().captureError(payload.message, {
        ...payload,
        processType: payload.processType || 'renderer'
      })
      return { ok: true }
    } catch {
      return { ok: false }
    }
  })

  ipcMain.handle('telemetry:operation-event', (event, payload: RendererOperationReport) => {
    try {
      validateIpcSender(event, 'telemetry:operation-event')
      if (!payload || !payload.operationId || !payload.operationName || !payload.lifecycleEvent) {
        return { ok: false }
      }
      getMainTelemetry().trackEvent(
        payload.lifecycleEvent,
        {
          ...payload.metadata,
          operationId: payload.operationId,
          correlationId: payload.correlationId,
          parentOperationId: payload.parentOperationId,
          operationName: payload.operationName,
          source: payload.source,
          screen: payload.screen,
          component: payload.component,
          durationMs: payload.durationMs,
          errorCode: payload.errorCode
        },
        {
          operationId: payload.operationId,
          correlationId: payload.correlationId,
          parentOperationId: payload.parentOperationId,
          operationName: payload.operationName,
          source: payload.source,
          screen: payload.screen,
          component: payload.component
        }
      )
      return { ok: true }
    } catch {
      return { ok: false }
    }
  })

  ipcMain.handle('telemetry:get-status', (event) => {
    validateIpcSender(event, 'telemetry:get-status')
    return getMainTelemetryStatus()
  })

  ipcMain.handle(
    'telemetry:set-consent',
    (event, consent: Partial<TelemetryConsentSettings>) => {
      validateIpcSender(event, 'telemetry:set-consent')
      if (!consent || typeof consent !== 'object') return getMainTelemetryStatus()
      getMainTelemetry().updateConsent({
        ...(typeof consent.analyticsEnabled === 'boolean'
          ? { analyticsEnabled: consent.analyticsEnabled }
          : {}),
        ...(typeof consent.errorReportingEnabled === 'boolean'
          ? { errorReportingEnabled: consent.errorReportingEnabled }
          : {})
      })
      return getMainTelemetryStatus()
    }
  )

  ipcMain.handle('telemetry:flush', async (event) => {
    try {
      validateIpcSender(event, 'telemetry:flush')
      await getMainTelemetry().flush()
      return { ok: true }
    } catch {
      return { ok: false }
    }
  })
}
