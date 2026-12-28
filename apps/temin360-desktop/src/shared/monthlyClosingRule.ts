/**
 * Aylık Dosya Kapatma ve EKAP Hazırlık Son Tarih Kuralı
 *
 * Varsayılan Kural (Mevzuat):
 * 4734 sayılı Kamu İhale Kanunu m. 22 ve Kamu İhale Genel Tebliği /
 * Doğrudan Temin Yöntemiyle Yapılacak Alımlara İlişkin Tebliğ (Mevzuat No: 40666)
 * uyarınca, her ayın 10'u önceki ay yapılan doğrudan temin alımlarının EKAP'a
 * bildirilmesi ve dosyaların kapatılması için son gündür.
 * Ayın belirlenen günü hafta sonuna (Cumartesi / Pazar) veya resmi tatile denk
 * geliyorsa takip eden ilk resmi iş günü son tarih olarak kabul edilir.
 */

export const MONTHLY_CLOSING_RULE_SETTINGS_KEY = 'monthlyClosingRuleSettings'

export interface MonthlyClosingRuleSettings {
  /** Aylık dosya kapatma ve EKAP bildirim uyarısı aktif mi? */
  enabled: boolean
  /** Takip eden ayın kaçıncı günü son tarih? (Yönetmelik varsayılanı: 10, aralık: 1-28) */
  deadlineDay: number
  /** Hafta sonu / resmi tatile denk gelirse ilk resmi iş gününe kaydırılsın mı? */
  shiftOnHoliday: boolean
  /** Son tarihe kaç gün kala "yaklaşıyor" uyarısı verilsin? (0-30) */
  approachingDays: number
  /** Değişken dini bayramlar ve idari tatil günleri (YYYY-MM-DD) */
  extraHolidays: string[]
}

export const DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS: MonthlyClosingRuleSettings = {
  enabled: true,
  deadlineDay: 10,
  shiftOnHoliday: true,
  approachingDays: 5,
  extraHolidays: []
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.max(min, Math.min(max, Math.round(num)))
}

export function normalizeExtraHolidays(input: unknown): string[] {
  const items: string[] = Array.isArray(input)
    ? input.map((v) => String(v ?? '').trim())
    : typeof input === 'string'
      ? input.split(/[\s,;]+/).map((v) => v.trim())
      : []

  const seen = new Set<string>()
  const result: string[] = []
  for (const item of items) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item)) continue
    if (!seen.has(item)) {
      seen.add(item)
      result.push(item)
    }
  }
  return result.sort()
}

export function normalizeMonthlyClosingRuleSettings(
  raw: Partial<MonthlyClosingRuleSettings> | null | undefined
): MonthlyClosingRuleSettings {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS,
      extraHolidays: []
    }
  }
  return {
    enabled: raw.enabled !== false,
    deadlineDay: clampInt(raw.deadlineDay, DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.deadlineDay, 1, 28),
    shiftOnHoliday: raw.shiftOnHoliday !== false,
    approachingDays: clampInt(
      raw.approachingDays,
      DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.approachingDays,
      0,
      30
    ),
    extraHolidays: normalizeExtraHolidays(raw.extraHolidays)
  }
}

export function parseMonthlyClosingRuleSettings(
  raw: string | null | undefined
): MonthlyClosingRuleSettings {
  if (!raw) {
    return {
      ...DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS,
      extraHolidays: []
    }
  }
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') {
      return {
        ...DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS,
        extraHolidays: []
      }
    }
    return normalizeMonthlyClosingRuleSettings(parsed as Partial<MonthlyClosingRuleSettings>)
  } catch {
    return {
      ...DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS,
      extraHolidays: []
    }
  }
}

export interface MonthlyClosingDeadlineOptions {
  /** Ayın kaçıncı günü son tarih? (varsayılan: 10) */
  deadlineDay?: number
  /** Hafta sonu / resmi tatile denk gelirse ilk resmi iş gününe kaydırılsın mı? (varsayılan: true) */
  shiftOnHoliday?: boolean
  /** Sabit tatillere ek olarak dikkate alınacak resmi/idari tatiller (YYYY-MM-DD) */
  extraHolidays?: Set<string> | string[]
}

