/**
 * Genel Bilgiler formu için saf tarih/saat ve etiket yardımcıları.
 * Veritabanında saat yoksa asla yapay varsayılan saat (örn. 10:00) üretmez.
 */
export function splitDateTimeLocal(raw?: string | null): {
  datePart: string
  timePart: string
} {
  if (!raw) return { datePart: '', timePart: '' }
  const str = String(raw).trim().replace(' ', 'T')
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return { datePart: str, timePart: '' }
  }
  const standardMatch = str.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/)
  if (standardMatch) {
    return { datePart: standardMatch[1], timePart: standardMatch[2] }
  }
  const malformedMatch = str.match(
    /^(\d{4})\d+-(\d{2})-(\d{2})(?:T(\d{1,2})(?::(\d{1,2}))?)?/
  )
  if (malformedMatch) {
    const datePart = `${malformedMatch[1]}-${malformedMatch[2]}-${malformedMatch[3]}`
    if (!malformedMatch[4]) return { datePart, timePart: '' }
    const hh = malformedMatch[4].padStart(2, '0')
    const mm = (malformedMatch[5] || '00').padStart(2, '0')
    return { datePart, timePart: `${hh}:${mm}` }
  }
  return { datePart: '', timePart: '' }
}

export function combineDateTimeLocal(datePart: string, timePart: string): string {
  if (!datePart) return ''
  return timePart ? `${datePart}T${timePart}` : datePart
}

export function parseFormTags(raw?: string | null): string[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return typeof raw === 'string'
      ? raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []
  }
}
