/**
 * Canonical HTML -> Mustache template compiler.
 * - `<span data-ph="key">...</span>` -> `{{key}}`
 * - `<div data-cond="flag">...</div>` -> `{{#flag}}...{{/flag}}`
 * - `<div data-each="list">...</div>` -> `{{#list}}...{{/list}}`
 */
export function compileToMustache(html: string): string {
  if (!html || typeof html !== 'string') return ''

  let result = html
  result = result.replace(
    /<span[^>]*\bdata-ph=["']([^"']+)["'][^>]*>(?:[\s\S]*?)<\/span>/gi,
    (_match, key) => `{{${key.trim()}}}`
  )
  result = result.replace(
    /<span[^>]*\bdata-ph=["']([^"']+)["'][^>]*\/>/gi,
    (_match, key) => `{{${key.trim()}}}`
  )

  return compileBlockDirectives(result)
}

function compileBlockDirectives(html: string): string {
  let current = html
  let changed = true
  let maxPasses = 50

  while (changed && maxPasses > 0) {
    changed = false
    maxPasses--

    const condRegex =
      /<([a-zA-Z0-9]+)[^>]*\bdata-cond=["']([^"']+)["'][^>]*>((?:(?!<[a-zA-Z0-9]+[^>]*\b(?:data-cond|data-each)\b)[\s\S])*?)<\/\1>/i
    const condMatch = current.match(condRegex)
    if (condMatch) {
      const [, , flagName, innerContent] = condMatch
      current = current.replace(condMatch[0], `{{#${flagName.trim()}}}${innerContent}{{/${flagName.trim()}}}`)
      changed = true
      continue
    }

    const eachRegex =
      /<([a-zA-Z0-9]+)[^>]*\bdata-each=["']([^"']+)["'][^>]*>((?:(?!<[a-zA-Z0-9]+[^>]*\b(?:data-cond|data-each)\b)[\s\S])*?)<\/\1>/i
    const eachMatch = current.match(eachRegex)
    if (eachMatch) {
      const [, , listName, innerContent] = eachMatch
      current = current.replace(eachMatch[0], `{{#${listName.trim()}}}${innerContent}{{/${listName.trim()}}}`)
      changed = true
      continue
    }
  }

  return current
}
