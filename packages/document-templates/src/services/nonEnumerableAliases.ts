/**
 * Kanonik alanları koruyarak eski alias alanlarını NON-ENUMERABLE getter
 * olarak tanımlar.
 *
 * Neden: Aynı değerin `adSoyad` / `ad_soyad`, `gorev` / `gorevi` /
 * `komisyonGorevi`, `imzaTuru` / `imza_turu` gibi birden çok adla
 * üretilmesi JSON debug çıktısını ve DTO'ları şişiriyordu.
 *
 * Sonuç:
 * - `JSON.stringify`, `Object.entries`, spread ve debug görünümü yalnızca
 *   kanonik alanları görür (tekrar yok).
 * - Eski şablonlar `m.ad_soyad` gibi alias'lara erişmeye devam eder
 *   (getter üzerinden aynı değer döner).
 */
export function defineNonEnumerableAliases<T extends object>(
  target: T,
  aliases: Record<string, string>
): T {
  for (const [alias, source] of Object.entries(aliases)) {
    if (alias in target) continue
    Object.defineProperty(target, alias, {
      enumerable: false,
      configurable: true,
      get() {
        return (this as Record<string, unknown>)[source]
      }
    })
  }
  return target
}
