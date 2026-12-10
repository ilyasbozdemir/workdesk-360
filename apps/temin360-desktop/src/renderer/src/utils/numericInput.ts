import Decimal from 'decimal.js'

const D = Decimal.clone({ precision: 24, rounding: Decimal.ROUND_HALF_UP })

export interface NumericSanitizeOptions {
  allowNegative?: boolean
  maxFractionDigits?: number
}

/**
 * Kullanıcı yazarken geçersiz karakterleri ve art arda / mükerrer ayırıcıları kontrol eder.
 * Türkçe sayı biçimi (virgül ondalık, nokta binlik) ile uyumludur.
 */
export function sanitizeNumericDraft(
  raw: string,
  options: NumericSanitizeOptions = {}
): string {
  const { allowNegative = false, maxFractionDigits = 4 } = options
  if (!raw) return ''

  let cleaned = ''
  let hasComma = false
  let hasSign = false

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]

    if (ch === '-' && allowNegative && cleaned.length === 0 && !hasSign) {
      cleaned += ch
      hasSign = true
      continue
    }

    if (ch >= '0' && ch <= '9') {
      if (hasComma) {
        const commaIdx = cleaned.indexOf(',')
        const fracLen = cleaned.length - commaIdx - 1
        if (fracLen >= maxFractionDigits) continue
      }
      cleaned += ch
      continue
    }

    if (ch === ',') {
      if (!hasComma) {
        // Başta virgül yazıldıysa "0," olarak tamamla
        if (cleaned === '' || cleaned === '-') {
          cleaned += '0,'
        } else {
          cleaned += ','
        }
        hasComma = true
      }
      continue
    }

    if (ch === '.') {
      // Art arda nokta veya virgülden sonra nokta engellenir
      if (hasComma) continue
      if (cleaned === '' || cleaned === '-' || cleaned.endsWith('.')) continue
      cleaned += '.'
    }
  }

  return cleaned
}

/**
 * Türkçe (1.250,50) veya düz ondalıklı (1250.50 / 1250,50) metni güvenli sayıya çevirir.
 */
export function parseTurkishNumber(
  raw: string | number | null | undefined,
  fractionDigits = 2
): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return 0
    return new D(raw).toDecimalPlaces(fractionDigits, Decimal.ROUND_HALF_UP).toNumber()
  }

  const trimmed = String(raw ?? '').trim()
  if (!trimmed || trimmed === '-' || trimmed === ',' || trimmed === '.') return 0

  let normalized = trimmed.replace(/\s+/g, '')

  const hasComma = normalized.includes(',')
  const dotMatches = normalized.match(/\./g) || []

  if (hasComma) {
    // Türkçe format: noktalar binlik ayırıcı, ilk virgül ondalık ayırıcı
    const firstComma = normalized.indexOf(',')
    const intPart = normalized.slice(0, firstComma).replace(/\./g, '')
    const fracPart = normalized.slice(firstComma + 1).replace(/[.,]/g, '')
    normalized = fracPart ? `${intPart}.${fracPart}` : intPart
  } else if (dotMatches.length > 1) {
    // Birden fazla nokta varsa binlik ayırıcıdır (örn. 1.250.000)
    normalized = normalized.replace(/\./g, '')
  } else if (dotMatches.length === 1) {
    // Tek nokta: tam 3 basamaklı binlik grup gibi duruyorsa (örn. 1.250) binlik, aksi halde ondalık (10.5, 10.3333)
    const parts = normalized.split('.')
    if (parts[1].length === 3 && parts[0].replace('-', '').length >= 1 && parts[0] !== '0') {
      normalized = parts.join('')
    }
  }

  if (!/^-?\d+(\.\d+)?$/.test(normalized)) {
    return 0
  }

  try {
    return new D(normalized).toDecimalPlaces(fractionDigits, Decimal.ROUND_HALF_UP).toNumber()
  } catch {
    return 0
  }
}

export function formatTurkishNumber(
  value: number,
  fractionDigits = 2
): string {
  const safe = Number.isFinite(value) ? value : 0
  return safe.toLocaleString('tr-TR', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits
  })
}

export type CalculatorEvalResult =
  | { ok: true; value: number }
  | { ok: false; error: string }

/**
 * Güvenli aritmetik ifade çözücü (+, -, *, /, parantez ve Türkçe virgül destekli).
 * eval() veya Function() kullanmaz.
 */
export function evaluateCalculatorExpression(
  expression: string,
  fractionDigits = 2
): CalculatorEvalResult {
  const raw = String(expression ?? '').trim()
  if (!raw) return { ok: false, error: 'İfade boş' }

  // Türkçe operatörleri ve ayırıcıları normalize et
  const normalized = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '')

  // Tokenize
  const tokens: string[] = []
  let i = 0
  while (i < normalized.length) {
    const ch = normalized[i]
    if ((ch >= '0' && ch <= '9') || ch === ',' || ch === '.') {
      let numStr = ''
      while (
        i < normalized.length &&
        ((normalized[i] >= '0' && normalized[i] <= '9') ||
          normalized[i] === ',' ||
          normalized[i] === '.')
      ) {
        numStr += normalized[i]
        i++
      }
      tokens.push(numStr)
      continue
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch)
      i++
      continue
    }
    return { ok: false, error: `Geçersiz karakter: "${ch}"` }
  }

  let pos = 0

  const parseExpression = (): Decimal => {
    let left = parseTerm()
    while (pos < tokens.length && (tokens[pos] === '+' || tokens[pos] === '-')) {
      const op = tokens[pos++]
      const right = parseTerm()
      left = op === '+' ? left.plus(right) : left.minus(right)
    }
    return left
  }

  const parseTerm = (): Decimal => {
    let left = parseFactor()
    while (pos < tokens.length && (tokens[pos] === '*' || tokens[pos] === '/')) {
      const op = tokens[pos++]
      const right = parseFactor()
      if (op === '/') {
        if (right.isZero()) {
          throw new Error('Sıfıra bölme hatası')
        }
        left = left.div(right)
      } else {
        left = left.mul(right)
      }
    }
    return left
  }

  const parseFactor = (): Decimal => {
    if (pos >= tokens.length) {
      throw new Error('Eksik ifade')
    }
    const tok = tokens[pos]
    if (tok === '+' || tok === '-') {
      pos++
      const val = parseFactor()
      return tok === '-' ? val.neg() : val
    }
    if (tok === '(') {
      pos++
      const val = parseExpression()
      if (tokens[pos] !== ')') {
        throw new Error('Kapanmayan parantez')
      }
      pos++
      return val
    }
    pos++
    const parsedNum = parseTurkishNumber(tok, 8)
    return new D(parsedNum)
  }

  try {
    const res = parseExpression()
    if (pos !== tokens.length) {
      return { ok: false, error: 'Geçersiz ifade söz dizimi' }
    }
    const rounded = res.toDecimalPlaces(fractionDigits, Decimal.ROUND_HALF_UP).toNumber()
    if (!Number.isFinite(rounded)) {
      return { ok: false, error: 'Geçersiz sonuç' }
    }
    return { ok: true, value: rounded }
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Hesaplama hatası' }
  }
}
