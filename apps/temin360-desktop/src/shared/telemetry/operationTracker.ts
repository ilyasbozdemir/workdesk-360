/**
 * @module shared/telemetry/operationTracker
 * Uçtan uca işlem yaşam döngüsü takibi:
 * operation.clicked -> operation.started -> operation.completed | failed | cancelled | timeout
 * Başlangıç/bitiş zamanı, süre hesabı, correlationId üretimi ve tamamlanmamış (stale) işlem tespiti sağlar.
 */

import type {
  CorrelationContext,
  IOperationTracker,
  OperationLifecycleEvent,
  OperationSource,
  TrackedOperationRecord
} from './types'

export interface OperationTrackerCallbacks {
  onLifecycleEvent: (
    event: OperationLifecycleEvent,
    record: TrackedOperationRecord,
    metadata?: Record<string, unknown>
  ) => void
  onOperationError?: (record: TrackedOperationRecord, error: unknown, code?: string) => void
}

function defaultGenerateId(prefix = 'op'): string {
  const g = globalThis as { crypto?: { randomUUID?: () => string } }
  if (typeof g.crypto?.randomUUID === 'function') {
    return `${prefix}_${g.crypto.randomUUID()}`
  }
  const random = Math.random().toString(36).slice(2, 10)
  return `${prefix}_${Date.now().toString(36)}_${random}`
}

export class OperationTracker implements IOperationTracker {
  private readonly activeOperations = new Map<string, TrackedOperationRecord>()
  private readonly recentCompleted = new Map<string, TrackedOperationRecord>()
  private readonly maxHistory: number
  private readonly defaultStaleThresholdMs: number
  private readonly callbacks: OperationTrackerCallbacks
  private readonly clock: () => number

  constructor(
    callbacks: OperationTrackerCallbacks,
    options?: {
      maxHistory?: number
      defaultStaleThresholdMs?: number
      clock?: () => number
    }
  ) {
    this.callbacks = callbacks
    this.maxHistory = options?.maxHistory ?? 200
    this.defaultStaleThresholdMs = options?.defaultStaleThresholdMs ?? 30_000
    this.clock = options?.clock ?? (() => Date.now())
  }

  public generateId(prefix = 'op'): string {
    return defaultGenerateId(prefix)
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
    const operationId = params.operationId || this.generateId('op')
    const correlationId = params.correlationId || operationId
    const startedAt = this.clock()

    const record: TrackedOperationRecord = {
      operationId,
      correlationId,
      parentOperationId: params.parentOperationId,
      operationName: params.operationName,
      source: params.source,
      screen: params.screen,
      component: params.component,
      startedAt,
      status: 'started',
      metadata: params.metadata
    }

    this.activeOperations.set(operationId, record)

    if (params.emitClick) {
      this.safeEmit('operation.clicked', record, params.metadata)
    }
    this.safeEmit('operation.started', record, params.metadata)

    return {
      operationId: record.operationId,
      correlationId: record.correlationId,
      parentOperationId: record.parentOperationId,
      operationName: record.operationName,
      source: record.source,
      screen: record.screen,
      component: record.component,
      startedAt: record.startedAt
    }
  }

  public completeOperation(
    operationId: string,
    metadata?: Record<string, unknown>
  ): TrackedOperationRecord | null {
    return this.finishOperation(operationId, 'completed', 'operation.completed', metadata)
  }

  public failOperation(
    operationId: string,
    error: unknown,
    options?: { code?: string; metadata?: Record<string, unknown> }
  ): TrackedOperationRecord | null {
    const errorCode =
      options?.code ||
      (error && typeof error === 'object' && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : undefined) ||
      'OPERATION_ERROR'

    const record = this.finishOperation(
      operationId,
      'failed',
      'operation.failed',
      {
        ...options?.metadata,
        errorCode,
        success: false
      },
      errorCode
    )

    if (record && this.callbacks.onOperationError) {
      try {
        this.callbacks.onOperationError(record, error, errorCode)
      } catch {
        // Telemetry callback failure must never throw into app code
      }
    }

    return record
  }

  public cancelOperation(
    operationId: string,
    metadata?: Record<string, unknown>
  ): TrackedOperationRecord | null {
    return this.finishOperation(operationId, 'cancelled', 'operation.cancelled', {
      ...metadata,
      cancelled: true,
      success: false
    })
  }

  public timeoutOperation(
    operationId: string,
    metadata?: Record<string, unknown>
  ): TrackedOperationRecord | null {
    return this.finishOperation(
      operationId,
      'timeout',
      'operation.timeout',
      {
        ...metadata,
        timedOut: true,
        success: false
      },
      'OPERATION_TIMEOUT'
    )
  }

  public getActiveOperations(): TrackedOperationRecord[] {
    return Array.from(this.activeOperations.values()).map((r) => ({ ...r }))
  }

  public detectStaleOperations(thresholdMs?: number): TrackedOperationRecord[] {
    const limit = thresholdMs ?? this.defaultStaleThresholdMs
    const now = this.clock()
    const stale: TrackedOperationRecord[] = []

    for (const record of this.activeOperations.values()) {
      if (now - record.startedAt >= limit) {
        stale.push({ ...record, durationMs: now - record.startedAt })
      }
    }
    return stale
  }

  public getOperation(operationId: string): TrackedOperationRecord | undefined {
    const active = this.activeOperations.get(operationId)
    if (active) return { ...active }
    const completed = this.recentCompleted.get(operationId)
    return completed ? { ...completed } : undefined
  }

  private finishOperation(
    operationId: string,
    status: TrackedOperationRecord['status'],
    event: OperationLifecycleEvent,
    metadata?: Record<string, unknown>,
    errorCode?: string
  ): TrackedOperationRecord | null {
    const record = this.activeOperations.get(operationId)
    if (!record) return null

    const endedAt = this.clock()
    const finished: TrackedOperationRecord = {
      ...record,
      status,
      endedAt,
      durationMs: Math.max(0, endedAt - record.startedAt),
      errorCode: errorCode ?? record.errorCode,
      metadata: {
        ...record.metadata,
        ...metadata
      }
    }

    this.activeOperations.delete(operationId)
    this.recentCompleted.set(operationId, finished)
    this.trimHistory()

    this.safeEmit(event, finished, finished.metadata)
    return finished
  }

  private trimHistory(): void {
    while (this.recentCompleted.size > this.maxHistory) {
      const oldestKey = this.recentCompleted.keys().next().value
      if (!oldestKey) break
      this.recentCompleted.delete(oldestKey)
    }
  }

  private safeEmit(
    event: OperationLifecycleEvent,
    record: TrackedOperationRecord,
    metadata?: Record<string, unknown>
  ): void {
    try {
      this.callbacks.onLifecycleEvent(event, record, metadata)
    } catch {
      // Never allow monitoring errors to disrupt the host application
    }
  }
}
