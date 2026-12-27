export type CalendarEventType = 'dogrudan_temin' | 'ekap' | 'sozlesme' | 'hakedis'
export type CalendarViewMode = 'month' | 'list'
export type CalendarFilterMode = 'all' | 'overdue' | CalendarEventType

export interface CalendarEventItem {
  id: string
  dosyaId: number
  title: string
  dosyaNo: string
  dosyaKonu: string
  date: string
  time: string
  type: CalendarEventType
  typeLabel: string
  typeColor: string
  dotColor: string
  isOverdue: boolean
  isPast: boolean
}

export interface MonthCell {
  dateKey: string
  day: number
  inMonth: boolean
}

export const WEEKDAYS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const

export const CALENDAR_EVENT_META: Record<
  CalendarEventType,
  { label: string; badgeClass: string; dotClass: string; chipActiveClass: string }
> = {
  dogrudan_temin: {
    label: 'Doğrudan Temin',
    badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    dotClass: 'bg-blue-500',
    chipActiveClass: 'bg-blue-600 text-white border-blue-600'
  },
  ekap: {
    label: 'EKAP / DTN',
    badgeClass: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
    dotClass: 'bg-indigo-500',
    chipActiveClass: 'bg-indigo-600 text-white border-indigo-600'
  },
  sozlesme: {
    label: 'Sözleşme',
    badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    dotClass: 'bg-amber-500',
    chipActiveClass: 'bg-amber-500 text-white border-amber-500'
  },
  hakedis: {
    label: 'Fatura / Hakediş',
    badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    dotClass: 'bg-emerald-500',
    chipActiveClass: 'bg-emerald-600 text-white border-emerald-600'
  }
}

export function toDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function getTodayIsoDate(): string {
  const now = new Date()
  return toDateKey(now.getFullYear(), now.getMonth(), now.getDate())
}

export function getMonthCells(year: number, monthIndex: number): MonthCell[] {
  const firstDay = new Date(year, monthIndex, 1)
  const lastDay = new Date(year, monthIndex + 1, 0)
  const startOffset = (firstDay.getDay() + 6) % 7
  const cells: MonthCell[] = []

  const prevMonthLast = new Date(year, monthIndex, 0).getDate()
  for (let i = startOffset - 1; i >= 0; i--) {
    const day = prevMonthLast - i
    const dt = new Date(year, monthIndex - 1, day)
    cells.push({
      dateKey: toDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate()),
      day,
      inMonth: false
    })
  }

  for (let d = 1; d <= lastDay.getDate(); d++) {
    cells.push({ dateKey: toDateKey(year, monthIndex, d), day: d, inMonth: true })
  }

  let nextDay = 1
  while (cells.length % 7 !== 0 || cells.length < 35) {
    const dt = new Date(year, monthIndex + 1, nextDay++)
    cells.push({
      dateKey: toDateKey(dt.getFullYear(), dt.getMonth(), dt.getDate()),
      day: dt.getDate(),
      inMonth: false
    })
  }

  return cells
}

/**
 * Veritabanında farklı biçimlerde saklanabilen tarihleri (ISO YYYY-MM-DD,
 * YYYY-MM-DD HH:mm:ss, DD.MM.YYYY, DD/MM/YYYY) güvenli şekilde YYYY-MM-DD'ye çevirir.
 */
