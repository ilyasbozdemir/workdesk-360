import type { PlaceholderDefinition } from './types'

/**
 * Resolves placeholders across three scopes.
 * Priority: belge > grup > genel
 */
export function resolvePlaceholders(
  genelList: PlaceholderDefinition[] = [],
  grupList: PlaceholderDefinition[] = [],
  belgeList: PlaceholderDefinition[] = []
): PlaceholderDefinition[] {
  const mergedMap = new Map<string, PlaceholderDefinition>()

  for (const item of genelList) {
    if (item.anahtar) mergedMap.set(item.anahtar, { ...item, kapsam: 'genel' })
  }
  for (const item of grupList) {
    if (item.anahtar) mergedMap.set(item.anahtar, { ...item, kapsam: 'grup' })
  }
  for (const item of belgeList) {
    if (item.anahtar) mergedMap.set(item.anahtar, { ...item, kapsam: 'belge' })
  }

  return Array.from(mergedMap.values()).sort((a, b) => {
    const orderA = a.sira !== undefined && a.sira !== null ? a.sira : 9999
    const orderB = b.sira !== undefined && b.sira !== null ? b.sira : 9999
    return orderA !== orderB ? orderA - orderB : a.anahtar.localeCompare(b.anahtar)
  })
}

export function extractUsedPlaceholderKeys(html: string): string[] {
  if (!html || typeof html !== 'string') return []
  const matches = html.match(/data-ph=["']([^"']+)["']/gi) || []
  return Array.from(
    new Set(matches.map((m) => m.replace(/data-ph=["']/i, '').replace(/["']$/, '').trim()))
  ).filter(Boolean)
}

export function extractUsedConditionFlags(html: string): string[] {
  if (!html || typeof html !== 'string') return []
  const matches = html.match(/data-cond=["']([^"']+)["']/gi) || []
  return Array.from(
    new Set(matches.map((m) => m.replace(/data-cond=["']/i, '').replace(/["']$/, '').trim()))
  ).filter(Boolean)
}
