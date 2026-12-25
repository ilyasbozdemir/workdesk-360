import {
  getTemplateAliases,
  toCanonicalDocId,
  CANONICAL_TEMPLATE_ALIASES
} from '@temin360/direct-procurement-core'
import { normalizeForMatch } from '@renderer/utils/formatters'

export { normalizeForMatch, getTemplateAliases, toCanonicalDocId }

/**
 * Tek doğruluk kaynağı `@temin360/direct-procurement-core` içindeki
 * `CANONICAL_TEMPLATE_ALIASES` haritasıdır.
 * Geriye dönük uyumluluk için `SABLON_ALIAS_MAP[key]` okumalarını core paketine yönlendirir.
 */
export const SABLON_ALIAS_MAP: Record<string, string[]> = new Proxy(
  {} as Record<string, string[]>,
  {
    get: (_target, prop: string) => {
      if (typeof prop !== 'string') return undefined
      const clean = prop.replace(/\.html$/, '').toLowerCase().trim()
      if (!clean) return undefined
      return getTemplateAliases(clean)
    },
    has: (_target, prop: string) => {
      if (typeof prop !== 'string') return false
      const clean = prop.replace(/\.html$/, '').toLowerCase().trim()
      return clean in CANONICAL_TEMPLATE_ALIASES
    }
  }
)

export function findSablonByAlias(sablons: any[] | undefined | null, targetKey: string): any {
  if (!sablons || sablons.length === 0 || !targetKey) return null

  const cleanTarget = targetKey
    .replace(/\.html$/, '')
    .toLowerCase()
    .trim()
  const candidateKeys = getTemplateAliases(cleanTarget)

  // 1. Exact match on dosya_adi (with or without .html)
  for (const key of candidateKeys) {
    const found = sablons.find((s: any) => {
      const fileBase = (s.dosya_adi || '')
        .replace(/\.html$/, '')
        .toLowerCase()
        .trim()
      return fileBase === key
    })
    if (found) return found
  }

  // 2. Exact match on route_path or id
  for (const key of candidateKeys) {
    const found = sablons.find((s: any) => {
      const route = String(s.route_path || s.id || '')
        .toLowerCase()
        .trim()
      return route === key
    })
    if (found) return found
  }

  // 3. Fallback: Normalized title/name exact match
  for (const key of candidateKeys) {
    const normKey = normalizeForMatch(key)
    const found = sablons.find((s: any) => {
      const normSablonName = normalizeForMatch(s.ad || s.dosya_adi || '')
      return normSablonName === normKey
    })
    if (found) return found
  }

  // 4. Substring fallback
  for (const key of candidateKeys) {
    const normKey = normalizeForMatch(key)
    const found = sablons.find((s: any) => {
      const normSablonName = normalizeForMatch(s.ad || s.dosya_adi || '')
      return normSablonName.includes(normKey) || normKey.includes(normSablonName)
    })
    if (found) return found
  }

  return null
}
