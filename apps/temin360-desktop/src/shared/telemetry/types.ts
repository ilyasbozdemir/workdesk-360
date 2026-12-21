/**
 * @module shared/telemetry/types
 * WorkDesk 360 / TEMİN 360 Merkezi Gözlemlenebilirlik (Observability) Sözleşmeleri.
 * Main, Preload ve Renderer katmanlarının ortak kullandığı saf TypeScript tipleri.
 * Bu modül hiçbir Node.js, Electron veya dış SDK bağımlılığı içermez.
 */

export type MonitoringEnvironment = 'development' | 'staging' | 'production' | 'test'

export type TelemetryProcessType = 'main' | 'renderer' | 'preload' | 'worker' | 'unknown'

/**
 * İşlem kaynağı — PostHog ve GlitchTip üzerinde manuel vs otomatik işlemleri ayırmak için zorunludur.
 */
export type OperationSource = 'MANUAL' | 'AUTOMATIC' | 'SCHEDULED' | 'RETRY' | 'SYSTEM'

/**
 * Standart işlem yaşam döngüsü olayları.
 */
export type OperationLifecycleEvent =
  | 'operation.clicked'
  | 'operation.started'
  | 'operation.completed'
  | 'operation.failed'
  | 'operation.cancelled'
  | 'operation.timeout'

/**
 * İzin verilen standart ürün analitiği olay adları.
 */
export type TelemetryEventName =
  | OperationLifecycleEvent
  | 'app.started'
  | 'app.shutdown'
  | 'app.startup_error'
  | 'screen.viewed'
  | 'ui.button_clicked'
  | 'ui.menu_selected'
  | 'ui.modal_opened'
  | 'ui.modal_closed'
  | 'ui.form_submitted'
  | 'feature.used'
  | 'ipc.error'
  | 'db.error'
  | (string & {})

export type TelemetrySeverity = 'fatal' | 'error' | 'warning' | 'info' | 'debug'

/**
 * Süreçler arası (Renderer -> IPC -> Main -> SQLite) korelasyon bağlamı.
 */
export interface CorrelationContext {
  operationId: string
  correlationId: string
  parentOperationId?: string
  operationName: string
  source: OperationSource
  screen?: string
  component?: string
  startedAt: number
}

/**
 * Takip edilen bir işlemin tam kaydı (başlangıç, bitiş, süre, durum).
 */
export interface TrackedOperationRecord extends CorrelationContext {
  status: 'started' | 'completed' | 'failed' | 'cancelled' | 'timeout'
  endedAt?: number
  durationMs?: number
  errorCode?: string
  metadata?: Record<string, unknown>
}

export interface TelemetryEventPayload {
  event: TelemetryEventName
  timestamp?: string
  distinctId?: string
  properties?: Record<string, unknown>
  correlation?: Partial<CorrelationContext>
}

export interface TelemetryErrorPayload {
  message: string
  name?: string
  stack?: string
  code?: string
  severity?: TelemetrySeverity
  processType?: TelemetryProcessType
  screen?: string
  component?: string
  operationId?: string
  correlationId?: string
  operationName?: string
  source?: OperationSource
  handled?: boolean
  fingerprint?: string[]
  tags?: Record<string, string>
  extra?: Record<string, unknown>
  timestamp?: string
}

export interface TelemetryConsentSettings {
  analyticsEnabled: boolean
  errorReportingEnabled: boolean
  updatedAt?: string
}

export interface TelemetryConfig {
  enabled: boolean
  environment: MonitoringEnvironment
  appName: string
  appVersion: string
  release: string
  installationId: string
  posthogHost?: string
  posthogApiKey?: string
  glitchTipDsn?: string
  /** Hassas ekranlarda session replay daima kapalıdır; yalnızca bilinçli opt-in ile kontrol edilir. */
  allowAutocapture: boolean
  allowSessionReplay: boolean
  requestTimeoutMs: number
  flushTimeoutMs: number
  maxQueueSize: number
  batchSize: number
  flushIntervalMs: number
  duplicateWindowMs: number
  maxDuplicatesPerWindow: number
  staleOperationThresholdMs: number
  sensitiveScreens: string[]
  consent: TelemetryConsentSettings
}

export interface ParsedGlitchTipDsn {
  protocol: 'http' | 'https'
  publicKey: string
  host: string
  port?: string
  projectId: string
  storeUrl: string
  envelopeUrl: string
}

export interface TelemetryStatusSnapshot {
  enabled: boolean
  environment: MonitoringEnvironment
  release: string
  appVersion: string
  posthogConfigured: boolean
  glitchTipConfigured: boolean
  analyticsEnabled: boolean
  errorReportingEnabled: boolean
  pendingEvents: number
  pendingErrors: number
  activeOperations: number
}

/**
 * Ürün analitiği adapter sözleşmesi (örn. PostHog).
 */
export interface IEventTracker {
  readonly name: string
  isEnabled(): boolean
  capture(event: TelemetryEventPayload): void
  flush(): Promise<void>
  shutdown(): Promise<void>
}

/**
 * Teknik hata ve exception raporlama adapter sözleşmesi (örn. GlitchTip / Sentry).
 */
export interface IErrorTracker {
  readonly name: string
  isEnabled(): boolean
  captureError(error: TelemetryErrorPayload): void
  flush(): Promise<void>
  shutdown(): Promise<void>
}

/**
 * Uçtan uca işlem yaşam döngüsü takip sözleşmesi.
 */
export interface IOperationTracker {
  generateId(prefix?: string): string
  startOperation(params: {
    operationName: string
    source: OperationSource
    operationId?: string
    correlationId?: string
    parentOperationId?: string
    screen?: string
    component?: string
    metadata?: Record<string, unknown>
    emitClick?: boolean
  }): CorrelationContext
  completeOperation(
    operationId: string,
    metadata?: Record<string, unknown>
  ): TrackedOperationRecord | null
  failOperation(
    operationId: string,
    error: unknown,
    options?: { code?: string; metadata?: Record<string, unknown> }
  ): TrackedOperationRecord | null
  cancelOperation(
    operationId: string,
    metadata?: Record<string, unknown>
  ): TrackedOperationRecord | null
  timeoutOperation(
    operationId: string,
    metadata?: Record<string, unknown>
  ): TrackedOperationRecord | null
  getActiveOperations(): TrackedOperationRecord[]
  detectStaleOperations(thresholdMs?: number): TrackedOperationRecord[]
  getOperation(operationId: string): TrackedOperationRecord | undefined
}
