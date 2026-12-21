/**
 * @module shared/telemetry/telemetryService
 * WorkDesk 360 Merkezi TelemetryService.
 * PostHog (IEventTracker) ve GlitchTip (IErrorTracker) adapter'larını izole ve
 * birbirinden bağımsız şekilde koordine eder. Monitoring hataları ana uygulamayı asla etkilemez.
 */

import { ErrorDeduplicator } from './deduplicator'
import { OperationTracker } from './operationTracker'
import { TelemetrySanitizer } from './sanitizer'
import type {
  CorrelationContext,
  IErrorTracker,
  IEventTracker,
  IOperationTracker,
  OperationSource,
  TelemetryConfig,
  TelemetryConsentSettings,
  TelemetryErrorPayload,
  TelemetryEventName,
  TelemetryEventPayload,
  TelemetryProcessType,
  TelemetryStatusSnapshot,
  TrackedOperationRecord
} from './types'

export class NoopEventTracker implements IEventTracker {
  public readonly name = 'noop-events'
  public isEnabled(): boolean {
    return false
  }
  public capture(): void {}
  public async flush(): Promise<void> {}
  public async shutdown(): Promise<void> {}
}

export class NoopErrorTracker implements IErrorTracker {
  public readonly name = 'noop-errors'
  public isEnabled(): boolean {
    return false
  }
  public captureError(): void {}
  public async flush(): Promise<void> {}
  public async shutdown(): Promise<void> {}
}

export interface TelemetryServiceOptions {
  config: TelemetryConfig
  processType: TelemetryProcessType
  eventTracker?: IEventTracker
  errorTracker?: IErrorTracker
  sanitizer?: TelemetrySanitizer
  deduplicator?: ErrorDeduplicator
  clock?: () => number
}

export class TelemetryService {
  private config: TelemetryConfig
  private readonly processType: TelemetryProcessType
  private eventTracker: IEventTracker
  private errorTracker: IErrorTracker
  public readonly sanitizer: TelemetrySanitizer
  private readonly deduplicator: ErrorDeduplicator
  public readonly operations: IOperationTracker

  constructor(options: TelemetryServiceOptions) {
    this.config = {
      ...options.config,
      consent: { ...options.config.consent }
    }
    this.processType = options.processType
    this.eventTracker = options.eventTracker ?? new NoopEventTracker()
    this.errorTracker = options.errorTracker ?? new NoopErrorTracker()
    this.sanitizer = options.sanitizer ?? new TelemetrySanitizer()
    this.deduplicator =
      options.deduplicator ??
      new ErrorDeduplicator({
        windowMs: this.config.duplicateWindowMs,
        maxPerWindow: this.config.maxDuplicatesPerWindow
      })

    this.operations = new OperationTracker(
      {
        onLifecycleEvent: (event, record, metadata) => {
          this.trackEvent(
            event,
            {
              ...metadata,
              operationId: record.operationId,
              correlationId: record.correlationId,
              parentOperationId: record.parentOperationId,
              operationName: record.operationName,
              source: record.source,
              status: record.status,
              screen: record.screen,
              component: record.component,
              durationMs: record.durationMs,
              errorCode: record.errorCode,
              success:
                record.status === 'completed'
                  ? true
                  : record.status === 'started'
                    ? undefined
                    : false
            },
            record
          )
        },
        onOperationError: (record, error, code) => {
          this.captureError(error, {
            code: code || 'OPERATION_ERROR',
            operationId: record.operationId,
            correlationId: record.correlationId,
            operationName: record.operationName,
            source: record.source,
            screen: record.screen,
            component: record.component,
            severity: 'error',
            handled: true
          })
        }
      },
      {
        defaultStaleThresholdMs: this.config.staleOperationThresholdMs,
        clock: options.clock
      }
    )
  }

  public getConfig(): TelemetryConfig {
    return { ...this.config, consent: { ...this.config.consent } }
  }

