/**
 * @module main/telemetry/observabilityAdapter
 * WorkDesk 360 self-hosted Observability Dashboard (@worksuite-360/telemetry-node) adaptörü.
 * Mevcut GlitchTip/PostHog adaptörleriyle paralel çalışarak tüm olay ve hataları
 * `apps/observability-dashboard` (/api/ingest/events) uç noktasına da iletir.
 */

import { HttpEventTransport } from '@worksuite-360/telemetry-client'
import { TelemetryNodeClient } from '@worksuite-360/telemetry-node'
import type {
  IErrorTracker,
  IEventTracker,
  TelemetryErrorPayload,
  TelemetryEventPayload
} from '../../shared/telemetry/types'

export interface ObservabilityAdapterOptions {
  projectId: string
  environment: 'production' | 'staging' | 'development'
  release: string
  endpoint?: string
  apiKey?: string
  enabled?: boolean
  batchSize?: number
  flushIntervalMs?: number
  requestTimeoutMs?: number
  maxQueueSize?: number
}

export class ObservabilityAdapter implements IEventTracker, IErrorTracker {
  public readonly name = 'observability-dashboard'
  private readonly enabled: boolean
  private readonly transport: HttpEventTransport
  private readonly client: TelemetryNodeClient
  private isShutdown = false

  constructor(options: ObservabilityAdapterOptions) {
    this.enabled = Boolean(options.enabled && options.endpoint)
    this.transport = new HttpEventTransport({
      endpoint: options.endpoint ?? 'http://127.0.0.1:4318/api/ingest/events',
      apiKey: options.apiKey ?? 'dev-local-key',
      batchSize: options.batchSize ?? 20,
      flushIntervalMs: options.flushIntervalMs ?? 5000,
      timeoutMs: options.requestTimeoutMs ?? 5000,
      maxQueueSize: options.maxQueueSize ?? 300
    })

    this.client = new TelemetryNodeClient({
      projectId: options.projectId,
      environment: options.environment,
      release: options.release,
      sink: this.transport,
      // Global Node hooks are already managed by mainTelemetry.ts
      captureUncaughtExceptions: false,
      captureUnhandledRejections: false
    })

    if (this.enabled) {
      void this.client.start()
    }
  }

  public getNodeClient(): TelemetryNodeClient {
    return this.client
  }

  public getPendingCount(): number {
    return this.transport.queueLength
  }

  public isEnabled(): boolean {
    return this.enabled && !this.isShutdown
  }

  public capture(event: TelemetryEventPayload): void {
    if (!this.isEnabled()) return
    void this.client.captureAnalytics({
      name: event.event,
      category: event.correlation?.source ?? 'app',
      properties: {
        ...(event.properties ?? {}),
        ...(event.correlation?.operationId ? { operationId: event.correlation.operationId } : {}),
        ...(event.correlation?.correlationId
          ? { correlationId: event.correlation.correlationId }
          : {}),
        ...(event.correlation?.operationName
          ? { operationName: event.correlation.operationName }
          : {}),
        ...(event.correlation?.screen ? { screen: event.correlation.screen } : {})
      }
    })
  }

  public captureError(error: TelemetryErrorPayload): void {
    if (!this.isEnabled()) return
    const err = new Error(error.message)
    err.name = error.name ?? error.code ?? 'Error'
    if (error.stack) err.stack = error.stack

    const mappedSeverity =
      error.severity === 'fatal' ||
      error.severity === 'error' ||
      error.severity === 'warning' ||
      error.severity === 'info'
        ? error.severity
        : 'error'

    void this.client.captureException(err, {
      severity: mappedSeverity,
      handled: error.handled ?? true,
      processType: error.processType === 'renderer' ? 'renderer' : 'main',
      tags: {
        ...(error.tags ?? {}),
        ...(error.code ? { code: error.code } : {}),
        ...(error.screen ? { screen: error.screen } : {}),
        ...(error.operationName ? { operationName: error.operationName } : {})
      },
      extra: error.extra
    })
  }

  public async flush(): Promise<void> {
    if (!this.enabled) return
    await this.client.flush()
  }

  public async shutdown(): Promise<void> {
    if (this.isShutdown) return
    this.isShutdown = true
    await this.client.stop()
  }
}

export class CompositeEventTracker implements IEventTracker {
  public readonly name = 'composite-events'
  constructor(private readonly trackers: readonly IEventTracker[]) {}

  public isEnabled(): boolean {
    return this.trackers.some((t) => t.isEnabled())
  }

  public capture(event: TelemetryEventPayload): void {
    for (const tracker of this.trackers) {
      if (tracker.isEnabled()) tracker.capture(event)
    }
  }

  public async flush(): Promise<void> {
    await Promise.all(this.trackers.map((t) => t.flush()))
  }

  public async shutdown(): Promise<void> {
    await Promise.all(this.trackers.map((t) => t.shutdown()))
  }
}

export class CompositeErrorTracker implements IErrorTracker {
  public readonly name = 'composite-errors'
  constructor(private readonly trackers: readonly IErrorTracker[]) {}

  public isEnabled(): boolean {
    return this.trackers.some((t) => t.isEnabled())
  }

  public captureError(error: TelemetryErrorPayload): void {
    for (const tracker of this.trackers) {
      if (tracker.isEnabled()) tracker.captureError(error)
    }
  }

  public async flush(): Promise<void> {
    await Promise.all(this.trackers.map((t) => t.flush()))
  }

  public async shutdown(): Promise<void> {
    await Promise.all(this.trackers.map((t) => t.shutdown()))
  }
}
