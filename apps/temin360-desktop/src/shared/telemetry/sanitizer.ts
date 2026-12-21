/**
 * @module shared/telemetry/sanitizer
 * Merkezi veri temizleme ve gizlilik filtresi (Allowlist-First).
 * WorkDesk 360 / TEMİN 360 belge içerikleri, firma/kurum verileri, teklifler,
 * kişisel bilgiler, SQL parametreleri, dosya yolları ve gizli anahtarlar
 * telemetry sistemlerine gönderilmeden önce kesinlikle filtrelenir.
 */

import type { TelemetryErrorPayload, TelemetryEventPayload } from './types'

/**
 * Event payload'larında dışarı çıkmasına izin verilen güvenli alan adları (Allowlist).
 */
export const ALLOWED_PROPERTY_KEYS = new Set<string>([
  'operationId',
  'correlationId',
  'parentOperationId',
  'operationName',
  'source',
  'status',
  'durationMs',
  'errorCode',
  'screen',
  'component',
  'action',
  'buttonId',
  'menuId',
  'modalId',
  'formId',
  'featureName',
  'featureCategory',
  'processType',
  'appVersion',
  'release',
  'environment',
  'platform',
  'arch',
  'edition',
  'channel',
  'handlerName',
  'tableName',
  'retryCount',
  'itemCount',
  'rowCount',
  'success',
  'cancelled',
  'timedOut',
  'handled',
  'layoutMode',
  'theme',
  'isPackaged',
  'staleCount',
  'exitCode',
  'reason'
])

/**
 * Kesinlikle engellenen (allowlist'e asla giremeyen ve derin taramada temizlenen) alan adı parçaları.
 */
const FORBIDDEN_KEY_PATTERN =
  /(password|passwd|secret|token|apikey|api_key|dsn|auth|cookie|credential|private.?key|tc.?kimlik|tckn|vkn|vergi|iban|email|mail|phone|telefon|adres|address|isim|ad.?soyad|personel|kurum|firma|sirket|teklif|tutar|fiyat|bedel|miktar|belge|icerik|content|html|xml|docx|pdf|blob|base64|attachment|file.?content|buffer|sql|query|params|parameters|form.?data|values|payload|body|raw|username|hostname|user.?data)/i

