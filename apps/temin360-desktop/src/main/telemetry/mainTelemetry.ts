/**
 * @module main/telemetry/mainTelemetry
 * Electron Main Process merkezi gözlemlenebilirlik tekil (singleton) yöneticisi.
 * - Ortam değişkenlerinden self-hosted yapılandırmayı okur.
 * - Anonim installation ID için mevcut `getAnonymousDeviceId()` yardımcı modülünü kullanır.
 * - Unhandled exception / rejection ve process çökme olaylarını yakalar.
 * - Kapanışta güvenli flush gerçekleştirir (timeout korumalı).
 */

import { app } from 'electron'
import {
  createTelemetryConfig,
  TelemetryService,
  type CorrelationContext,
  type OperationSource,
  type TelemetryStatusSnapshot
} from '../../shared/telemetry'
import { getAnonymousDeviceId } from '../utils/anonymousDevice'
import { GlitchTipErrorAdapter } from './glitchTipAdapter'
import { PostHogEventAdapter } from './postHogAdapter'

let serviceInstance: TelemetryService | null = null
let postHogAdapter: PostHogEventAdapter | null = null
let glitchTipAdapter: GlitchTipErrorAdapter | null = null
let isInitialized = false
let globalHooksInstalled = false

export function initMainTelemetry(options?: {
  env?: Record<string, string | undefined>
  fetchImpl?: typeof fetch
}): TelemetryService {
  if (isInitialized && serviceInstance) {
    return serviceInstance
  }

  let appVersion = '0.0.0'
  let isPackaged = false
  try {
    appVersion = app.getVersion()
    isPackaged = app.isPackaged
  } catch {
    // Unit test or early boot fallback
  }

  const installationId = getAnonymousDeviceId()
  const config = createTelemetryConfig({
    env: options?.env ?? process.env,
    appName: 'temin360-desktop',
    appVersion,
    installationId,
    isPackaged
  })

  postHogAdapter = new PostHogEventAdapter({
    host: config.posthogHost,
    apiKey: config.posthogApiKey,
    installationId: config.installationId,
    batchSize: config.batchSize,
    flushIntervalMs: config.flushIntervalMs,
    requestTimeoutMs: config.requestTimeoutMs,
    maxQueueSize: config.maxQueueSize,
    fetchImpl: options?.fetchImpl
  })

  glitchTipAdapter = new GlitchTipErrorAdapter({
    dsn: config.glitchTipDsn,
    environment: config.environment,
    release: config.release,
    appVersion: config.appVersion,
    installationId: config.installationId,
    requestTimeoutMs: config.requestTimeoutMs,
    maxQueueSize: config.maxQueueSize,
    fetchImpl: options?.fetchImpl
  })

  serviceInstance = new TelemetryService({
    config,
    processType: 'main',
    eventTracker: postHogAdapter,
    errorTracker: glitchTipAdapter
  })

  isInitialized = true
  installMainGlobalHooks()

  serviceInstance.trackEvent('app.started', {
    platform: process.platform,
    arch: process.arch,
    isPackaged
  })

  return serviceInstance
}

function installMainGlobalHooks(): void {
  if (globalHooksInstalled) return
  globalHooksInstalled = true

  process.on('unhandledRejection', (reason) => {
    try {
      getMainTelemetry().captureError(reason, {
        code: 'UNHANDLED_REJECTION',
        severity: 'error',
        handled: false,
        processType: 'main'
      })
    } catch {
      // ignore
    }
  })
}

export function getMainTelemetry(): TelemetryService {
  if (!serviceInstance) {
    return initMainTelemetry()
  }
  return serviceInstance
}

export function getMainTelemetryStatus(): TelemetryStatusSnapshot {
  const service = getMainTelemetry()
  const status = service.getStatus()
  return {
    ...status,
    pendingEvents: postHogAdapter?.getPendingCount() ?? 0,
    pendingErrors: glitchTipAdapter?.getPendingCount() ?? 0
  }
}

export interface IncomingTelemetryMeta {
  operationId?: string
  correlationId?: string
  parentOperationId?: string
  operationName?: string
  source?: OperationSource
  screen?: string
  component?: string
}

/**
 * IPC veya Main process işlemini correlationId ile izler ve hata durumunda GlitchTip + PostHog'a bildirir.
 */
export async function trackMainOperation<T>(
  operationName: string,
  fn: (ctx: CorrelationContext) => Promise<T> | T,
  meta?: IncomingTelemetryMeta
): Promise<T> {
  const service = getMainTelemetry()
  return service.trackAsyncOperation(
    {
      operationName,
      source: meta?.source || 'SYSTEM',
      operationId: meta?.operationId,
      correlationId: meta?.correlationId,
      parentOperationId: meta?.parentOperationId,
      screen: meta?.screen,
      component: meta?.component
    },
    async (ctx) => fn(ctx)
  )
}

/**
 * Uygulama kapanırken kuyruktaki telemetry event ve hatalarını timeout korumalı olarak gönderir.
 */
export async function shutdownMainTelemetry(timeoutMs = 2000): Promise<void> {
  if (!serviceInstance) return
  const shutdownPromise = serviceInstance.shutdown()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      shutdownPromise,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, timeoutMs)
      })
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

export function resetMainTelemetryForTests(): void {
  serviceInstance = null
  postHogAdapter = null
  glitchTipAdapter = null
  isInitialized = false
}