  public updateConsent(consent: Partial<TelemetryConsentSettings>): void {
    this.config = {
      ...this.config,
      consent: {
        ...this.config.consent,
        ...consent,
        updatedAt: new Date().toISOString()
      }
    }
  }

  public getStatus(): TelemetryStatusSnapshot {
    return {
      enabled: this.config.enabled,
      environment: this.config.environment,
      release: this.config.release,
      appVersion: this.config.appVersion,
      posthogConfigured: Boolean(this.config.posthogHost && this.config.posthogApiKey),
      glitchTipConfigured: Boolean(this.config.glitchTipDsn),
      analyticsEnabled: this.config.enabled && this.config.consent.analyticsEnabled,
      errorReportingEnabled: this.config.enabled && this.config.consent.errorReportingEnabled,
      pendingEvents: 0,
      pendingErrors: 0,
      activeOperations: this.operations.getActiveOperations().length
    }
  }

  public trackEvent(
    event: TelemetryEventName,
    properties?: Record<string, unknown>,
    correlation?: Partial<CorrelationContext>
  ): void {
    if (!this.config.enabled || !this.config.consent.analyticsEnabled) return
    if (!this.eventTracker.isEnabled()) return

    try {
      const payload: TelemetryEventPayload = this.sanitizer.sanitizeEvent({
        event,
        distinctId: this.config.installationId,
        correlation,
        properties: {
          ...properties,
          processType: this.processType,
          appVersion: this.config.appVersion,
          release: this.config.release,
          environment: this.config.environment
        }
      })

      this.eventTracker.capture(payload)
    } catch {
      // Telemetry failures must never disrupt the application
    }
  }

  public captureError(
    error: unknown,
    context?: Partial<Omit<TelemetryErrorPayload, 'message' | 'stack' | 'name'>> & {
      message?: string
      name?: string
      stack?: string
    }
  ): void {
    if (!this.config.enabled || !this.config.consent.errorReportingEnabled) return
    if (!this.errorTracker.isEnabled()) return

    try {
      const normalized = this.normalizeError(error)
      const sanitized = this.sanitizer.sanitizeError({
        message: context?.message || normalized.message,
        name: context?.name || normalized.name,
        stack: context?.stack || normalized.stack,
        code: context?.code || normalized.code,
        severity: context?.severity || 'error',
        processType: context?.processType || this.processType,
        screen: context?.screen,
        component: context?.component,
        operationId: context?.operationId,
        correlationId: context?.correlationId,
        operationName: context?.operationName,
        source: context?.source,
        handled: context?.handled ?? true,
        fingerprint: context?.fingerprint,
        tags: {
          app_version: this.config.appVersion,
          release: this.config.release,
          environment: this.config.environment,
          process_type: context?.processType || this.processType,
          ...(context?.code ? { error_code: context.code } : {}),
          ...(context?.source ? { operation_source: context.source } : {}),
          ...(context?.screen ? { screen: context.screen } : {}),
          ...(context?.component ? { component: context.component } : {}),
          ...(context?.tags || {})
        },
        extra: context?.extra
      })

      const dedupe = this.deduplicator.shouldAllow(sanitized)
      if (!dedupe.allowed) return

      this.errorTracker.captureError({
        ...sanitized,
        extra: {
          ...sanitized.extra,
          ...(dedupe.occurrenceCount > 1 ? { retryCount: dedupe.occurrenceCount } : {})
        }
      })
    } catch {
      // Telemetry failures must never disrupt the application
    }
  }

  public startOperation(params: {
    operationName: string
    source: OperationSource
    operationId?: string
    correlationId?: string
    parentOperationId?: string
    screen?: string
    component?: string
    metadata?: Record<string, unknown>
    emitClick?: boolean
  }): CorrelationContext {
    return this.operations.startOperation(params)
  }

  public completeOperation(
    operationId: string,
    metadata?: Record<string, unknown>
  ): TrackedOperationRecord | null {
    return this.operations.completeOperation(operationId, metadata)
  }