export function normalizeDateOnly(value: unknown): string | null {
  if (!value) return null
  const str = String(value).trim()
  if (!str) return null

  const iso = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`
  }

  const tr = str.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})/)
  if (tr) {
    return `${tr[3]}-${tr[2].padStart(2, '0')}-${tr[1].padStart(2, '0')}`
  }

  const parsed = new Date(str)
  if (!Number.isNaN(parsed.getTime())) {
    return toDateKey(parsed.getFullYear(), parsed.getMonth(), parsed.getDate())
  }

  return null
}

function isLegacyExemptRow(r: Record<string, unknown>): boolean {
  const source = String(r.kayit_kaynagi ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
  if (
    source === 'eski_sistem' ||
    source === 'eski_aktarim' ||
    source === 'içe_aktarim' ||
    source === 'ice_aktarim' ||
    source.includes('eski')
  ) {
    return true
  }
  const lockReason = String(r.lock_reason ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
  if (lockReason.includes('eski')) {
    return true
  }
  return Number(r.is_locked ?? 0) === 1
}

/**
 * Veritabanındaki tüm gerçek DATA_TeminDosyasi kayıtlarını (geçmiş dahil) okur.
 * `db:query` IPC kanalı `{ success, data }` döndürür. ASLA mock/örnek veri üretmez.
 */
export async function fetchCalendarEvents(limit = 500): Promise<{
  events: CalendarEventItem[]
  error: string | null
}> {
  const todayStr = getTodayIsoDate()
  const ipc = window.electron?.ipcRenderer
  if (!ipc?.invoke) {
    return { events: [], error: null }
  }

  try {
    let res = await ipc.invoke(
      'db:query',
      `SELECT * FROM DATA_TeminDosyasi WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id DESC LIMIT ?`,
      [limit]
    )
    if (res && typeof res === 'object' && !Array.isArray(res) && res.success === false) {
      res = await ipc.invoke(
        'db:query',
        `SELECT * FROM DATA_TeminDosyasi ORDER BY id DESC LIMIT ?`,
        [limit]
      )
    }

    let rows: Array<Record<string, unknown>> = []
    if (Array.isArray(res)) {
      rows = res as Array<Record<string, unknown>>
    } else if (res && typeof res === 'object' && res.success && Array.isArray(res.data)) {
      rows = res.data as Array<Record<string, unknown>>
    } else if (res && typeof res === 'object' && res.success === false) {
      return { events: [], error: String(res.error || 'Sorgu hatası') }
    }

    const generated: CalendarEventItem[] = []
    const addedKeys = new Set<string>()

    const pushEvent = (evt: CalendarEventItem) => {
      const dedupeKey = `${evt.dosyaId}:${evt.date}:${evt.title}`
      if (addedKeys.has(dedupeKey)) return
      addedKeys.add(dedupeKey)
      generated.push(evt)
    }

    for (const r of rows) {
      if (Number(r.is_deleted ?? 0) === 1) continue
      const dosyaId = Number(r.id)
      if (!Number.isFinite(dosyaId) || dosyaId <= 0) continue

      const dNo = String(r.temin_no || `#${dosyaId}`)
      const dKonu = String(r.konu || r.is_adi || 'Konu belirtilmemiş')
      const stage = Number(r.durum_asama_id ?? 0)
      const status = String(r.status ?? r.durum ?? '').toLowerCase()
      const isDone =
        Boolean(r.dosya_kapali_mi) ||
        status === 'tamamlandi' ||
        status === 'kapandi' ||
        status === 'completed' ||
        status === 'iptal' ||
        stage >= 5
      const isLegacy = isLegacyExemptRow(r)
      const ekapNo = String(r.ekap_no ?? '').trim()
      const isEkapSent = Number(r.is_ekap_sent ?? 0) === 1

      const mainType: CalendarEventType = 'dogrudan_temin'

      const onayDate = normalizeDateOnly(r.onay_tarihi)
      const talepDate = normalizeDateOnly(r.talep_tarihi)
      const teminDate = normalizeDateOnly(r.temin_tarihi)
      const acilisDate = normalizeDateOnly(r.dosya_acilis_tarihi)
      const tarihDate = normalizeDateOnly(r.tarih)
      const createdDate = normalizeDateOnly(r.created_at)
      const updatedDate = normalizeDateOnly(r.updated_at)

      const primaryDate =
        onayDate ?? teminDate ?? acilisDate ?? talepDate ?? tarihDate ?? createdDate ?? updatedDate

      if (primaryDate) {
        const primaryTitle = onayDate
          ? 'Onay Belgesi / Süreç Başlangıcı'
          : teminDate
            ? 'Temin / Teklif Tarihi'
            : acilisDate
              ? 'Dosya Açılış Tarihi'
              : talepDate
                ? 'İhtiyaç Talep Tarihi'
                : 'Dosya Kayıt Tarihi'

        pushEvent({
          id: `evt-main-${dosyaId}`,
          dosyaId,
          title: primaryTitle,
          dosyaNo: dNo,
          dosyaKonu: dKonu,
          date: primaryDate,
          time: '09:00',
          type: mainType,
          typeLabel: CALENDAR_EVENT_META[mainType].label,
          typeColor: CALENDAR_EVENT_META[mainType].badgeClass,
          dotColor: CALENDAR_EVENT_META[mainType].dotClass,
          isOverdue: !isLegacy && !isDone && primaryDate < todayStr && stage < 2 && Boolean(teminDate),
          isPast: primaryDate < todayStr
        })
      }

      const sonTeklifDate = normalizeDateOnly(r.son_teklif_verme_tarihi)
      if (sonTeklifDate) {
        pushEvent({
          id: `evt-sonteklif-${dosyaId}`,
          dosyaId,
          title: 'Son Teklif Verme Tarihi',
          dosyaNo: dNo,
          dosyaKonu: dKonu,
          date: sonTeklifDate,
          time: '14:00',
          type: mainType,
          typeLabel: CALENDAR_EVENT_META[mainType].label,
          typeColor: CALENDAR_EVENT_META[mainType].badgeClass,
          dotColor: CALENDAR_EVENT_META[mainType].dotClass,
          isOverdue: !isLegacy && !isDone && sonTeklifDate < todayStr && stage < 2,
          isPast: sonTeklifDate < todayStr
        })
      }

      const piyasaOnayDate = normalizeDateOnly(r.piyasa_fiyat_onay_tarihi)
      if (piyasaOnayDate) {
        pushEvent({
          id: `evt-piyasa-${dosyaId}`,
          dosyaId,
          title: 'Piyasa Fiyat Araştırması Onayı',
          dosyaNo: dNo,
          dosyaKonu: dKonu,
          date: piyasaOnayDate,
          time: '11:00',
          type: mainType,
          typeLabel: CALENDAR_EVENT_META[mainType].label,
          typeColor: CALENDAR_EVENT_META[mainType].badgeClass,
          dotColor: CALENDAR_EVENT_META[mainType].dotClass,
          isOverdue: false,
          isPast: piyasaOnayDate < todayStr
        })
      }

      const sozlesmeDate = normalizeDateOnly(r.sozlesme_tarihi)
      if (sozlesmeDate) {
        pushEvent({
          id: `evt-sozlesme-${dosyaId}`,
          dosyaId,
          title: 'Sözleşme Tarihi',
          dosyaNo: dNo,
          dosyaKonu: dKonu,
          date: sozlesmeDate,
          time: '14:00',
          type: 'sozlesme',
          typeLabel: CALENDAR_EVENT_META.sozlesme.label,
          typeColor: CALENDAR_EVENT_META.sozlesme.badgeClass,
          dotColor: CALENDAR_EVENT_META.sozlesme.dotClass,
          isOverdue: !isLegacy && !isDone && sozlesmeDate < todayStr && stage < 3,
          isPast: sozlesmeDate < todayStr
        })
      }

      const teslimDate = normalizeDateOnly(r.teslim_tarihi)
      if (teslimDate) {
        pushEvent({
          id: `evt-teslim-${dosyaId}`,
          dosyaId,
          title: 'Mal/Hizmet Teslim & Muayene Kabul',
          dosyaNo: dNo,
          dosyaKonu: dKonu,
          date: teslimDate,
          time: '16:30',
          type: 'sozlesme',
          typeLabel: CALENDAR_EVENT_META.sozlesme.label,
          typeColor: CALENDAR_EVENT_META.sozlesme.badgeClass,
          dotColor: CALENDAR_EVENT_META.sozlesme.dotClass,
          isOverdue: !isLegacy && !isDone && teslimDate < todayStr && stage < 4,
          isPast: teslimDate < todayStr
        })
      }

      const faturaDate = normalizeDateOnly(r.fatura_tarihi)
      if (faturaDate) {
        pushEvent({
          id: `evt-fatura-${dosyaId}`,
          dosyaId,
          title: 'Fatura & Hakediş Tahakkuk',
          dosyaNo: dNo,
          dosyaKonu: dKonu,
          date: faturaDate,
          time: '15:00',
          type: 'hakedis',
          typeLabel: CALENDAR_EVENT_META.hakedis.label,
          typeColor: CALENDAR_EVENT_META.hakedis.badgeClass,
          dotColor: CALENDAR_EVENT_META.hakedis.dotClass,
          isOverdue: !isLegacy && !isDone && faturaDate < todayStr && stage < 5,
          isPast: faturaDate < todayStr
        })
      }

      // EKAP / DTN Takip & Bildirim Sorumluluğu (Eski aktarım/kilitli dosyalar muaf)
      if (!isLegacy) {
        if (!isDone && !ekapNo) {
          const dtnDate = primaryDate ?? todayStr
          pushEvent({
            id: `evt-ekap-dtn-${dosyaId}`,
            dosyaId,
            title: 'EKAP DTN No Gir & Takip Et',
            dosyaNo: dNo,
            dosyaKonu: dKonu,
            date: dtnDate,
            time: '10:00',
            type: 'ekap',
            typeLabel: CALENDAR_EVENT_META.ekap.label,
            typeColor: CALENDAR_EVENT_META.ekap.badgeClass,
            dotColor: CALENDAR_EVENT_META.ekap.dotClass,
            isOverdue: stage >= 2 && dtnDate <= todayStr,
            isPast: dtnDate < todayStr
          })
        }

        if (!isEkapSent && (isDone || stage >= 3 || Boolean(faturaDate) || Boolean(teslimDate))) {
          const notifyDate = faturaDate ?? teslimDate ?? sozlesmeDate ?? todayStr
          pushEvent({
            id: `evt-ekap-bildirim-${dosyaId}`,
            dosyaId,
            title: "EKAP'a Bildirim Sorumluluğu",
            dosyaNo: dNo,
            dosyaKonu: dKonu,
            date: notifyDate,
            time: '16:00',
            type: 'ekap',
            typeLabel: CALENDAR_EVENT_META.ekap.label,
            typeColor: CALENDAR_EVENT_META.ekap.badgeClass,
            dotColor: CALENDAR_EVENT_META.ekap.dotClass,
            isOverdue: isDone || stage >= 4 || notifyDate < todayStr,
            isPast: notifyDate < todayStr
          })
        }
      }
    }

    generated.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
    return { events: generated, error: null }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.warn('[takvim] Takvim olayları yüklenemedi:', msg)
    return { events: [], error: msg }
  }
}

