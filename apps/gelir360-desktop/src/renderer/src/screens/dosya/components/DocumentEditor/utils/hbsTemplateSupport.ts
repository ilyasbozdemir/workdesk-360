export const IHTIYAC_LISTESI_TEMPLATE_IDS = ['ihtiyac-listesi', 'ihtiyac_listesi'] as const

export type HbsSablonId = 'mektup'

/**
 * DocumentEditor'a gelen templateId değerinin şu an desteklenen
 * İhtiyaç Listesi HBS şablonuna karşılık gelip gelmediğini çözer.
 * Diğer tüm şablon kimlikleri için null döner.
 */
export function resolveHbsSablonId(templateId: string | undefined): HbsSablonId | null {
  const normalized = (templateId ?? '').trim().toLowerCase()
  if (!normalized) return null

  if ((IHTIYAC_LISTESI_TEMPLATE_IDS as readonly string[]).includes(normalized)) {
    return 'mektup'
  }

  return null
}

export function isIhtiyacListesiHbsSupported(templateId: string | undefined): boolean {
  return resolveHbsSablonId(templateId) !== null
}
