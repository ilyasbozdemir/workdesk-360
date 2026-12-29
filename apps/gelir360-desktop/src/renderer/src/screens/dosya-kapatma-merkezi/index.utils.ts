import { isFileFromPriorPeriod } from '../../../../shared/monthlyClosingRule'
import type { MonthlyClosingInfo } from '../../../../shared/monthlyClosingRule'
import { formatActiveDosyaLabel } from '../../utils/formatDosyaNo'

export type ClosingFilterTab =
  | 'all'
  | 'prior'
  | 'missing'
  | 'missingAmount'
  | 'missingWinner'
  | 'ekap'
  | 'ready'
  | 'legacy'
  | 'locked'

export type ClosingViewMode = 'table' | 'grid' | 'list'

export type ClosingSortKey =
  | 'date'
  | 'teminNo'
  | 'subject'
  | 'amount'
  | 'status'
  | 'ekap'

export type ClosingSortDirection = 'asc' | 'desc'

export const CLOSING_SORT_OPTIONS: Array<{
  key: ClosingSortKey
  label: string
  defaultDir: ClosingSortDirection
}> = [
  { key: 'date', label: 'Tarih', defaultDir: 'desc' },
  { key: 'teminNo', label: 'Dosya No', defaultDir: 'desc' },
  { key: 'subject', label: 'Konu', defaultDir: 'asc' },
  { key: 'amount', label: 'Yaklaşık Maliyet', defaultDir: 'desc' },
  { key: 'status', label: 'Durum', defaultDir: 'asc' },
  { key: 'ekap', label: 'EKAP Durumu', defaultDir: 'asc' }
]

export interface DossierPrintSummary {
  readyCount: number
  queuedCount: number
  printedCount: number
  lastPrintedAt: string | null
}

export interface ClosingStats {
  total: number
  unclosed: number
  prior: number
  missing: number
  missingAmount: number
  missingWinner: number
  ekapPending: number
  printed: number
  unprinted: number
  totalPrintedDocs: number
  ready: number
  legacy: number
  locked: number
}

export interface TimingBadgeInfo {
  label: string
  cls: string
}

export interface PrintQueueEntryLike {
  dosyaId: number
  status: string
  lastPrintedAt?: string | null
}

export interface DossierClosingItem {
  id: number
  teminNo: string
  subject: string
  amount: number
  dateIso: string | null
  periodDisplay: string
  isClosed: boolean
  isLocked: boolean
  lockReason: string | null
  ekapNo: string
  isEkapSent: boolean
  isPriorPeriod: boolean
  isLegacyExempt: boolean
  missingItems: string[]
  isReadyToLock: boolean
  isEkapReady: boolean
  readyCount: number
  raw: Record<string, unknown>
}

function normalizeDateIso(val: unknown): string | null {
  if (!val) return null
  const m = String(val).trim().match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null
}

function formatTrDate(iso: string | null): string {
  if (!iso) return '—'
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso
}

