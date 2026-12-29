/**
 * @module shared/telemetry/config
 * Self-hosted PostHog ve GlitchTip yapılandırmasını ortam değişkenlerinden güvenli şekilde okur.
 * Kaynak kod içinde hiçbir gerçek DSN veya API anahtarı sabitlenmez.
 */

import type { MonitoringEnvironment, ParsedGlitchTipDsn, TelemetryConfig } from './types'

export const DEFAULT_SENSITIVE_SCREENS: string[] = [
  '/dosya',
  '/dosyalar',
  '/belge-onizleme',
  '/ayarlar',
  '/sistem/yedekleme',
  '/tanimlar/firma',
  '/tanimlar/personel',
  '/tanimlar/kurum'
]

export function normalizeEnvironment(raw?: string | null, isPackaged = false): MonitoringEnvironment {
  const value = (raw || '').trim().toLowerCase()
  if (value === 'production' || value === 'prod') return 'production'
  if (value === 'staging' || value === 'stage') return 'staging'
  if (value === 'test' || value === 'testing') return 'test'
  if (value === 'development' || value === 'dev') return 'development'
  return isPackaged ? 'production' : 'development'
}

export function normalizePostHogHost(rawHost?: string | null): string | undefined {
  if (!rawHost || typeof rawHost !== 'string') return undefined
  const trimmed = rawHost.trim().replace(/\/+$/, '')
  if (!trimmed) return undefined
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined
    }
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`
  } catch {
    return undefined
  }
}

/**
 * Standart Sentry / GlitchTip DSN değerini ayrıştırır.
 * Format: https://<public_key>@<host>[:<port>]/<project_id>
 */
export function parseGlitchTipDsn(rawDsn?: string | null): ParsedGlitchTipDsn | null {
  if (!rawDsn || typeof rawDsn !== 'string') return null
  const trimmed = rawDsn.trim()
  if (!trimmed) return null

  try {
    const parsed = new URL(trimmed)
    const protocol = parsed.protocol === 'http:' ? 'http' : parsed.protocol === 'https:' ? 'https' : null
    const publicKey = parsed.username
    const pathSegments = parsed.pathname.split('/').filter(Boolean)
    const projectId = pathSegments.pop()

    if (!protocol || !publicKey || !parsed.hostname || !projectId) {
      return null
    }

    const basePath = pathSegments.length > 0 ? `/${pathSegments.join('/')}` : ''
    const hostPort = parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname
    const origin = `${protocol}://${hostPort}${basePath}`

    return {
      protocol,
      publicKey,
      host: parsed.hostname,
      port: parsed.port || undefined,
      projectId,
      storeUrl: `${origin}/api/${projectId}/store/`,
      envelopeUrl: `${origin}/api/${projectId}/envelope/`
    }
  } catch {
    return null
  }
}

export function parseBooleanEnv(raw?: string | boolean | null, fallback = false): boolean {
  if (typeof raw === 'boolean') return raw
  if (typeof raw !== 'string') return fallback
  const value = raw.trim().toLowerCase()
  if (value === 'true' || value === '1' || value === 'yes' || value === 'on') return true
  if (value === 'false' || value === '0' || value === 'no' || value === 'off') return false
  return fallback
}

export interface CreateTelemetryConfigInput {
  env?: Record<string, string | undefined>
  appName?: string
  appVersion: string
  installationId: string
  isPackaged?: boolean
  overrides?: Partial<TelemetryConfig>
}

export function createTelemetryConfig(input: CreateTelemetryConfigInput): TelemetryConfig {
  const env = input.env ?? {}
  const appName = input.appName ?? 'temin360-desktop'
  const environment = normalizeEnvironment(
    env.MONITORING_ENVIRONMENT ?? env.NODE_ENV,
    Boolean(input.isPackaged)
  )

  const posthogHost = normalizePostHogHost(env.POSTHOG_HOST)
  const posthogApiKey = env.POSTHOG_PROJECT_API_KEY?.trim() || undefined
  const glitchTipDsn = env.GLITCHTIP_DSN?.trim() || undefined

  const hasAnyEndpoint = Boolean((posthogHost && posthogApiKey) || parseGlitchTipDsn(glitchTipDsn))
  const explicitEnabled = parseBooleanEnv(env.MONITORING_ENABLED, hasAnyEndpoint)
  const enabled = explicitEnabled && environment !== 'test' ? true : parseBooleanEnv(env.MONITORING_ENABLED, false)

  const release = env.MONITORING_RELEASE?.trim() || `${appName}@${input.appVersion}`

  return {
    enabled: Boolean(enabled),
    environment,
    appName,
    appVersion: input.appVersion,
    release,
    installationId: input.installationId,
    posthogHost,
    posthogApiKey,
    glitchTipDsn,
    // TEMİN 360 hassas kurumsal veri içerdiğinden autocapture ve session replay varsayılan olarak KAPALIDIR.
    allowAutocapture: false,
    allowSessionReplay: false,
    requestTimeoutMs: 5000,
    flushTimeoutMs: 2500,
    maxQueueSize: 200,
    batchSize: 20,
    flushIntervalMs: 10000,
    duplicateWindowMs: 60000,
    maxDuplicatesPerWindow: 5,
    staleOperationThresholdMs: 30000,
    sensitiveScreens: [...DEFAULT_SENSITIVE_SCREENS],
    consent: {
      analyticsEnabled: true,
      errorReportingEnabled: true
    },
    ...input.overrides
  }
}

export function isSensitiveScreen(screenPath: string | undefined, sensitiveScreens: string[]): boolean {
  if (!screenPath) return false
  const clean = screenPath.split('?')[0].split('#')[0].trim().toLowerCase()
  return sensitiveScreens.some((pattern) => clean.startsWith(pattern.toLowerCase()))
}