export function formatCalendarDate(dateStr: string, withWeekday = false): string {
  try {
    const d = new Date(`${dateStr}T12:00:00`)
    if (Number.isNaN(d.getTime())) return dateStr
    return d.toLocaleDateString('tr-TR', {
      ...(withWeekday ? { weekday: 'long' } : {}),
      day: 'numeric',
      month: withWeekday ? 'long' : 'short',
      year: 'numeric'
    })
  } catch {
    return dateStr
  }
}

export function downloadICalFile(
  events: CalendarEventItem[],
  filePrefix = 'dogrudan-temin-takvimi'
): void {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Temin 360//Dogrudan Temin Takvimi//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH'
  ]

  const pad = (n: number) => (n < 10 ? `0${n}` : String(n))
  const now = new Date()
  const dtstamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`

  events.forEach((evt) => {
    const cleanDate = evt.date.replace(/-/g, '')
    const [h, m] = evt.time.split(':')
    const startIso = `${cleanDate}T${h || '09'}${m || '00'}00`

    lines.push('BEGIN:VEVENT')
    lines.push(`UID:${evt.id}@temin360.gov.tr`)
    lines.push(`DTSTAMP:${dtstamp}`)
    lines.push(`DTSTART:${startIso}`)
    lines.push(`SUMMARY:${evt.dosyaNo} - ${evt.title}`)
    lines.push(`DESCRIPTION:Konu: ${evt.dosyaKonu}\\nTur: ${evt.typeLabel}`)
    lines.push('STATUS:CONFIRMED')
    lines.push('END:VEVENT')
  })

  lines.push('END:VCALENDAR')

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.setAttribute('download', `${filePrefix}-${getTodayIsoDate()}.ics`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