export interface MonthlyClosingInfo {
  /** Kontrol edilen önceki dönemin yılı (ör. 2026) */
  targetYear: number
  /** Kontrol edilen önceki dönemin 0-bazlı ayı (0=Ocak, 11=Aralık) */
  targetMonthIndex: number
  /** Kontrol edilen dönem anahtarı (YYYY-MM) */
  periodKey: string
  /** Kullanıcıya gösterilen dönem adı (ör. "Kasım 2026") */
  periodLabel: string
  /** Kuralın ham son günü (YYYY-MM-DD) */
  rawTenthIso: string
  /** Hafta sonu / resmi tatil kaydırması sonrası geçerli son tarih (YYYY-MM-DD) */
  deadlineIso: string
  /** TR formatında son tarih (ör. "12.10.2026") */
  deadlineTr: string
  /** Kullanılan ayın günü (ör. 10) */
  deadlineDay: number
  /** Hafta sonu / tatil kaydırması aktif mi? */
  shiftOnHoliday: boolean
  /** Belirlenen gün hafta sonu veya resmi tatile denk geldiği için ertelendi mi? */
  wasShifted: boolean
  /** Ertelenme nedeni (ör. "Cumartesi", "Pazar", "Resmi tatil") */
  shiftReason: string | null
  /** Bugüne göre kalan gün (<0 geçmiş, 0 bugün, >0 kalan) */
  daysRemaining: number
  /** Son tarih geçti mi? */
  isOverdue: boolean
  /** Son tarih yaklaşıyor mu? (varsayılan 5 gün) */
  isApproaching: boolean
  /** Kısa kural açıklaması */
  ruleSummary: string
  /** Kural rozeti için kısa metin */
  ruleShortLabel: string
}

/**
 * Sabit ulusal ve resmi tatiller (MM-DD)
 */
const FIXED_OFFICIAL_HOLIDAYS: Record<string, string> = {
  '01-01': 'Yılbaşı Tatili',
  '04-23': 'Ulusal Egemenlik ve Çocuk Bayramı',
  '05-01': 'Emek ve Dayanışma Günü',
  '05-19': 'Atatürk\'ü Anma, Gençlik ve Spor Bayramı',
  '07-15': 'Demokrasi ve Milli Birlik Günü',
  '08-30': 'Zafer Bayramı',
  '10-29': 'Cumhuriyet Bayramı'
}

const MONTH_NAMES_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık'
]

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function formatIsoDateUtc(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
}

export function formatIsoToTrDate(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return iso
  return `${m[3]}.${m[2]}.${m[1]}`
}

export function parseDateToUtcMidnight(input: Date | string): Date {
  if (input instanceof Date) {
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()))
  }
  const m = String(input).trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) {
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  }
  const parsed = new Date(input)
  if (Number.isNaN(parsed.getTime())) {
    const now = new Date()
    return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  }
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()))
}

export function getNonBusinessDayReason(
  date: Date,
  extraHolidays?: Set<string>
): string | null {
  const dayOfWeek = date.getUTCDay()
  if (dayOfWeek === 6) return 'Cumartesi'
  if (dayOfWeek === 0) return 'Pazar'

  const mmDd = `${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`
  if (FIXED_OFFICIAL_HOLIDAYS[mmDd]) return FIXED_OFFICIAL_HOLIDAYS[mmDd]

  const iso = formatIsoDateUtc(date)
  if (extraHolidays?.has(iso)) return 'Resmi tatil'

  return null
}

function toExtraHolidaySet(input?: Set<string> | string[]): Set<string> | undefined {
  if (!input) return undefined
  if (input instanceof Set) return input
  return new Set(normalizeExtraHolidays(input))
}

function getRuleDayLabel(deadlineDay: number): string {
  return deadlineDay === 10 ? "Her ayın 10'u" : `Her ayın ${deadlineDay}. günü`
}

function getRuleDaySubjectLabel(deadlineDay: number): string {
  return deadlineDay === 10 ? "Ayın 10'u" : `Ayın ${deadlineDay}. günü`
}

/**
 * Verilen yıl ve ay (0-bazlı) için belirlenen son günü (varsayılan: ayın 10'u) hesaplar;
 * hafta sonu veya resmi tatile denk geliyorsa (shiftOnHoliday aktifse) takip eden ilk resmi iş gününe kaydırır.
 */
export function getMonthlyClosingDeadline(
  year: number,
  monthIndex: number,
  optionsOrExtraHolidays?: Set<string> | MonthlyClosingDeadlineOptions
): {
  rawTenthIso: string
  deadlineIso: string
  deadlineTr: string
  deadlineDay: number
  shiftOnHoliday: boolean
  wasShifted: boolean
  shiftReason: string | null
} {
  const isSetArg = optionsOrExtraHolidays instanceof Set
  const deadlineDay = isSetArg
    ? DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.deadlineDay
    : clampInt(
        optionsOrExtraHolidays?.deadlineDay,
        DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.deadlineDay,
        1,
        28
      )
  const shiftOnHoliday = isSetArg
    ? DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.shiftOnHoliday
    : optionsOrExtraHolidays?.shiftOnHoliday !== false
  const extraHolidays = isSetArg
    ? optionsOrExtraHolidays
    : toExtraHolidaySet(optionsOrExtraHolidays?.extraHolidays)

  const raw = new Date(Date.UTC(year, monthIndex, deadlineDay))
  const rawTenthIso = formatIsoDateUtc(raw)

  const current = new Date(raw.getTime())
  let shiftReason: string | null = null
  let safetyCounter = 0

  if (shiftOnHoliday) {
    while (safetyCounter < 15) {
      const reason = getNonBusinessDayReason(current, extraHolidays)
      if (!reason) break
      if (!shiftReason) shiftReason = reason
      current.setUTCDate(current.getUTCDate() + 1)
      safetyCounter++
    }
  }

  const deadlineIso = formatIsoDateUtc(current)
  return {
    rawTenthIso,
    deadlineIso,
    deadlineTr: formatIsoToTrDate(deadlineIso),
    deadlineDay,
    shiftOnHoliday,
    wasShifted: deadlineIso !== rawTenthIso,
    shiftReason
  }
}

