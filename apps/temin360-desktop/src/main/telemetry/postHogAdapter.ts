/**
 * @module main/telemetry/postHogAdapter
 * Self-hosted PostHog HTTP Capture/Batch adaptörü (IEventTracker).
 * - DOM autocapture ve session replay riski olmadan yalnızca allowlist'ten geçmiş yapısal eventleri gönderir.
 * - Batch kuyruğu ve periyodik flush ile ağ yükünü minimize eder.
 * - Bağlantı koptuğunda ana uygulamayı bloklamaz.
 */

import { normalizePostHogHost } from '../../shared/telemetry/config'
import type { IEventTracker, TelemetryEventPayload } from '../../shared/telemetry/types'

export interface PostHogAdapterOptions {
  host?: string
  apiKey?: string
  installationId: string
  batchSize?: number
  flushIntervalMs?: number
  requestTimeoutMs?: number
  maxQueueSize?: number
  fetchImpl?: typeof fetch
}

interface PostHogBatchItem {
  event: string
  distinct_id: string
  timestamp: string
  properties: Record<string, unknown>
}

export class PostHogEventAdapter implements IEventTracker {
  public readonly name = 'posthog'
  private readonly host?: string
  private readonly apiKey?: string
  private readonly installationId: string
  private readonly batchSize: number
  private readonly flushIntervalMs: number
  private readonly requestTimeoutMs: number
  private readonly maxQueueSize: number
  private readonly fetchImpl: typeof fetch
  private readonly queue: PostHogBatchItem[] = []
  private flushTimer: ReturnType<typeof setInterval> | null = null
  private isFlushing = false
  private isShutdown = false

  constructor(options: PostHogAdapterOptions) {
    this.host = normalizePostHogHost(options.host)
    this.apiKey = options.apiKey?.trim() || undefined
    this.installationId = options.installationId
    this.batchSize = Math.max(1, options.batchSize ?? 20)
    this.flushIntervalMs = Math.max(1000, options.flushIntervalMs ?? 10_000)
    this.requestTimeoutMs = options.requestTimeoutMs ?? 5000
    this.maxQueueSize = options.maxQueueSize ?? 200
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch

    if (this.isEnabled() && this.flushIntervalMs > 0) {
      this.flushTimer = setInterval(() => {
        void this.flush()
      }, this.flushIntervalMs)
      if (typeof (this.flushTimer as { unref?: () => void }).unref === 'function') {
        ;(this.flushTimer as { unref: () => void }).unref()
      }
    }
  }

  public isEnabled(): boolean {
    return Boolean(
      this.host && this.apiKey && !this.isShutdown && typeof this.fetchImpl === 'function'
    )
  }

  public getPendingCount(): number {
    return this.queue.length
  }

  public capture(event: TelemetryEventPayload): void {
    if (!this.isEnabled()) return

    try {
      const item: PostHogBatchItem = {
        event: event.event,
        distinct_id: event.distinctId || this.installationId,
        timestamp: event.timestamp || new Date().toISOString(),
        properties: {
          ...event.properties,
          ...(event.correlation?.operationId
            ? { operationId: event.correlation.operationId }
            : {}),
          ...(event.correlation?.correlationId
            ? { correlationId: event.correlation.correlationId }
            : {}),
          ...(event.correlation?.parentOperationId
            ? { parentOperationId: event.correlation.parentOperationId }
            : {}),
          ...(event.correlation?.operationName
            ? { operationName: event.correlation.operationName }
            : {}),
          ...(event.correlation?.source ? { source: event.correlation.source } : {}),
          $lib: 'temin360-telemetry',
          $lib_version: '1.0.0'
        }
      }

      if (this.queue.length >= this.maxQueueSize) {
        this.queue.shift()
      }
      this.queue.push(item)

      if (this.queue.length >= this.batchSize) {
        void this.flush()
      }
    } catch {
      // Never propagate monitoring errors
    }
  }

  public async flush(): Promise<void> {
    if (!this.host || !this.apiKey || this.isFlushing || this.queue.length === 0) return
    if (typeof this.fetchImpl !== 'function') return

    this.isFlushing = true
    try {
      while (this.queue.length > 0) {
        const batch = this.queue.splice(0, this.batchSize)
        if (batch.length === 0) break
        await this.sendBatch(batch)
      }
    } finally {
      this.isFlushing = false
    }
  }

  public async shutdown(): Promise<void> {
    this.isShutdown = true
    if (this.flushTimer) {
      clearInterval(this.flushTimer)
      this.flushTimer = null
    }
    await this.flush()
  }

  private async sendBatch(batch: PostHogBatchItem[]): Promise<void> {
    if (!this.host || !this.apiKey) return
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.requestTimeoutMs)

    try {
      await this.fetchImpl(`${this.host}/batch/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          api_key: this.apiKey,
          historical_migration: false,
          batch
        }),
        signal: controller.signal
      })
    } catch {
      // Offline / unreachable PostHog server must never crash or stall the app
    } finally {
      clearTimeout(timer)
    }
  }
}