  public failOperation(
    operationId: string,
    error: unknown,
    options?: { code?: string; metadata?: Record<string, unknown> }
  ): TrackedOperationRecord | null {
    return this.operations.failOperation(operationId, error, options)
  }

  public cancelOperation(
    operationId: string,
    metadata?: Record<string, unknown>
  ): TrackedOperationRecord | null {
    return this.operations.cancelOperation(operationId, metadata)
  }

  public timeoutOperation(
    operationId: string,
    metadata?: Record<string, unknown>
  ): TrackedOperationRecord | null {
    return this.operations.timeoutOperation(operationId, metadata)
  }

  /**
   * Bir async işlemi start -> complete / fail yaşam döngüsüyle sarmalar.
   */
  public async trackAsyncOperation<T>(
    params: {
      operationName: string
      source: OperationSource
      operationId?: string
      correlationId?: string
      parentOperationId?: string
      screen?: string
      component?: string
      metadata?: Record<string, unknown>
      emitClick?: boolean
      timeoutMs?: number
    },
    fn: (ctx: CorrelationContext) => Promise<T>
  ): Promise<T> {
    const ctx = this.startOperation(params)
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined
    let didTimeout = false

    try {
      const work = fn(ctx)
      const result = params.timeoutMs
        ? await Promise.race([
            work,
            new Promise<never>((_, reject) => {
              timeoutHandle = setTimeout(() => {
                didTimeout = true
                this.timeoutOperation(ctx.operationId, { operationName: params.operationName })
                const timeoutErr = new Error(`Operation timed out: ${params.operationName}`)
                ;(timeoutErr as Error & { code?: string }).code = 'OPERATION_TIMEOUT'
                reject(timeoutErr)
              }, params.timeoutMs)
            })
          ])
        : await work

      this.completeOperation(ctx.operationId, { success: true })
      return result
    } catch (err) {
      if (!didTimeout) {
        this.failOperation(ctx.operationId, err)
      }
      throw err
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle)
    }
  }

  public detectStaleOperations(thresholdMs?: number): TrackedOperationRecord[] {
    return this.operations.detectStaleOperations(thresholdMs)
  }

  public async flush(): Promise<void> {
    await Promise.allSettled([
      this.safeAwait(() => this.eventTracker.flush()),
      this.safeAwait(() => this.errorTracker.flush())
    ])
  }

  public async shutdown(): Promise<void> {
    const stale = this.operations.detectStaleOperations(0)
    if (stale.length > 0) {
      this.trackEvent('app.shutdown', {
        staleCount: stale.length,
        reason: 'incomplete_operations_at_shutdown'
      })
    }

    await Promise.allSettled([
      this.safeAwait(() => this.eventTracker.shutdown()),
      this.safeAwait(() => this.errorTracker.shutdown())
    ])
  }

  private normalizeError(error: unknown): {
    message: string
    name: string
    stack?: string
    code?: string
  } {
    if (error instanceof Error) {
      const withCode = error as Error & { code?: unknown }
      return {
        message: error.message || error.name || 'Error',
        name: error.name || 'Error',
        stack: error.stack,
        code: typeof withCode.code === 'string' ? withCode.code : undefined
      }
    }
    if (typeof error === 'string') {
      return { message: error, name: 'Error' }
    }
    if (error && typeof error === 'object') {
      const obj = error as { message?: unknown; name?: unknown; stack?: unknown; code?: unknown }
      return {
        message: typeof obj.message === 'string' ? obj.message : 'Non-Error exception',
        name: typeof obj.name === 'string' ? obj.name : 'Error',
        stack: typeof obj.stack === 'string' ? obj.stack : undefined,
        code: typeof obj.code === 'string' ? obj.code : undefined
      }
    }
    return { message: String(error), name: 'Error' }
  }

  private async safeAwait(fn: () => Promise<void>): Promise<void> {
    try {
      await fn()
    } catch {
      // Never throw during flush/shutdown
    }
  }
}
