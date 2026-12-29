import { describe, expect, it, vi } from 'vitest'
import { GlitchTipErrorAdapter, parseStackTraceFrames } from '../glitchTipAdapter'
import { PostHogEventAdapter } from '../postHogAdapter'

describe('GlitchTipErrorAdapter', () => {
  it('parses V8 stack traces into Sentry-compatible frames (oldest first)', () => {
    const stack = [
      'Error: Boom',
      '    at saveDocument (D:/app/src/main/doc.ts:42:13)',
      '    at D:/app/node_modules/lib/index.js:10:5'
    ].join('\n')

    const frames = parseStackTraceFrames(stack)
    expect(frames).toHaveLength(2)
    expect(frames[0].in_app).toBe(false)
    expect(frames[1]).toEqual({
      function: 'saveDocument',
      filename: 'D:/app/src/main/doc.ts',
      lineno: 42,
      colno: 13,
      in_app: true
    })
  })

  it('sends Sentry-formatted error payload and handles unreachable server gracefully', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 })
    const adapter = new GlitchTipErrorAdapter({
      dsn: 'https://testkey@glitchtip.local/7',
      environment: 'production',
      release: 'temin360-desktop@1.0.0-rc.99',
      appVersion: '1.0.0-rc.99',
      installationId: 'anon-id-1',
      fetchImpl: fetchMock as unknown as typeof fetch
    })

    adapter.captureError({
      message: 'IPC failed',
      name: 'IpcError',
      code: 'IPC_TIMEOUT',
      processType: 'renderer',
      operationId: 'op_1',
      correlationId: 'corr_1',
      screen: '/dosya/:id'
    })

    await adapter.flush()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://glitchtip.local/api/7/store/')
    const body = JSON.parse(init.body as string)
    expect(body.release).toBe('temin360-desktop@1.0.0-rc.99')
    expect(body.environment).toBe('production')
    expect(body.tags.operation_id).toBe('op_1')
    expect(body.tags.correlation_id).toBe('corr_1')
    expect(body.user.id).toBe('anon-id-1')

    // Now simulate offline / network failure
    const offlineFetch = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'))
    const offlineAdapter = new GlitchTipErrorAdapter({
      dsn: 'https://testkey@glitchtip.local/7',
      environment: 'production',
      release: 'temin360-desktop@1.0.0-rc.99',
      appVersion: '1.0.0-rc.99',
      installationId: 'anon-id-1',
      fetchImpl: offlineFetch as unknown as typeof fetch
    })
    offlineAdapter.captureError({ message: 'Offline error' })
    await expect(offlineAdapter.flush()).resolves.toBeUndefined()
  })
})

describe('PostHogEventAdapter', () => {
  it('batches events and sends them to /batch/ endpoint without throwing when offline', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 })
    const adapter = new PostHogEventAdapter({
      host: 'https://posthog.local/',
      apiKey: 'phc_test_key',
      installationId: 'anon-id-2',
      batchSize: 2,
      flushIntervalMs: 60_000,
      fetchImpl: fetchMock as unknown as typeof fetch
    })

    adapter.capture({
      event: 'operation.started',
      properties: { source: 'MANUAL', screen: '/dosya/:id' },
      correlation: { operationId: 'op_99', correlationId: 'corr_99' }
    })
    adapter.capture({
      event: 'operation.completed',
      properties: { source: 'MANUAL', durationMs: 120 },
      correlation: { operationId: 'op_99', correlationId: 'corr_99' }
    })

    await adapter.shutdown()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://posthog.local/batch/')
    const body = JSON.parse(init.body as string)
    expect(body.api_key).toBe('phc_test_key')
    expect(body.batch).toHaveLength(2)
    expect(body.batch[0].distinct_id).toBe('anon-id-2')
    expect(body.batch[0].properties.correlationId).toBe('corr_99')

    // Offline resilience
    const offlineFetch = vi.fn().mockRejectedValue(new Error('ENOTFOUND'))
    const offlineAdapter = new PostHogEventAdapter({
      host: 'https://posthog.local',
      apiKey: 'phc_test_key',
      installationId: 'anon-id-2',
      fetchImpl: offlineFetch as unknown as typeof fetch
    })
    offlineAdapter.capture({ event: 'ui.button_clicked' })
    await expect(offlineAdapter.shutdown()).resolves.toBeUndefined()
  })
})
