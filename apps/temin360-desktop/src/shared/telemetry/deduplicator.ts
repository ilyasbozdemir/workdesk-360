/**
 * @module shared/telemetry/deduplicator
 * GlitchTip / hata izleme servisine aynı hatanın kısa sürede tekrar tekrar gönderilmesini engeller.
 * Duplicate ve noisy error kontrolü uygular.
 */

import type { TelemetryErrorPayload } from './types'

interface Bucket {
  count: number
  windowStart: number
  lastSeen: number
}

export class ErrorDeduplicator {
  private readonly buckets = new Map<string, Bucket>()
  private readonly windowMs: number
  private readonly maxPerWindow: number
  private readonly maxBuckets: number

  constructor(options?: { windowMs?: number; maxPerWindow?: number; maxBuckets?: number }) {
    this.windowMs = options?.windowMs ?? 60_000
    this.maxPerWindow = options?.maxPerWindow ?? 5
    this.maxBuckets = options?.maxBuckets ?? 500
  }

  public computeFingerprint(error: TelemetryErrorPayload): string {
    if (error.fingerprint && error.fingerprint.length > 0) {
      return error.fingerprint.join('|')
    }
    const topFrame = (error.stack || '')
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.startsWith('at ')) || ''

    return [
      error.processType || 'unknown',
      error.name || 'Error',
      error.code || '',
      (error.message || '').slice(0, 160),
      topFrame.slice(0, 160)
    ].join('|')
  }

  /**
   * Gönderime izin veriliyorsa `{ allowed: true, occurrenceCount }` döner.
   * Limit aşıldıysa `{ allowed: false, occurrenceCount }` döner.
   */
  public shouldAllow(
    error: TelemetryErrorPayload,
    now = Date.now()
  ): { allowed: boolean; occurrenceCount: number; fingerprint: string } {
    const fingerprint = this.computeFingerprint(error)
    const existing = this.buckets.get(fingerprint)

    if (!existing || now - existing.windowStart >= this.windowMs) {
      this.evictIfNeeded(now)
      this.buckets.set(fingerprint, { count: 1, windowStart: now, lastSeen: now })
      return { allowed: true, occurrenceCount: 1, fingerprint }
    }

    existing.count += 1
    existing.lastSeen = now
    return {
      allowed: existing.count <= this.maxPerWindow,
      occurrenceCount: existing.count,
      fingerprint
    }
  }

  public reset(): void {
    this.buckets.clear()
  }

  private evictIfNeeded(now: number): void {
    if (this.buckets.size < this.maxBuckets) return
    for (const [key, bucket] of this.buckets.entries()) {
      if (now - bucket.windowStart >= this.windowMs) {
        this.buckets.delete(key)
      }
    }
    // Still full: remove oldest entry
    if (this.buckets.size >= this.maxBuckets) {
      const oldestKey = this.buckets.keys().next().value
      if (oldestKey) this.buckets.delete(oldestKey)
    }
  }
}