const SECRET_VALUE_PATTERNS: Array<{ regex: RegExp; replacement: string }> = [
  // Bearer / API token patterns
  { regex: /Bearer\s+[A-Za-z0-9._\-]+/gi, replacement: 'Bearer [REDACTED]' },
  // Sentry/GlitchTip DSN credentials
  { regex: /https?:\/\/[A-Za-z0-9]+@[^\s]+/gi, replacement: '[REDACTED_URL]' },
  // OpenAI / Anthropic / PostHog key patterns
  { regex: /\b(sk-[A-Za-z0-9_\-]{12,}|phc_[A-Za-z0-9_\-]{12,}|phx_[A-Za-z0-9_\-]{12,})\b/g, replacement: '[REDACTED_KEY]' },
  // Email addresses
  { regex: /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/g, replacement: '[REDACTED_EMAIL]' },
  // Turkish IBAN
  { regex: /\bTR\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi, replacement: '[REDACTED_IBAN]' },
  // 11-digit national ID (TCKN) candidate
  { regex: /\b[1-9]\d{10}\b/g, replacement: '[REDACTED_ID]' },
  // Phone numbers (TR style)
  { regex: /(?:\+90|0)\s?\(?\d{3}\)?[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}/g, replacement: '[REDACTED_PHONE]' },
  // Windows user home path (anonymize username)
  { regex: /[A-Za-z]:\\Users\\[^\\\/\s:'"]+/gi, replacement: 'C:\\Users\\[USER]' },
  // Unix/macOS user home path
  { regex: /\/(?:Users|home)\/[^\\\/\s:'"]+/g, replacement: '/Users/[USER]' },
  // SQL literal values in single quotes
  { regex: /VALUES\s*\([^)]*\)/gi, replacement: 'VALUES ([REDACTED])' },
  { regex: /WHERE\s+[\s\S]{0,120}(?:=\s*'[^']*')/gi, replacement: 'WHERE [REDACTED]' }
]

const MAX_STRING_LENGTH = 512
const MAX_STACK_LENGTH = 8000
const MAX_ARRAY_LENGTH = 20

export class TelemetrySanitizer {
  private readonly allowedKeys: Set<string>

  constructor(extraAllowedKeys: string[] = []) {
    this.allowedKeys = new Set(ALLOWED_PROPERTY_KEYS)
    for (const key of extraAllowedKeys) {
      if (!FORBIDDEN_KEY_PATTERN.test(key)) {
        this.allowedKeys.add(key)
      }
    }
  }

  public sanitizeString(input: string, maxLength = MAX_STRING_LENGTH): string {
    let result = input
    for (const rule of SECRET_VALUE_PATTERNS) {
      result = result.replace(rule.regex, rule.replacement)
    }
    if (result.length > maxLength) {
      return `${result.slice(0, maxLength)}...[truncated]`
    }
    return result
  }

  public sanitizeStack(stack?: string): string | undefined {
    if (!stack || typeof stack !== 'string') return undefined
    return this.sanitizeString(stack, MAX_STACK_LENGTH)
  }

  public sanitizeRoutePath(rawPath?: string): string | undefined {
    if (!rawPath || typeof rawPath !== 'string') return undefined
    // Strip query string and hash parameters that could carry dossier numbers or search strings
    const stripped = rawPath.split('?')[0].split('#')[0].trim()
    if (!stripped) return undefined
    // Replace numeric path segments (IDs) with :id
    const normalized = stripped.replace(/\/\d+(?=\/|$)/g, '/:id')
    return this.sanitizeString(normalized, 160)
  }

  public sanitizeValue(value: unknown, depth = 0): unknown {
    if (value === null || value === undefined) return value
    if (depth > 3) return '[MAX_DEPTH]'

    const type = typeof value
    if (type === 'boolean' || type === 'number') {
      return Number.isFinite(value as number) || type === 'boolean' ? value : String(value)
    }
    if (type === 'string') {
      return this.sanitizeString(value as string)
    }
    if (Array.isArray(value)) {
      return value.slice(0, MAX_ARRAY_LENGTH).map((item) => this.sanitizeValue(item, depth + 1))
    }
    if (type === 'object') {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (FORBIDDEN_KEY_PATTERN.test(k)) continue
        if (depth === 0 && !this.allowedKeys.has(k)) continue
        out[k] = this.sanitizeValue(v, depth + 1)
      }
      return out
    }
    return undefined
  }

  /**
   * Event property nesnesini yalnızca allowlist anahtarları ve temizlenmiş değerlerle döndürür.
   */
  public sanitizeProperties(properties?: Record<string, unknown>): Record<string, unknown> {
    if (!properties || typeof properties !== 'object') return {}
    const sanitized: Record<string, unknown> = {}

    for (const [key, value] of Object.entries(properties)) {
      if (FORBIDDEN_KEY_PATTERN.test(key)) continue
      if (!this.allowedKeys.has(key)) continue

      if (key === 'screen' && typeof value === 'string') {
        const cleanScreen = this.sanitizeRoutePath(value)
        if (cleanScreen) sanitized[key] = cleanScreen
        continue
      }

      const cleanValue = this.sanitizeValue(value, 1)
      if (cleanValue !== undefined) {
        sanitized[key] = cleanValue
      }
    }

    return sanitized
  }

  public sanitizeEvent(payload: TelemetryEventPayload): TelemetryEventPayload {
    const cleanProps = this.sanitizeProperties(payload.properties)
    const correlation = payload.correlation
      ? {
          operationId: payload.correlation.operationId
            ? this.sanitizeString(payload.correlation.operationId, 80)
            : undefined,
          correlationId: payload.correlation.correlationId
            ? this.sanitizeString(payload.correlation.correlationId, 80)
            : undefined,
          parentOperationId: payload.correlation.parentOperationId
            ? this.sanitizeString(payload.correlation.parentOperationId, 80)
            : undefined,
          operationName: payload.correlation.operationName
            ? this.sanitizeString(payload.correlation.operationName, 120)
            : undefined,
          source: payload.correlation.source,
          screen: this.sanitizeRoutePath(payload.correlation.screen),
          component: payload.correlation.component
            ? this.sanitizeString(payload.correlation.component, 120)
            : undefined
        }
      : undefined

    return {
      event: this.sanitizeString(payload.event, 100),
      timestamp: payload.timestamp || new Date().toISOString(),
      distinctId: payload.distinctId ? this.sanitizeString(payload.distinctId, 80) : undefined,
      properties: cleanProps,
      correlation
    }
  }

  public sanitizeTags(tags?: Record<string, string>): Record<string, string> {
    if (!tags || typeof tags !== 'object') return {}
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(tags)) {
      if (FORBIDDEN_KEY_PATTERN.test(k)) continue
      if (typeof v === 'string' && v.trim()) {
        out[k] = this.sanitizeString(v, 120)
      }
    }
    return out
  }

  public sanitizeError(payload: TelemetryErrorPayload): TelemetryErrorPayload {
    return {
      message: this.sanitizeString(payload.message || 'Unknown error', 1000),
      name: payload.name ? this.sanitizeString(payload.name, 100) : 'Error',
      stack: this.sanitizeStack(payload.stack),
      code: payload.code ? this.sanitizeString(payload.code, 64) : undefined,
      severity: payload.severity || 'error',
      processType: payload.processType || 'unknown',
      screen: this.sanitizeRoutePath(payload.screen),
      component: payload.component ? this.sanitizeString(payload.component, 120) : undefined,
      operationId: payload.operationId ? this.sanitizeString(payload.operationId, 80) : undefined,
      correlationId: payload.correlationId
        ? this.sanitizeString(payload.correlationId, 80)
        : undefined,
      operationName: payload.operationName
        ? this.sanitizeString(payload.operationName, 120)
        : undefined,
      source: payload.source,
      handled: payload.handled,
      fingerprint: payload.fingerprint?.slice(0, 8).map((p) => this.sanitizeString(p, 120)),
      tags: this.sanitizeTags(payload.tags),
      extra: this.sanitizeProperties(payload.extra),
      timestamp: payload.timestamp || new Date().toISOString()
    }
  }
}
