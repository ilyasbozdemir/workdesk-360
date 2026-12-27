/**
 * Aylık Dosya Kapatma ve EKAP Hazırlık Son Tarih Kuralı
 *
 * Kural: Her ayın 10'u kapatılmayan dosyalar için son kontrol/kapatma günüdür.
 * Ayın 10'u hafta sonuna (Cumartesi / Pazar) veya resmi tatile denk geliyorsa
 * takip eden ilk resmi iş günü son tarih olarak kabul edilir.
 */

export interface MonthlyClosingInfo {
  /** Kontrol edilen önceki dönemin yılı (ör. 2026) */
  targetYear: number
  /** Kontrol edilen önceki dönemin 0-bazlı ayı (0=Ocak, 11=Aralık) */
  targetMonthIndex: number
  /** Kontrol edilen dönem anahtarı (YYYY-MM) */
  periodKey: string
  /** Kullanıcıya gösterilen dönem adı (ör. "Kasım 2026") */
  periodLabel: string
  /** Kuralın ham 10. günü (YYYY-MM-DD) */
  rawTenthIso: string
  /** Hafta sonu / resmi tatil kaydırması sonrası geçerli son tarih (YYYY-MM-DD) */
  deadlineIso: string
  /** TR formatında son tarih (ör. "12.10.2026") */
  deadlineTr: string
  /** 10'u hafta sonu veya resmi tatile denk geldiği için ertelendi mi? */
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

/**
 * Verilen yıl ve ay (0-bazlı) için ayın 10'unu hesaplar;
 * hafta sonu veya resmi tatile denk geliyorsa takip eden ilk resmi iş gününe kaydırır.
 */
export function getMonthlyClosingDeadline(
  year: number,
  monthIndex: number,
  extraHolidays?: Set<string>
): {
  rawTenthIso: string
  deadlineIso: string
  deadlineTr: string
  wasShifted: boolean
  shiftReason: string | null
} {
  const raw = new Date(Date.UTC(year, monthIndex, 10))
  const rawTenthIso = formatIsoDateUtc(raw)

  const current = new Date(raw.getTime())
  let shiftReason: string | null = null
  let safetyCounter = 0

  while (safetyCounter < 15) {
    const reason = getNonBusinessDayReason(current, extraHolidays)
    if (!reason) break
    if (!shiftReason) shiftReason = reason
    current.setUTCDate(current.getUTCDate() + 1)
    safetyCounter++
  }

  const deadlineIso = formatIsoDateUtc(current)
  return {
    rawTenthIso,
    deadlineIso,
    deadlineTr: formatIsoToTrDate(deadlineIso),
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
  extraHolidays?: Set<string>
): MonthlyClosingInfo {
  const deadline = getMonthlyClosingDeadline(deadlineYear, deadlineMonthIndex, extraHolidays)
  const deadlineUtc = parseDateToUtcMidnight(deadline.deadlineIso)
  const daysRemaining = Math.round((deadlineUtc.getTime() - todayUtc.getTime()) / 86_400_000)

  const periodKey = `${targetYear}-${pad2(targetMonthIndex + 1)}`
  const periodLabel = `${MONTH_NAMES_TR[targetMonthIndex]} ${targetYear}`

  const ruleSummary = deadline.wasShifted
    ? `Ayın 10'u (${formatIsoToTrDate(deadline.rawTenthIso)}) ${deadline.shiftReason} gününe denk geldiği için takip eden ilk resmi iş günü olan ${deadline.deadlineTr} son tarih kabul edildi.`
    : `Her ayın 10'u (hafta sonu/resmi tatilse takip eden ilk resmi iş günü) uyarınca son tarih ${deadline.deadlineTr}.`

  return {
    targetYear,
    targetMonthIndex,
    periodKey,
    periodLabel,
    rawTenthIso: deadline.rawTenthIso,
    deadlineIso: deadline.deadlineIso,
    deadlineTr: deadline.deadlineTr,
    wasShifted: deadline.wasShifted,
    shiftReason: deadline.shiftReason,
    daysRemaining,
    isOverdue: daysRemaining < 0,
    isApproaching: daysRemaining >= 0 && daysRemaining <= approachingDays,
    ruleSummary
  }
}

/**
 * İçinde bulunulan ayın 10'u (hafta sonu/tatil kaydırmalı) için önceki dönemin kapanış bilgisini döndürür.
 * Örn: Bugün 2026-12-27 ise kontrol edilen dönem Kasım 2026, son tarih 2026-12-10.
 */
export function getCurrentMonthlyClosingInfo(
  referenceDate: Date | string = new Date(),
  options?: { approachingDays?: number; extraHolidays?: Set<string> }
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
    options?.approachingDays ?? 5,
    options?.extraHolidays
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