function isLegacyRow(r: Record<string, unknown>): boolean {
  const source = String(r.kayit_kaynagi ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
  if (source && source !== 'yeni') {
    return true
  }
  if (r.kaynak_kayit_id !== null && r.kaynak_kayit_id !== undefined && String(r.kaynak_kayit_id).trim() !== '') {
    return true
  }
  const isLocked = Number(r.is_locked ?? 0) === 1
  const reason = String(r.lock_reason ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
  if (reason.includes('eski') || reason === 'eski_aktarim_imzali') {
    return true
  }
  return isLocked && reason.includes('aktarim')
}

export function analyzeClosingDossier(
  row: Record<string, unknown>,
  referenceDate: Date | string = new Date()
): DossierClosingItem | null {
  const id = Number(row.id)
  if (!Number.isFinite(id) || id <= 0) return null

  const dateIso =
    normalizeDateIso(row.temin_tarihi) ??
    normalizeDateIso(row.tarih) ??
    normalizeDateIso(row.onay_tarihi) ??
    normalizeDateIso(row.dosya_acilis_tarihi) ??
    normalizeDateIso(row.created_at) ??
    normalizeDateIso(row.updated_at)

  const parsedButceYili = Number(row.butce_yili)
  const inferredYear =
    Number.isFinite(parsedButceYili) && parsedButceYili > 1900
      ? parsedButceYili
      : dateIso
        ? Number(dateIso.slice(0, 4))
        : null

  const teminNo =
    formatActiveDosyaLabel({
      teminNo: row.temin_no as string | null | undefined,
      butceYili: inferredYear,
      dosyaId: id
    }) || `#${id}`
  const subject = String(row.konu ?? row.is_adi ?? '').trim()
  const amount = Number(row.yaklasik_maliyet ?? 0) || 0
  const status = String(row.status ?? row.durum ?? '').toLowerCase()
  const isClosed =
    Boolean(row.dosya_kapali_mi) ||
    status === 'tamamlandi' ||
    status === 'kapandi' ||
    status === 'completed' ||
    status === 'iptal'
  const isLocked = Number(row.is_locked ?? 0) === 1
  const lockReason = row.lock_reason ? String(row.lock_reason) : null
  const ekapNo = String(row.ekap_no ?? '').trim()
  const isEkapSent = Number(row.is_ekap_sent ?? 0) === 1
  const isLegacyExempt = isLegacyRow(row)

  const isPriorPeriod = Boolean(
    !isLegacyExempt && dateIso && isFileFromPriorPeriod(dateIso, referenceDate)
  )

  const missingItems: string[] = []
  if (!isLegacyExempt) {
    if (subject.length < 3) missingItems.push('Konu eksik')
    if (amount <= 0) missingItems.push('Yaklaşık maliyet eksik')
    const hasWinner = Boolean(row.firma_id || row.kazanan_firma_id || row.kazanan_firma_adi)
    if (!hasWinner && !isClosed) missingItems.push('Yüklenici firma eksik')
    if (!ekapNo) missingItems.push('EKAP DTN No eksik')
    if (!isEkapSent) missingItems.push('EKAP bildirimi yapılmadı')
  }

  const coreDataMissing = missingItems.filter(
    (m) => m !== 'EKAP bildirimi yapılmadı' && m !== 'EKAP DTN No eksik'
  )
  const isReadyToLock = !isLocked && coreDataMissing.length === 0
  const isEkapReady = Boolean(ekapNo) && isEkapSent && coreDataMissing.length === 0

  return {
    id,
    teminNo,
    subject: subject || 'İsimsiz Dosya',
    amount,
    dateIso,
    periodDisplay: formatTrDate(dateIso),
    isClosed,
    isLocked,
    lockReason,
    ekapNo,
    isEkapSent,
    isPriorPeriod,
    isLegacyExempt,
    missingItems,
    isReadyToLock,
    isEkapReady,
    readyCount: Number(row.ready_count ?? 0) || 0,
    raw: row
  }
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'string' && err.trim()) return err
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  return fallback
}

export function buildDossierPrintMap(
  items: DossierClosingItem[],
  queueItems: PrintQueueEntryLike[]
): Map<number, DossierPrintSummary> {
  const map = new Map<number, DossierPrintSummary>()
  for (const item of items) {
    const dQueue = queueItems.filter((q) => q.dosyaId === item.id)
    const printedDocs = dQueue.filter((q) => q.status === 'printed')
    const queuedDocs = dQueue.filter((q) => q.status === 'ready_to_print')
    const lastPrintedAt =
      printedDocs
        .map((q) => q.lastPrintedAt)
        .filter((v): v is string => Boolean(v))
        .sort()
        .reverse()[0] ?? null
    map.set(item.id, {
      readyCount: item.readyCount,
      queuedCount: queuedDocs.length,
      printedCount: printedDocs.length,
      lastPrintedAt
    })
  }
  return map
}

function hasWinnerFirm(row: Record<string, unknown>): boolean {
  return Boolean(row.firma_id || row.kazanan_firma_id || row.kazanan_firma_adi)
}

export function computeClosingStats(
  items: DossierClosingItem[],
  printMap: Map<number, DossierPrintSummary>
): ClosingStats {
  const unclosed = items.filter((d) => !d.isClosed && !d.isLocked)
  const prior = unclosed.filter((d) => d.isPriorPeriod)
  const missing = items.filter((d) => !d.isLocked && d.missingItems.length > 0)
  const missingAmount = items.filter((d) => d.amount <= 0)
  const missingWinner = items.filter((d) => !d.isClosed && !hasWinnerFirm(d.raw))
  const ekapPending = items.filter((d) => !d.isLegacyExempt && (!d.ekapNo || !d.isEkapSent))
  const printed = items.filter((d) => (printMap.get(d.id)?.printedCount ?? 0) > 0)
  const unprinted = items.filter(
    (d) => !d.isLocked && (printMap.get(d.id)?.printedCount ?? 0) === 0
  )
  const totalPrintedDocs = Array.from(printMap.values()).reduce((sum, p) => sum + p.printedCount, 0)
  const ready = items.filter((d) => !d.isLocked && d.isReadyToLock)
  const legacy = items.filter((d) => d.isLegacyExempt)
  const locked = items.filter((d) => d.isLocked || d.isClosed)
  return {
    total: items.length,
    unclosed: unclosed.length,
    prior: prior.length,
    missing: missing.length,
    missingAmount: missingAmount.length,
    missingWinner: missingWinner.length,
    ekapPending: ekapPending.length,
    printed: printed.length,
    unprinted: unprinted.length,
    totalPrintedDocs,
    ready: ready.length,
    legacy: legacy.length,
    locked: locked.length
  }
}

export function filterClosingDossiers(
  items: DossierClosingItem[],
  printMap: Map<number, DossierPrintSummary>,
  activeTab: ClosingFilterTab,
  searchTerm: string
): DossierClosingItem[] {
  const q = searchTerm.trim().toLocaleLowerCase('tr-TR')
  return items.filter((item) => {
    const pInfo = printMap.get(item.id)
    const printedCount = pInfo?.printedCount ?? 0
    if (activeTab === 'prior' && (!item.isPriorPeriod || item.isClosed || item.isLocked)) {
      return false
    }
    if (activeTab === 'missing' && (item.isLocked || item.missingItems.length === 0)) {
      return false
    }
    if (activeTab === 'missingAmount' && item.amount > 0) {
      return false
    }
    if (activeTab === 'missingWinner' && (item.isClosed || hasWinnerFirm(item.raw))) {
      return false
    }
    if (activeTab === 'ekap' && (item.isLegacyExempt || (item.ekapNo && item.isEkapSent))) {
      return false
    }
    if (activeTab === 'ready' && !item.isReadyToLock) return false
    if (activeTab === 'legacy' && !item.isLegacyExempt) return false
    if (activeTab === 'locked' && !item.isLocked && !item.isClosed) {
      return false
    }

    if (!q) return true
    return (
      item.teminNo.toLocaleLowerCase('tr-TR').includes(q) ||
      item.subject.toLocaleLowerCase('tr-TR').includes(q) ||
      item.ekapNo.toLocaleLowerCase('tr-TR').includes(q)
    )
  })
}

export function getClosingTimingBadge(
  closingInfo: Pick<MonthlyClosingInfo, 'isOverdue' | 'daysRemaining'>
): TimingBadgeInfo {
  if (closingInfo.isOverdue) {
    return {
      label: `Son tarih ${Math.abs(closingInfo.daysRemaining)} gün geçti`,
      cls: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
    }
  }
  if (closingInfo.daysRemaining === 0) {
    return {
      label: 'Son tarih BUGÜN',
      cls: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
    }
  }
  return {
    label: `${closingInfo.daysRemaining} gün kaldı`,
    cls: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800'
  }
}

export function buildClosingFilterTabs(
  stats: ClosingStats
): Array<{ id: ClosingFilterTab; label: string }> {
  return [
    { id: 'all', label: `Tümü (${stats.total})` },
    { id: 'prior', label: `Önceki Dönem (${stats.prior})` },
    { id: 'missing', label: `Eksik Var (${stats.missing})` },
    { id: 'missingAmount', label: `Yaklaşık Maliyet Yok (${stats.missingAmount})` },
    { id: 'missingWinner', label: `Yüklenici Yok (${stats.missingWinner})` },
    { id: 'ekap', label: `EKAP Bekleyen (${stats.ekapPending})` },
    { id: 'ready', label: `Kilide Hazır (${stats.ready})` },
    { id: 'legacy', label: `Aktarılanlar (${stats.legacy})` },
    { id: 'locked', label: `Kilitli / Kapalı (${stats.locked})` }
  ]
}

function getStatusSortRank(item: DossierClosingItem): number {
  if (item.isLocked) return 4
  if (item.isClosed) return 3
  if (item.isPriorPeriod) return 0
  if (item.missingItems.length > 0) return 1
  return 2
}

function getEkapSortRank(item: DossierClosingItem): number {
  if (item.isLegacyExempt) return 3
  if (item.ekapNo && item.isEkapSent) return 2
  if (item.ekapNo) return 1
  return 0
}

export function sortClosingDossiers(
  items: DossierClosingItem[],
  printMap: Map<number, DossierPrintSummary>,
  sortKey: ClosingSortKey,
  sortDir: ClosingSortDirection
): DossierClosingItem[] {
  const dir = sortDir === 'asc' ? 1 : -1
  return [...items].sort((a, b) => {
    let cmp = 0
    switch (sortKey) {
      case 'teminNo':
        cmp = a.teminNo.localeCompare(b.teminNo, 'tr-TR', {
          numeric: true,
          sensitivity: 'base'
        })
        break
      case 'subject':
        cmp = a.subject.localeCompare(b.subject, 'tr-TR', {
          numeric: true,
          sensitivity: 'base'
        })
        break
      case 'amount':
        cmp = a.amount - b.amount
        break
      case 'date': {
        if (!a.dateIso && !b.dateIso) {
          cmp = 0
        } else if (!a.dateIso) {
          return 1
        } else if (!b.dateIso) {
          return -1
        } else {
          cmp = a.dateIso.localeCompare(b.dateIso)
        }
        break
      }
      case 'status':
        cmp = getStatusSortRank(a) - getStatusSortRank(b)
        if (cmp === 0) cmp = a.missingItems.length - b.missingItems.length
        break
      case 'ekap':
        cmp = getEkapSortRank(a) - getEkapSortRank(b)
        if (cmp === 0) {
          cmp = a.ekapNo.localeCompare(b.ekapNo, 'tr-TR', {
            numeric: true,
            sensitivity: 'base'
          })
        }
        break
    }
    if (cmp !== 0) return cmp * dir
    const noCmp = a.teminNo.localeCompare(b.teminNo, 'tr-TR', {
      numeric: true,
      sensitivity: 'base'
    })
    if (noCmp !== 0) return noCmp * dir
    return (a.id - b.id) * dir
  })
}
