/**
 * Kullanıcının belge üzerinde bilerek temizlediği alanların izlenmesi.
 *
 * Neden gerekli:
 * - `applyRefreshPolicy` (Yenile) ve `smartMergeDocumentData` (yeniden açma) taze
 *   DB verisini boş snapshot alanlarına geri yazar. Kullanıcı bir alanı bilerek
 *   boşalttıysa bu davranış onun kararını geri alır (veri kaybı).
 * - Snapshot'a `_clearedFields` dizisi yazılarak bu alanlar korunur; hem
 *   `applyRefreshPolicy` hem `smartMergeDocumentData` bu listeyi dikkate alır.
 *
 * Kural: Bir alan önceki halinde doluyken şimdi boş/undefined ise "bilinçli
 * temizlendi" olarak işaretlenir; yeniden doldurulursa işaret kaldırılır.
 */

export const CLEARED_FIELDS_KEY = '_clearedFields'

function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

export function getClearedFields(data: Record<string, any> | null | undefined): string[] {
  const raw = data?.[CLEARED_FIELDS_KEY]
  if (!Array.isArray(raw)) return []
  return raw.filter((key): key is string => typeof key === 'string' && key.trim() !== '')
}

/**
 * Önceki ve yeni form verisini karşılaştırarak güncel `_clearedFields` listesini üretir.
 * Önceden işaretlenmiş alanlar korunur; yeniden doldurulan alanların işareti kaldırılır.
 */
export function diffClearedFields(
  prev: Record<string, any> | null | undefined,
  next: Record<string, any> | null | undefined,
): string[] {
  const cleared = new Set<string>(getClearedFields(prev))
  if (!next) return [...cleared]

  for (const key of Object.keys(next)) {
    if (key === CLEARED_FIELDS_KEY) continue
    const nextEmpty = isEmptyValue(next[key])
    const prevEmpty = isEmptyValue(prev?.[key])
    if (nextEmpty && !prevEmpty) {
      cleared.add(key)
    } else if (!nextEmpty) {
      cleared.delete(key)
    }
  }
  // Silinen (undefined yapılan) alanlar da bilinçli temizleme sayılır.
  for (const key of Object.keys(prev ?? {})) {
    if (key === CLEARED_FIELDS_KEY) continue
    if (!(key in next) && !isEmptyValue(prev?.[key])) {
      cleared.add(key)
    }
  }
  return [...cleared]
}

/**
 * `setFormData((prev) => ...)` güncelleyicileri içinde kullanılır: değişiklikleri
 * uygular ve `_clearedFields` işaretlerini tek noktadan günceller.
 */
export function withClearedFieldTracking(
  prev: Record<string, any>,
  updated: Record<string, any>,
): Record<string, any> {
  const cleared = diffClearedFields(prev, updated)
  if (cleared.length > 0) {
    updated[CLEARED_FIELDS_KEY] = cleared
  } else if (CLEARED_FIELDS_KEY in updated) {
    delete updated[CLEARED_FIELDS_KEY]
  }
  return updated
}
