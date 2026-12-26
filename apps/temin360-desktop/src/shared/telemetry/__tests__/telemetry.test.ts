import { describe, expect, it, vi } from 'vitest'
import {
  createTelemetryConfig,
  ErrorDeduplicator,
  parseGlitchTipDsn,
  TelemetrySanitizer,
  TelemetryService,
  type IErrorTracker,
  type IEventTracker,
  type TelemetryErrorPayload,
  type TelemetryEventPayload
} from '../index'

function createSpyEventTracker(): IEventTracker & { events: TelemetryEventPayload[] } {
  const events: TelemetryEventPayload[] = []
  return {
    name: 'spy-events',
    events,
    isEnabled: () => true,
    capture: (e) => events.push(e),
    flush: vi.fn(async () => {}),
    shutdown: vi.fn(async () => {})
  }
}

function createSpyErrorTracker(): IErrorTracker & { errors: TelemetryErrorPayload[] } {
  const errors: TelemetryErrorPayload[] = []
  return {
    name: 'spy-errors',
    errors,
    isEnabled: () => true,
    captureError: (e) => errors.push(e),
    flush: vi.fn(async () => {}),
    shutdown: vi.fn(async () => {})
  }
}

describe('TelemetryConfig & DSN Parsing', () => {
  it('parses valid self-hosted GlitchTip DSN', () => {
    const parsed = parseGlitchTipDsn('https://abc123key@glitchtip.example.local:8443/42')
    expect(parsed).toEqual({
      protocol: 'https',
      publicKey: 'abc123key',
      host: 'glitchtip.example.local',
      port: '8443',
      projectId: '42',
      storeUrl: 'https://glitchtip.example.local:8443/api/42/store/',
      envelopeUrl: 'https://glitchtip.example.local:8443/api/42/envelope/'
    })
  })

  it('returns null for invalid DSN and disables autocapture/replay by default', () => {
    expect(parseGlitchTipDsn('not-a-valid-dsn')).toBeNull()
    const cfg = createTelemetryConfig({
      env: { MONITORING_ENABLED: 'true', MONITORING_ENVIRONMENT: 'production' },
      appVersion: '1.0.0-rc.99',
      installationId: 'anon-123'
    })
    expect(cfg.allowAutocapture).toBe(false)
    expect(cfg.allowSessionReplay).toBe(false)
    expect(cfg.environment).toBe('production')
    expect(cfg.release).toBe('temin360-desktop@1.0.0-rc.99')
  })
})

describe('TelemetrySanitizer (Privacy & Allowlist)', () => {
  const sanitizer = new TelemetrySanitizer()

  it('strips forbidden keys and non-allowlisted keys from event properties', () => {
    const result = sanitizer.sanitizeProperties({
      operationId: 'op_1',
      correlationId: 'corr_1',
      source: 'MANUAL',
      screen: '/dosya/12345?firma=Acme&teklif=50000',
      // Forbidden / non-allowlisted:
      firmaAdi: 'Gizli Firma A.S.',
      teklifTutari: 125000,
      sql: "SELECT * FROM TANIM_Firma WHERE vkn='1234567890'",
      params: ['secret'],
      password: 'super-secret-password',
      apiKey: 'phc_1234567890abcdef',
      belgeIcerigi: 'confidential document html',
      customUnlistedField: 'should-be-dropped'
    })

    expect(result).toEqual({
      operationId: 'op_1',
      correlationId: 'corr_1',
      source: 'MANUAL',
      screen: '/dosya/:id'
    })
  })

  it('redacts emails, IBANs, TCKNs, tokens, phone numbers, and user home paths from strings/stacks', () => {
    const raw =
      'Error at C:\\Users\\ilyas bozdemir\\doc.pdf email=user@example.com iban=TR330006100519786457841326 tckn=12345678901 phone=+90 555 123 45 67 Bearer secret.jwt.token phc_abcdef1234567890'
    const clean = sanitizer.sanitizeString(raw)

    expect(clean).not.toContain('ilyas bozdemir')
    expect(clean).not.toContain('user@example.com')
    expect(clean).not.toContain('TR330006100519786457841326')
    expect(clean).not.toContain('12345678901')
    expect(clean).not.toContain('555 123 45 67')
    expect(clean).not.toContain('secret.jwt.token')
    expect(clean).not.toContain('phc_abcdef1234567890')
    expect(clean).toContain('[USER]')
    expect(clean).toContain('[REDACTED_EMAIL]')
    expect(clean).toContain('[REDACTED_IBAN]')
    expect(clean).toContain('[REDACTED_ID]')
    expect(clean).toContain('[REDACTED_PHONE]')
    expect(clean).toContain('Bearer [REDACTED]')
    expect(clean).toContain('[REDACTED_KEY]')
  })
})

describe('ErrorDeduplicator', () => {
  it('allows up to maxPerWindow identical errors and suppresses noisy duplicates', () => {
    const dedup = new ErrorDeduplicator({ windowMs: 60_000, maxPerWindow: 2 })
    const err: TelemetryErrorPayload = {
      message: 'SQLITE_BUSY',
      name: 'Error',
      processType: 'main',
      code: 'DB_ERROR'
    }

    expect(dedup.shouldAllow(err, 1000).allowed).toBe(true)
    expect(dedup.shouldAllow(err, 2000).allowed).toBe(true)
    expect(dedup.shouldAllow(err, 3000).allowed).toBe(false)
    // After window expires, allow again
    expect(dedup.shouldAllow(err, 65_000).allowed).toBe(true)
  })
})

