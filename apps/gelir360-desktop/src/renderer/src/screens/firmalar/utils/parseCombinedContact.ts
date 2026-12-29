export interface ParsedContactInfo {
  telefon: string | null
  faks: string | null
  eposta: string | null
  wasCombined: boolean
}

/**
 * Birleşik saklanmış iletişim bilgisini
 * (örn: "0 (232) 285 96 26 · 0 (232) 224 11 57 · info@firma.com")
 * telefon, faks ve e-posta alanlarına ayırır.
 */
export function parseCombinedContact(
  rawTelefon?: string | null,
  rawFaks?: string | null,
  rawEmail?: string | null
): ParsedContactInfo {
  const clean = (v?: string | null): string => String(v ?? '').trim()
  const baseTelefon = clean(rawTelefon)
  let faks = clean(rawFaks)
  let eposta = clean(rawEmail)

  if (!baseTelefon || !/[·|;]/.test(baseTelefon)) {
    return {
      telefon: baseTelefon || null,
      faks: faks || null,
      eposta: eposta || null,
      wasCombined: false
    }
  }

  const parts = baseTelefon
    .split(/[·|;]+/)
    .map((p) => p.trim())
    .filter(Boolean)

  const phones: string[] = []
  for (const part of parts) {
    if (part.includes('@')) {
      if (!eposta) eposta = part
    } else {
      phones.push(part)
    }
  }

  const telefon = phones[0] || ''
  if (!faks && phones.length > 1) {
    faks = phones[1]
  }

  return {
    telefon: telefon || null,
    faks: faks || null,
    eposta: eposta || null,
    wasCombined: parts.length > 1
  }
}
