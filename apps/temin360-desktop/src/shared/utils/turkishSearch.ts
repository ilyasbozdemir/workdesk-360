const TURKISH_CHAR_MAP: Record<string, string> = {
  ç: 'c',
  ğ: 'g',
  ı: 'i',
  i: 'i',
  ö: 'o',
  ş: 's',
  ü: 'u',
  â: 'a',
  î: 'i',
  û: 'u'
}

/**
 * Türkçe büyük/küçük harf (İ/i, I/ı) ve aksan/noktalama varyantlarını
 * tekil arama formuna indirger:
 * - "isik", "IŞIK", "ışık" -> "isik"
 * - "istanbul", "İSTANBUL", "Istanbul" -> "istanbul"
 * - "sut", "SÜT", "süt" -> "sut"
 * `%` ve `_` karakterleri SQL jokeri değil düz karakter olarak ele alınır.
 */
export function normalizeTurkishSearchText(input: unknown): string {
  if (input === null || input === undefined) return ''
  const lower = String(input)
    .toLocaleLowerCase('tr-TR')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')

  let out = ''
  for (const ch of lower) {
    out += TURKISH_CHAR_MAP[ch] ?? ch
  }

  return out.replace(/\s+/g, ' ').trim()
}

/**
 * Çok kelimeli sorguları kelime sırasından bağımsız olarak eşleştirir.
 * Kullanıcı girdisindeki her token hedef alanların birleşiminde geçmelidir.
 */
export function matchesTurkishSearch(
  fields: Array<string | number | null | undefined>,
  query: string
): boolean {
  const normalizedQuery = normalizeTurkishSearchText(query)
  if (!normalizedQuery) return true

  const tokens = normalizedQuery.split(' ').filter(Boolean)
  if (tokens.length === 0) return true

  const haystack = normalizeTurkishSearchText(
    fields.filter((f) => f !== null && f !== undefined).join(' ')
  )
  if (!haystack) return false

  return tokens.every((token) => haystack.includes(token))
}