describe('TelemetryService (Integration & Scenarios)', () => {
  it('tracks MANUAL operation lifecycle and preserves correlationId', async () => {
    let now = 1000
    const eventTracker = createSpyEventTracker()
    const errorTracker = createSpyErrorTracker()
    const config = createTelemetryConfig({
      env: { MONITORING_ENABLED: 'true', MONITORING_ENVIRONMENT: 'production' },
      appVersion: '1.0.0',
      installationId: 'anon-device-1'
    })
    const service = new TelemetryService({
      config,
      processType: 'renderer',
      eventTracker,
      errorTracker,
      clock: () => now
    })

    const result = await service.trackAsyncOperation(
      {
        operationName: 'document.save',
        source: 'MANUAL',
        screen: '/dosya/42',
        component: 'DocumentEditor',
        emitClick: true
      },
      async (ctx) => {
        now += 250
        // Child span simulating IPC -> Main correlation
        const child = service.startOperation({
          operationName: 'ipc.db.save',
          source: 'SYSTEM',
          correlationId: ctx.correlationId,
          parentOperationId: ctx.operationId
        })
        now += 100
        service.completeOperation(child.operationId)
        return 'saved'
      }
    )

    expect(result).toBe('saved')
    expect(errorTracker.errors).toHaveLength(0)

    const events = eventTracker.events.map((e) => e.event)
    expect(events).toContain('operation.clicked')
    expect(events).toContain('operation.started')
    expect(events).toContain('operation.completed')

    const correlationIds = new Set(
      eventTracker.events.map((e) => e.correlation?.correlationId).filter(Boolean)
    )
    expect(correlationIds.size).toBe(1)

    const completedParent = eventTracker.events.find(
      (e) => e.event === 'operation.completed' && e.correlation?.operationName === 'document.save'
    )
    expect(completedParent?.properties?.durationMs).toBe(350)
    expect(completedParent?.properties?.source).toBe('MANUAL')
  })

  it('tracks AUTOMATIC operations separately and reports failures to both PostHog and GlitchTip', async () => {
    const eventTracker = createSpyEventTracker()
    const errorTracker = createSpyErrorTracker()
    const config = createTelemetryConfig({
      env: { MONITORING_ENABLED: 'true', MONITORING_ENVIRONMENT: 'production' },
      appVersion: '1.0.0',
      installationId: 'anon-device-2'
    })
    const service = new TelemetryService({
      config,
      processType: 'main',
      eventTracker,
      errorTracker
    })

    await expect(
      service.trackAsyncOperation(
        {
          operationName: 'cloud.sync',
          source: 'AUTOMATIC'
        },
        async () => {
          const err = new Error('Network unavailable') as Error & { code?: string }
          err.code = 'SYNC_OFFLINE'
          throw err
        }
      )
    ).rejects.toThrow('Network unavailable')

    const failEvent = eventTracker.events.find((e) => e.event === 'operation.failed')
    expect(failEvent).toBeDefined()
    expect(failEvent?.properties?.source).toBe('AUTOMATIC')
    expect(failEvent?.properties?.errorCode).toBe('SYNC_OFFLINE')

    expect(errorTracker.errors).toHaveLength(1)
    expect(errorTracker.errors[0].correlationId).toBe(failEvent?.correlation?.correlationId)
    expect(errorTracker.errors[0].code).toBe('SYNC_OFFLINE')
  })

  it('detects incomplete (stale) operations and reports them on shutdown', async () => {
    let now = 10_000
    const eventTracker = createSpyEventTracker()
    const config = createTelemetryConfig({
      env: { MONITORING_ENABLED: 'true', MONITORING_ENVIRONMENT: 'production' },
      appVersion: '1.0.0',
      installationId: 'anon-device-3',
      overrides: { staleOperationThresholdMs: 5000 }
    })
    const service = new TelemetryService({
      config,
      processType: 'main',
      eventTracker,
      clock: () => now
    })

    const ctx = service.startOperation({
      operationName: 'pdf.generate',
      source: 'MANUAL'
    })
    now += 8000

    const stale = service.detectStaleOperations()
    expect(stale).toHaveLength(1)
    expect(stale[0].operationId).toBe(ctx.operationId)
    expect(stale[0].durationMs).toBe(8000)

    await service.shutdown()
    const shutdownEvent = eventTracker.events.find((e) => e.event === 'app.shutdown')
    expect(shutdownEvent?.properties?.staleCount).toBe(1)
  })

  it('isolates adapter failures so broken PostHog or GlitchTip never crashes the app', async () => {
    const brokenEvents: IEventTracker = {
      name: 'broken-posthog',
      isEnabled: () => true,
      capture: () => {
        throw new Error('PostHog crashed')
      },
      flush: async () => {
        throw new Error('PostHog flush failed')
      },
      shutdown: async () => {
        throw new Error('PostHog shutdown failed')
      }
    }
    const spyErrors = createSpyErrorTracker()
    const config = createTelemetryConfig({
      env: { MONITORING_ENABLED: 'true', MONITORING_ENVIRONMENT: 'production' },
      appVersion: '1.0.0',
      installationId: 'anon-device-4'
    })
    const service = new TelemetryService({
      config,
      processType: 'main',
      eventTracker: brokenEvents,
      errorTracker: spyErrors
    })

    expect(() => service.trackEvent('ui.button_clicked', { buttonId: 'btn-save' })).not.toThrow()
    expect(() => service.captureError(new Error('Real app error'))).not.toThrow()
    expect(spyErrors.errors).toHaveLength(1)
    await expect(service.flush()).resolves.toBeUndefined()
    await expect(service.shutdown()).resolves.toBeUndefined()
  })
})