function buildInfo(
  deadlineYear: number,
  deadlineMonthIndex: number,
  targetYear: number,
  targetMonthIndex: number,
  todayUtc: Date,
  approachingDays: number,
  options?: {
    deadlineDay?: number
    shiftOnHoliday?: boolean
    extraHolidays?: Set<string> | string[]
  }
): MonthlyClosingInfo {
  const deadline = getMonthlyClosingDeadline(deadlineYear, deadlineMonthIndex, options)
  const deadlineUtc = parseDateToUtcMidnight(deadline.deadlineIso)
  const daysRemaining = Math.round((deadlineUtc.getTime() - todayUtc.getTime()) / 86_400_000)

  const periodKey = `${targetYear}-${pad2(targetMonthIndex + 1)}`
  const periodLabel = `${MONTH_NAMES_TR[targetMonthIndex]} ${targetYear}`

  const dayLabel = getRuleDayLabel(deadline.deadlineDay)
  const daySubject = getRuleDaySubjectLabel(deadline.deadlineDay)
  const ruleShortLabel = deadline.shiftOnHoliday
    ? `${dayLabel} (tatilse ilk resmi iş günü)`
    : dayLabel

  const ruleSummary = deadline.wasShifted
    ? `${daySubject} (${formatIsoToTrDate(deadline.rawTenthIso)}) ${deadline.shiftReason} gününe denk geldiği için takip eden ilk resmi iş günü olan ${deadline.deadlineTr} son tarih kabul edildi.`
    : deadline.shiftOnHoliday
      ? `${dayLabel} (hafta sonu/resmi tatilse takip eden ilk resmi iş günü) uyarınca son tarih ${deadline.deadlineTr}.`
      : `${dayLabel} uyarınca son tarih ${deadline.deadlineTr}.`

  return {
    targetYear,
    targetMonthIndex,
    periodKey,
    periodLabel,
    rawTenthIso: deadline.rawTenthIso,
    deadlineIso: deadline.deadlineIso,
    deadlineTr: deadline.deadlineTr,
    deadlineDay: deadline.deadlineDay,
    shiftOnHoliday: deadline.shiftOnHoliday,
    wasShifted: deadline.wasShifted,
    shiftReason: deadline.shiftReason,
    daysRemaining,
    isOverdue: daysRemaining < 0,
    isApproaching: daysRemaining >= 0 && daysRemaining <= approachingDays,
    ruleSummary,
    ruleShortLabel
  }
}

/**
 * İçinde bulunulan ayın belirlenen son günü (varsayılan: 10'u, hafta sonu/tatil kaydırmalı) için
 * önceki dönemin kapanış bilgisini döndürür.
 * Örn: Bugün 2026-12-27 ise kontrol edilen dönem Kasım 2026, son tarih 2026-12-10.
 */
export function getCurrentMonthlyClosingInfo(
  referenceDate: Date | string = new Date(),
  options?: {
    approachingDays?: number
    deadlineDay?: number
    shiftOnHoliday?: boolean
    extraHolidays?: Set<string> | string[]
  }
): MonthlyClosingInfo {
  const todayUtc = parseDateToUtcMidnight(referenceDate)
  const deadlineYear = todayUtc.getUTCFullYear()
  const deadlineMonthIndex = todayUtc.getUTCMonth()

  const prevDate = new Date(Date.UTC(deadlineYear, deadlineMonthIndex - 1, 1))
  const targetYear = prevDate.getUTCFullYear()
  const targetMonthIndex = prevDate.getUTCMonth()

  return buildInfo(
    deadlineYear,
    deadlineMonthIndex,
    targetYear,
    targetMonthIndex,
    todayUtc,
    clampInt(options?.approachingDays, DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS.approachingDays, 0, 30),
    {
      deadlineDay: options?.deadlineDay,
      shiftOnHoliday: options?.shiftOnHoliday,
      extraHolidays: options?.extraHolidays
    }
  )
}

/**
 * Bir dosyanın tarihinin önceki bir aya ait olup olmadığını kontrol eder.
 */
export function isFileFromPriorPeriod(
  fileDateValue: unknown,
  referenceDate: Date | string = new Date()
): boolean {
  if (!fileDateValue) return false
  const m = String(fileDateValue).trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return false
  const fileIso = `${m[1]}-${m[2]}-${m[3]}`
  const todayUtc = parseDateToUtcMidnight(referenceDate)
  const currentMonthStart = `${todayUtc.getUTCFullYear()}-${pad2(todayUtc.getUTCMonth() + 1)}-01`
  return fileIso < currentMonthStart
}
