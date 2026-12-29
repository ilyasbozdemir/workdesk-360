/**
 * @module main/telemetry/glitchTipAdapter
 * GlitchTip / Sentry uyumlu hafif HTTP Store adaptörü (IErrorTracker).
 * - Ağır native veya Electron-sürüm bağımlı SDK içermez (Electron 39+ & bytecode uyumlu).
 * - Stack trace karelerini (function, filename, lineno, colno) korur.
 * - Bağlantı koptuğunda ana uygulamayı bloklamaz; kuyruk sınırlıdır ve timeout kullanır.
 */

import crypto from 'crypto'
import { parseGlitchTipDsn } from '../../shared/telemetry/config'
import type {
  IErrorTracker,
  ParsedGlitchTipDsn,
  TelemetryErrorPayload
} from '../../shared/telemetry/types'

export interface GlitchTipAdapterOptions {
  dsn?: string
  environment: string
  release: string
  appVersion: string
  installationId: string
  requestTimeoutMs?: number
  maxQueueSize?: number
  fetchImpl?: typeof fetch
}

interface SentryStackFrame {
  filename: string
  function: string
  lineno?: number
  colno?: number
  in_app: boolean
}

export function parseStackTraceFrames(stack?: string): SentryStackFrame[] {
  if (!stack) return []
  const frames: SentryStackFrame[] = []
  const lines = stack.split('\n')

  for (const rawLine of lines) {
    const line = rawLine.trim()
    // V8 format: "at functionName (file:line:col)" or "at file:line:col"
    const matchWithFn = line.match(/^at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)$/)
    const matchNoFn = !matchWithFn ? line.match(/^at\s+(.+?):(\d+):(\d+)$/) : null

    if (matchWithFn) {
      const fnName = matchWithFn[1]
      const filename = matchWithFn[2]
      frames.push({
        function: fnName,
        filename,
        lineno: Number(matchWithFn[3]),
        colno: Number(matchWithFn[4]),
        in_app: !filename.includes('node_modules') && !filename.startsWith('node:')
      })
    } else if (matchNoFn) {
      const filename = matchNoFn[1]
      frames.push({
        function: '<anonymous>',
        filename,
        lineno: Number(matchNoFn[2]),
        colno: Number(matchNoFn[3]),
        in_app: !filename.includes('node_modules') && !filename.startsWith('node:')
      })
    }
  }

  // Sentry/GlitchTip expects frames ordered oldest -> newest
  return frames.reverse()
}

export class GlitchTipErrorAdapter implements IErrorTracker {
  public readonly name = 'glitchtip'
  private readonly parsedDsn: ParsedGlitchTipDsn | null
  private readonly environment: string
  private readonly release: string
  private readonly appVersion: string
  private readonly installationId: string
  private readonly requestTimeoutMs: number
  private readonly maxQueueSize: number
  private readonly fetchImpl: typeof fetch
  private readonly queue: Record<string, unknown>[] = []
  private isFlushing = false
  private isShutdown = false

  constructor(options: GlitchTipAdapterOptions) {
    this.parsedDsn = parseGlitchTipDsn(options.dsn)
    this.environment = options.environment
    this.release = options.release
    this.appVersion = options.appVersion
    this.installationId = options.installationId
    this.requestTimeoutMs = options.requestTimeoutMs ?? 5000
    this.maxQueueSize = options.maxQueueSize ?? 100
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch
  }

  public isEnabled(): boolean {
    return Boolean(this.parsedDsn && !this.isShutdown && typeof this.fetchImpl === 'function')
  }

  public getPendingCount(): number {
    return this.queue.length
  }

  public captureError(error: TelemetryErrorPayload): void {
    if (!this.isEnabled() || !this.parsedDsn) return

    try {
      const eventBody = this.buildSentryEvent(error)
      if (this.queue.length >= this.maxQueueSize) {
        this.queue.shift()
      }
      this.queue.push(eventBody)
      void this.flush()
    } catch {
      // Never propagate monitoring errors
    }
  }

  public buildSentryEvent(error: TelemetryErrorPayload): Record<string, unknown> {
    const eventId = crypto.randomUUID().replace(/-/g, '')
    const frames = parseStackTraceFrames(error.stack)

    return {
      event_id: eventId,
      timestamp: error.timestamp || new Date().toISOString(),
      platform: 'node',
      level: error.severity || 'error',
      release: this.release,
      environment: this.environment,
      logger: `workdesk360.${error.processType || 'unknown'}`,
      user: {
        id: this.installationId
      },
      tags: {
        app_version: this.appVersion,
        release: this.release,
        environment: this.environment,
        process_type: error.processType || 'unknown',
        ...(error.code ? { error_code: error.code } : {}),
        ...(error.screen ? { screen: error.screen } : {}),
        ...(error.component ? { component: error.component } : {}),
        ...(error.operationName ? { operation_name: error.operationName } : {}),
        ...(error.source ? { operation_source: error.source } : {}),
        ...(error.operationId ? { operation_id: error.operationId } : {}),
        ...(error.correlationId ? { correlation_id: error.correlationId } : {}),
        ...(error.tags || {})
      },
      extra: {
        ...(error.extra || {}),
        ...(error.operationId ? { operationId: error.operationId } : {}),
        ...(error.correlationId ? { correlationId: error.correlationId } : {}),
        ...(error.operationName ? { operationName: error.operationName } : {}),
        ...(error.source ? { source: error.source } : {})
      },
      exception: {
        values: [
          {
            type: error.name || 'Error',
            value: error.message || 'Unknown error',
            mechanism: {
              type: 'generic',
              handled: error.handled ?? true
            },
            ...(frames.length > 0 ? { stacktrace: { frames } } : {})
          }
        ]
      },
      ...(error.fingerprint && error.fingerprint.length > 0
        ? { fingerprint: error.fingerprint }
        : {})
    }
  }

  public async flush(): Promise<void> {
    if (!this.parsedDsn || this.isFlushing || this.queue.length === 0) return
    if (typeof this.fetchImpl !== 'function') return

    this.isFlushing = true
    try {
      while (this.queue.length > 0) {
        const eventBody = this.queue.shift()
        if (!eventBody) break
        await this.sendEvent(eventBody)
      }
    } finally {
      this.isFlushing = false
    }
  }

  public async shutdown(): Promise<void> {
    this.isShutdown = true
    await this.flush()
  }

  private async sendEvent(eventBody: Record<string, unknown>): Promise<void> {
    if (!this.parsedDsn) return
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.requestTimeoutMs)

    try {
      const authHeader = `Sentry sentry_version=7, sentry_client=temin360-telemetry/1.0.0, sentry_key=${this.parsedDsn.publicKey}`
      await this.fetchImpl(this.parsedDsn.storeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sentry-Auth': authHeader
        },
        body: JSON.stringify(eventBody),
        signal: controller.signal
      })
    } catch {
      // Offline / unreachable GlitchTip server must never crash or stall the app
    } finally {
      clearTimeout(timer)
    }
  }
}
