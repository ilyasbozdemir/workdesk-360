import { compileToMustache } from './compiler'
import { evaluateAllConditions } from './evaluator'
import type { ConditionDefinition, HtmlSanitizer, RenderContext, TemplateRenderer } from './types'

/**
 * Lightweight fallback sanitizer stripping `<script>`, inline `on*` handlers,
 * and `javascript:` URLs. Inject DOMPurify via `options.sanitizer` in production.
 */
export function defaultSanitizeHtml(html: string): string {
  if (!html || typeof html !== 'string') return ''
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2')
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Minimal Mustache-compatible renderer supporting `{{key}}` and `{{#section}}...{{/section}}`.
 * Inject `Mustache.render` via `options.templateRenderer` for full spec compliance.
 */
export function defaultTemplateRenderer(template: string, context: RenderContext): string {
  let out = template.replace(
    /\{\{#([a-zA-Z0-9_.-]+)\}\}([\s\S]*?)\{\{\/\1\}\}/g,
    (_m, key: string, inner: string) => {
      const value = context[key]
      if (!value) return ''
      if (Array.isArray(value)) {
        return value
          .map((item) =>
            typeof item === 'object' && item !== null
              ? defaultTemplateRenderer(inner, { ...context, ...(item as RenderContext) })
              : defaultTemplateRenderer(inner, { ...context, '.': item })
          )
          .join('')
      }
      return defaultTemplateRenderer(inner, context)
    }
  )

  out = out.replace(/\{\{([a-zA-Z0-9_.-]+)\}\}/g, (_m, key: string) => {
    const val = context[key]
    return val === undefined || val === null ? '' : escapeHtml(val)
  })

  return out
}

export interface RenderDocumentOptions {
  sanitizeOutput?: boolean
  sanitizer?: HtmlSanitizer
  templateRenderer?: TemplateRenderer
}

export function renderDocument(
  rawHtml: string,
  context: RenderContext = {},
  conditions: ConditionDefinition[] = [],
  options: RenderDocumentOptions = {}
): string {
  if (!rawHtml || typeof rawHtml !== 'string') return ''

  const sanitize = options.sanitizer ?? defaultSanitizeHtml
  const renderTemplate = options.templateRenderer ?? defaultTemplateRenderer

  const cleanInput = sanitize(rawHtml)
  const compiledTemplate = compileToMustache(cleanInput)
  const conditionFlags = evaluateAllConditions(conditions, context)
  const rendered = renderTemplate(compiledTemplate, { ...context, ...conditionFlags })

  return options.sanitizeOutput !== false ? sanitize(rendered) : rendered
}
