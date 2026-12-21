/**
 * @module renderer/services/telemetry/useOperationTracker
 * React bileşenlerinde kullanıcı etkileşimlerini ve async işlemleri
 * operationId / correlationId ile izlemek için hook.
 */

import { useCallback } from 'react'
import { getRendererTelemetry } from './rendererTelemetry'
import type { CorrelationContext, OperationSource } from '../../../../shared/telemetry'

export interface TrackOperationOptions {
  operationName: string
  source?: OperationSource
  screen?: string
  component?: string
  emitClick?: boolean
  timeoutMs?: number
  metadata?: Record<string, unknown>
}

export function useOperationTracker(defaultComponent?: string, defaultScreen?: string) {
  const runOperation = useCallback(
    async <T,>(
      options: TrackOperationOptions,
      fn: (ctx: CorrelationContext) => Promise<T>
    ): Promise<T> => {
      return getRendererTelemetry().trackAsyncOperation(
        {
          operationName: options.operationName,
          source: options.source ?? 'MANUAL',
          screen: options.screen ?? defaultScreen,
          component: options.component ?? defaultComponent,
          emitClick: options.emitClick ?? true,
          timeoutMs: options.timeoutMs,
          metadata: options.metadata
        },
        fn
      )
    },
    [defaultComponent, defaultScreen]
  )

  const startOperation = useCallback(
    (options: TrackOperationOptions): CorrelationContext => {
      return getRendererTelemetry().startOperation({
        operationName: options.operationName,
        source: options.source ?? 'MANUAL',
        screen: options.screen ?? defaultScreen,
        component: options.component ?? defaultComponent,
        emitClick: options.emitClick ?? true,
        metadata: options.metadata
      })
    },
    [defaultComponent, defaultScreen]
  )

  return {
    runOperation,
    startOperation,
    completeOperation: (operationId: string, metadata?: Record<string, unknown>) =>
      getRendererTelemetry().completeOperation(operationId, metadata),
    failOperation: (operationId: string, error: unknown, code?: string) =>
      getRendererTelemetry().failOperation(operationId, error, { code }),
    cancelOperation: (operationId: string, metadata?: Record<string, unknown>) =>
      getRendererTelemetry().cancelOperation(operationId, metadata)
  }
}
