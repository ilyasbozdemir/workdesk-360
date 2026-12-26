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
import {
  CompositeErrorTracker,
  CompositeEventTracker,
  ObservabilityAdapter
} from './observabilityAdapter'

let serviceInstance: TelemetryService | null = null
let postHogAdapter: PostHogEventAdapter | null = null
let glitchTipAdapter: GlitchTipErrorAdapter | null = null
let observabilityAdapter: ObservabilityAdapter | null = null
let isInitialized = false
let globalHooksInstalled = false
let detachElectronHandlers: (() => void) | null = null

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

  const env = options?.env ?? process.env
  const observabilityDisabled = env.TELEMETRY_DISABLED === 'true'
  const observabilityEndpoint =
    env.TELEMETRY_ENDPOINT?.trim() ||
    (!isPackaged && env.NODE_ENV !== 'test' ? 'http://127.0.0.1:4318/api/ingest/events' : undefined)
  const observabilityApiKey = env.TELEMETRY_API_KEY?.trim() || 'dev-local-key'

  observabilityAdapter = new ObservabilityAdapter({
    projectId: 'temin360-desktop',
    environment:
      config.environment === 'test'
        ? 'development'
        : config.environment,
    release: config.release,
    endpoint: observabilityEndpoint,
    apiKey: observabilityApiKey,
    enabled: !observabilityDisabled && Boolean(observabilityEndpoint),
    batchSize: config.batchSize,
    flushIntervalMs: config.flushIntervalMs,
    requestTimeoutMs: config.requestTimeoutMs,
    maxQueueSize: config.maxQueueSize
  })

  if (observabilityAdapter.isEnabled() && typeof app?.on === 'function') {
    detachElectronHandlers = observabilityAdapter.getNodeClient().attachElectronHandlers(app)
  }

  serviceInstance = new TelemetryService({
    config,
    processType: 'main',
    eventTracker: new CompositeEventTracker([postHogAdapter, observabilityAdapter]),
    errorTracker: new CompositeErrorTracker([glitchTipAdapter, observabilityAdapter])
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
    pendingEvents:
      (postHogAdapter?.getPendingCount() ?? 0) + (observabilityAdapter?.getPendingCount() ?? 0),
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
  detachElectronHandlers?.()
  detachElectronHandlers = null
  serviceInstance = null
  postHogAdapter = null
  glitchTipAdapter = null
  observabilityAdapter = null
  isInitialized = false
}
