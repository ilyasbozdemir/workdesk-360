import { isFileFromPriorPeriod } from '../../../../shared/monthlyClosingRule'

export type ClosingFilterTab =
  | 'all'
  | 'prior'
  | 'missing'
  | 'ekap'
  | 'unprinted'
  | 'printed'
  | 'ready'
  | 'locked'

export interface DossierPrintSummary {
  readyCount: number
  queuedCount: number
  printedCount: number
  lastPrintedAt: string | null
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
  if (source.includes('eski') || source === 'içe_aktarim' || source === 'ice_aktarim') {
    return true
  }
  const reason = String(r.lock_reason ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
  return reason.includes('eski')
}

export function analyzeClosingDossier(
  row: Record<string, unknown>,
  referenceDate: Date | string = new Date()
): DossierClosingItem | null {
  const id = Number(row.id)
  if (!Number.isFinite(id) || id <= 0) return null

  const teminNo = String(row.temin_no ?? '').trim() || `#${id}`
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

  const dateIso =
    normalizeDateIso(row.temin_tarihi) ??
    normalizeDateIso(row.tarih) ??
    normalizeDateIso(row.onay_tarihi) ??
    normalizeDateIso(row.dosya_acilis_tarihi) ??
    normalizeDateIso(row.created_at) ??
    normalizeDateIso(row.updated_at)

  const isPriorPeriod = Boolean(dateIso && isFileFromPriorPeriod(dateIso, referenceDate))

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
