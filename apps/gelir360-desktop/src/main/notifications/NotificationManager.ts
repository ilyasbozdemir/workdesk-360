import { BrowserWindow, Notification } from 'electron'
import type Database from 'better-sqlite3'
import { workspaceManager } from '../database/workspace'
import { ensureSchemaIntegrity } from '../database/workspace/schemaIntegrity'
import { appPreferencesStore, applyLoginItemSettings } from '../store/appPreferences'
import { FaturaRepository } from '../ipc/fatura/FaturaRepository'
import {
  DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS,
  MONTHLY_CLOSING_RULE_SETTINGS_KEY,
  getCurrentMonthlyClosingInfo,
  isFileFromPriorPeriod,
  parseMonthlyClosingRuleSettings,
  type MonthlyClosingRuleSettings
} from '../../shared/monthlyClosingRule'

export type ScanSeverity = 'error' | 'warning' | 'info'

export interface NotificationFinding {
  id: string
  ruleCode: string
  dosyaId: number
  title: string
  message: string
  type: ScanSeverity
}

export interface NotificationManagerConfig {
  enabled: boolean
  desktopNotificationsEnabled: boolean
  intervalMs: number
  staleDaysThreshold: number
  upcomingDaysThreshold: number
  launchAtLogin: boolean
  startHidden: boolean
  minimizeToTray: boolean
  notificationConsentAsked: boolean
}

export interface NotificationManagerStatus {
  running: boolean
  scanning: boolean
  enabled: boolean
  desktopNotificationsEnabled: boolean
  launchAtLogin: boolean
  startHidden: boolean
  minimizeToTray: boolean
  notificationConsentAsked: boolean
  desktopSupported: boolean
  intervalMs: number
  lastScanAt: string | null
  lastScannedDossiers: number
  lastFindingCount: number
  lastNewAlertsCount: number
  lastError: string | null
  workspaceOpen: boolean
}

export interface ScanResult {
  success: boolean
  skipped?: boolean
  scannedDossiers: number
  totalFindings: number
  createdCount: number
  resolvedCount: number
  criticalCount: number
  warningCount: number
  infoCount: number
  scannedAt: string
  error?: string
}

const DEFAULT_CONFIG: NotificationManagerConfig = {
  enabled: true,
  desktopNotificationsEnabled: true,
  intervalMs: 60_000, // 1 dakikada bir arka plan taraması
  staleDaysThreshold: 7,
  upcomingDaysThreshold: 3,
  launchAtLogin: false,
  startHidden: true,
  minimizeToTray: false,
  notificationConsentAsked: false
}

function getTableColumns(db: Database.Database, tableName: string): Set<string> {
  try {
    const rows = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>
    return new Set(rows.map((r) => r.name))
  } catch {
    return new Set()
  }
}

function tableExists(db: Database.Database, tableName: string): boolean {
  try {
    const row = db
      .prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1`)
      .get(tableName)
    return Boolean(row)
  } catch {
    return false
  }
}

function parseIsoDateOnly(value: unknown): string | null {
  if (!value) return null
  const str = String(value).trim()
  if (!str) return null
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : null
}

function diffDaysFromToday(dateOnly: string, todayOnly: string): number {
  const a = new Date(`${dateOnly}T00:00:00Z`).getTime()
  const b = new Date(`${todayOnly}T00:00:00Z`).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return 0
  return Math.round((a - b) / 86_400_000)
}

function isDossierCompleted(row: Record<string, unknown>): boolean {
  const status = String(row.status ?? '').toLowerCase()
  const isClosed = Boolean(row.dosya_kapali_mi)
  const stage = Number(row.durum_asama_id ?? 0)
  return (
    isClosed ||
    status === 'tamamlandi' ||
    status === 'kapandi' ||
    status === 'completed' ||
    status === 'iptal' ||
    stage >= 5
  )
}

/**
 * Eski sistemden aktarılmış veya kilitli (imzalı) dosyalar yeni EKAP / takip
 * zorunluluk bildirimlerinden muaf tutulur.
 */
export function isLegacyExemptDossier(row: Record<string, unknown>): boolean {
  const source = String(row.kayit_kaynagi ?? '')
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
  const lockReason = String(row.lock_reason ?? '')
    .trim()
    .toLocaleLowerCase('tr-TR')
  if (lockReason.includes('eski')) {
    return true
  }
  if (Number(row.is_locked ?? 0) === 1) {
    return true
  }
  return false
}

function getDossierLabel(row: Record<string, unknown>): string {
  const no = String(row.temin_no ?? '').trim()
  if (no) return no
  return `#${String(row.id ?? '?')}`
}

function readMonthlyClosingRuleFromDb(db: Database.Database): MonthlyClosingRuleSettings {
  try {
    if (!tableExists(db, 'settings')) {
      return { ...DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS, extraHolidays: [] }
    }
    const row = db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get(MONTHLY_CLOSING_RULE_SETTINGS_KEY) as { value?: string } | undefined
    return parseMonthlyClosingRuleSettings(row?.value)
  } catch {
    return { ...DEFAULT_MONTHLY_CLOSING_RULE_SETTINGS, extraHolidays: [] }
  }
}

/**
 * Veritabanındaki aktif dosyaları tarayıp tüm eksik, geciken, riskli veya
 * mükerrer durumları bulgu (NotificationFinding) listesi olarak üretir.
 * Saf ve yan etkisizdir; testlerde doğrudan çağrılabilir.
 */
export function collectWorkspaceFindings(
  db: Database.Database,
  options?: { staleDaysThreshold?: number; upcomingDaysThreshold?: number; todayIso?: string }
): { findings: NotificationFinding[]; scannedDossiers: number } {
  const staleDays = options?.staleDaysThreshold ?? DEFAULT_CONFIG.staleDaysThreshold
  const upcomingDays = options?.upcomingDaysThreshold ?? DEFAULT_CONFIG.upcomingDaysThreshold
  const todayOnly = (options?.todayIso ?? new Date().toISOString()).slice(0, 10)
  const monthlyClosingRule = readMonthlyClosingRuleFromDb(db)
  const findings: NotificationFinding[] = []

  if (!tableExists(db, 'DATA_TeminDosyasi')) {
    return { findings, scannedDossiers: 0 }
  }

  const dosyaCols = getTableColumns(db, 'DATA_TeminDosyasi')
  const selectParts = ['id', 'konu', 'status', 'durum_asama_id']
  const optionalCols = [
    'temin_no',
    'yaklasik_maliyet',
    'firma_id',
    'kazanan_firma_id',
    'is_deleted',
    'dosya_kapali_mi',
    'teslim_tarihi',
    'temin_tarihi',
    'son_teklif_verme_tarihi',
    'sozlesme_tarihi',
    'fatura_tarihi',
    'ekap_no',
    'is_ekap_sent',
    'kayit_kaynagi',
    'is_locked',
    'lock_reason',
    'tarih',
    'created_at',
    'updated_at'
  ]
  for (const col of optionalCols) {
    if (dosyaCols.has(col)) selectParts.push(col)
  }

  const whereClause = dosyaCols.has('is_deleted') ? 'WHERE COALESCE(is_deleted, 0) = 0' : ''
  const dossiers = db
    .prepare(`SELECT ${selectParts.join(', ')} FROM DATA_TeminDosyasi ${whereClause}`)
    .all() as Array<Record<string, unknown>>

  const hasKalemTable = tableExists(db, 'DATA_TeminKalem')
  const kalemCols = hasKalemTable ? getTableColumns(db, 'DATA_TeminKalem') : new Set<string>()
  const kalemDosyaFk = kalemCols.has('temin_dosya_id')
    ? 'temin_dosya_id'
    : kalemCols.has('dosya_id')
      ? 'dosya_id'
      : null

  const hasFirmaTable = tableExists(db, 'DATA_TeminFirma')
  const firmaCols = hasFirmaTable ? getTableColumns(db, 'DATA_TeminFirma') : new Set<string>()
  const firmaDosyaFk = firmaCols.has('temin_dosya_id')
    ? 'temin_dosya_id'
    : firmaCols.has('dosya_id')
      ? 'dosya_id'
      : null

  for (const d of dossiers) {
    const dosyaId = Number(d.id)
    if (!Number.isFinite(dosyaId) || dosyaId <= 0) continue

    const label = getDossierLabel(d)
    const subject = String(d.konu ?? '').trim()
    const amount = Number(d.yaklasik_maliyet ?? 0) || 0
    const completed = isDossierCompleted(d)
    const legacyExempt = isLegacyExemptDossier(d)
    const stage = Number(d.durum_asama_id ?? 0)
    const ekapNo = String(d.ekap_no ?? '').trim()
    const isEkapSent = Number(d.is_ekap_sent ?? 0) === 1
    const hasFaturaDate = Boolean(parseIsoDateOnly(d.fatura_tarihi))
    const hasTeslimDate = Boolean(parseIsoDateOnly(d.teslim_tarihi))

    // EKAP Bildirim Sorumluluğu (Eski aktarım/kilitli dosyalar muaf; tamamlanan aktif dosyalar dahil)
    if (
      !legacyExempt &&
      dosyaCols.has('is_ekap_sent') &&
      !isEkapSent &&
      (completed || stage >= 3 || hasFaturaDate || hasTeslimDate)
    ) {
      findings.push({
        id: `scan:missing_ekap_notification:${dosyaId}`,
        ruleCode: 'missing_ekap_notification',
        dosyaId,
        title: `EKAP Bildirim Sorumluluğu (${label})`,
        message: `${label} — "${subject || 'İsimsiz Dosya'}" için EKAP sonuç/kayıt bildirimi henüz yapılmadı. Bildirimi tamamlayıp dosya üzerinden işaretleyin.`,
        type: completed || stage >= 5 ? 'error' : 'warning'
      })
    }

    // 1. Konu / başlık eksik
    if (!legacyExempt && subject.length < 3) {
      findings.push({
        id: `scan:missing_subject:${dosyaId}`,
        ruleCode: 'missing_subject',
        dosyaId,
        title: `Eksik Dosya Konusu (${label})`,
        message: `${label} numaralı dosyada konu / işin adı bilgisi eksik veya çok kısa.`,
        type: 'warning'
      })
    }

    if (completed || legacyExempt) continue

    // 1a. Aylık Dosya Kapatma Kuralı (varsayılan: her ayın 10'u; hafta sonu/tatilse takip eden ilk resmi iş günü)
    if (monthlyClosingRule.enabled) {
      const fileRefDate =
        parseIsoDateOnly(d.temin_tarihi) ??
        parseIsoDateOnly(d.tarih) ??
        parseIsoDateOnly(d.created_at) ??
        parseIsoDateOnly(d.updated_at)
      if (fileRefDate && isFileFromPriorPeriod(fileRefDate, todayOnly)) {
        const closingInfo = getCurrentMonthlyClosingInfo(todayOnly, {
          deadlineDay: monthlyClosingRule.deadlineDay,
          shiftOnHoliday: monthlyClosingRule.shiftOnHoliday,
          approachingDays: monthlyClosingRule.approachingDays,
          extraHolidays: monthlyClosingRule.extraHolidays
        })
        const dayLabel =
          closingInfo.deadlineDay === 10
            ? "ayın 10'u"
            : `ayın ${closingInfo.deadlineDay}. günü`
        const shiftNote = closingInfo.wasShifted
          ? ` (${dayLabel} ${closingInfo.shiftReason} gününe denk geldiği için takip eden ilk resmi iş günü: ${closingInfo.deadlineTr})`
          : ''
        const severity: ScanSeverity =
          closingInfo.isOverdue || closingInfo.daysRemaining === 0
            ? 'error'
            : closingInfo.isApproaching
              ? 'warning'
              : 'info'
        const timingText = closingInfo.isOverdue
          ? `Son tarih (${closingInfo.deadlineTr}) ${Math.abs(closingInfo.daysRemaining)} gün geçti.`
          : closingInfo.daysRemaining === 0
            ? `Son tarih BUGÜN (${closingInfo.deadlineTr}).`
            : `Son tarihe (${closingInfo.deadlineTr}) ${closingInfo.daysRemaining} gün kaldı.`
        findings.push({
          id: `scan:unclosed_monthly_deadline:${dosyaId}`,
          ruleCode: 'unclosed_monthly_deadline',
          dosyaId,
          title: `Kapatılmayan Dosya (${label})`,
          message: `${label} — "${subject || 'İsimsiz Dosya'}" önceki dönemden açık kalmış.${shiftNote} ${timingText} Eksikleri giderip dosyayı kilitleyin ve EKAP için hazır hale getirin.`,
          type: severity
        })
      }
    }

    // 1b. EKAP DTN No Gir & Takip Et
    if (dosyaCols.has('ekap_no') && !ekapNo) {
      findings.push({
        id: `scan:missing_ekap_dtn:${dosyaId}`,
        ruleCode: 'missing_ekap_dtn',
        dosyaId,
        title: `EKAP DTN No Girilmeli (${label})`,
        message: `${label} — "${subject || 'İsimsiz Dosya'}" için EKAP Doğrudan Temin Numarası (DTN) henüz girilmedi. DTN bilgisini girip süreci takip edin.`,
        type: stage >= 2 ? 'warning' : 'info'
      })
    }

    // 2. Yaklaşık maliyet girilmemiş
    if (dosyaCols.has('yaklasik_maliyet') && amount <= 0) {
      findings.push({
        id: `scan:missing_amount:${dosyaId}`,
        ruleCode: 'missing_amount',
        dosyaId,
        title: `Yaklaşık Maliyet Eksik (${label})`,
        message: `${label} — "${subject || 'İsimsiz Dosya'}" için yaklaşık maliyet tutarı henüz girilmemiş.`,
        type: 'warning'
      })
    }

    // 3. Yüklenici / kazanan firma seçilmemiş (en az 2. aşama ve üzeri ya da aktif dosya)
    const hasWinnerField = dosyaCols.has('firma_id') || dosyaCols.has('kazanan_firma_id')
    const winnerId = Number(d.kazanan_firma_id ?? d.firma_id ?? 0) || 0
    if (hasWinnerField && winnerId <= 0) {
      findings.push({
        id: `scan:missing_winner:${dosyaId}`,
        ruleCode: 'missing_winner',
        dosyaId,
        title: `Yüklenici Belirlenmedi (${label})`,
        message: `${label} — "${subject || 'İsimsiz Dosya'}" dosyasında henüz kazanan / yüklenici firma seçilmemiş.`,
        type: stage >= 2 ? 'warning' : 'info'
      })
    }

    // 4. Kalem girilmemiş
    if (kalemDosyaFk) {
      const kWhere = kalemCols.has('is_deleted')
        ? `WHERE ${kalemDosyaFk} = ? AND COALESCE(is_deleted, 0) = 0`
        : `WHERE ${kalemDosyaFk} = ?`
      const kRow = db.prepare(`SELECT COUNT(*) as c FROM DATA_TeminKalem ${kWhere}`).get(dosyaId) as
        | { c?: number }
        | undefined
      if (Number(kRow?.c ?? 0) === 0) {
        findings.push({
          id: `scan:missing_items:${dosyaId}`,
          ruleCode: 'missing_items',
          dosyaId,
          title: `İş/Malzeme Kalemi Yok (${label})`,
          message: `${label} dosyasına henüz hiçbir ihtiyaç/malzeme kalemi eklenmemiş.`,
          type: 'warning'
        })
      }
    }

    // 5. Piyasa araştırması / firma teklifi yok
    if (firmaDosyaFk && stage >= 1 && stage < 4) {
      const fRow = db
        .prepare(`SELECT COUNT(*) as c FROM DATA_TeminFirma WHERE ${firmaDosyaFk} = ?`)
        .get(dosyaId) as { c?: number } | undefined
      if (Number(fRow?.c ?? 0) === 0) {
        findings.push({
          id: `scan:missing_firms:${dosyaId}`,
          ruleCode: 'missing_firms',
          dosyaId,
          title: `Davetli Firma / Teklif Yok (${label})`,
          message: `${label} dosyasında piyasa araştırması için henüz hiçbir firma eklenmemiş.`,
          type: 'warning'
        })
      }
    }

    // 6. Teslim tarihi gecikti veya yaklaşıyor
    const deliveryDate = parseIsoDateOnly(d.teslim_tarihi)
    if (deliveryDate && stage < 4) {
      const diff = diffDaysFromToday(deliveryDate, todayOnly)
      if (diff < 0) {
        findings.push({
          id: `scan:overdue_delivery:${dosyaId}`,
          ruleCode: 'overdue_delivery',
          dosyaId,
          title: `Teslim Tarihi Geçti (${label})`,
          message: `${label} dosyasının teslim tarihi (${deliveryDate}) ${Math.abs(diff)} gün geçmiş durumda!`,
          type: 'error'
        })
      } else if (diff <= upcomingDays) {
        findings.push({
          id: `scan:upcoming_delivery:${dosyaId}`,
          ruleCode: 'upcoming_delivery',
          dosyaId,
          title: `Teslim Tarihi Yaklaşıyor (${label})`,
          message:
            diff === 0
              ? `${label} dosyasının teslim tarihi BUGÜN (${deliveryDate}).`
              : `${label} dosyasının teslim tarihine ${diff} gün kaldı (${deliveryDate}).`,
          type: 'warning'
        })
      }
    }

    // 6b. Son teklif verme tarihi gecikti veya yaklaşıyor
    const lastOfferDate = parseIsoDateOnly(d.son_teklif_verme_tarihi)
    if (lastOfferDate && stage < 2) {
      const diff = diffDaysFromToday(lastOfferDate, todayOnly)
      if (diff < 0) {
        findings.push({
          id: `scan:overdue_offer:${dosyaId}`,
          ruleCode: 'overdue_offer',
          dosyaId,
          title: `Son Teklif Süresi Geçti (${label})`,
          message: `${label} dosyasının son teklif verme tarihi (${lastOfferDate}) ${Math.abs(diff)} gün geçmiş durumda!`,
          type: 'error'
        })
      } else if (diff <= upcomingDays) {
        findings.push({
          id: `scan:upcoming_offer:${dosyaId}`,
          ruleCode: 'upcoming_offer',
          dosyaId,
          title: `Son Teklif Tarihi Yaklaşıyor (${label})`,
          message:
            diff === 0
              ? `${label} dosyasının son teklif verme tarihi BUGÜN (${lastOfferDate}).`
              : `${label} dosyasının son teklif verme tarihine ${diff} gün kaldı (${lastOfferDate}).`,
          type: 'warning'
        })
      }
    }

    // 7. Uzun süredir işlem görmeyen aktif dosya
    const lastActivity = parseIsoDateOnly(d.updated_at ?? d.created_at ?? d.tarih)
    if (lastActivity && staleDays > 0) {
      const ageDays = Math.abs(diffDaysFromToday(lastActivity, todayOnly))
      if (lastActivity < todayOnly && ageDays >= staleDays) {
        findings.push({
          id: `scan:stale_dossier:${dosyaId}`,
          ruleCode: 'stale_dossier',
          dosyaId,
          title: `Bekleyen Dosya (${label})`,
          message: `${label} — "${subject || 'İsimsiz Dosya'}" ${ageDays} gündür güncellenmedi.`,
          type: 'info'
        })
      }
    }
  }

  // 8. Mükerrer fatura taraması (faturalar tablosu varsa)
  if (tableExists(db, 'faturalar')) {
    try {
      const repo = new FaturaRepository(db)
      const groups = repo.scanDuplicates()
      for (const group of groups) {
        const firstId = Number(group.records?.[0]?.temin_dosya_id ?? 0) || 0
        const safeKey = `${group.tedarikci_vkn}_${group.fatura_yili}_${group.fatura_no_normalize}`
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 80)
        findings.push({
          id: `scan:duplicate_fatura:${safeKey}`,
          ruleCode: 'duplicate_fatura',
          dosyaId: firstId,
          title: `Mükerrer Fatura Riski (${group.fatura_no_normalize})`,
          message: `${group.tedarikci_vkn} VKN'li firmaya ait ${group.fatura_no_normalize} numaralı fatura sistemde ${group.count} kez kayıtlı.`,
          type: 'error'
        })
      }
    } catch {
      // Şifreli / eksik kolon durumlarında sessiz geç, diğer taramaları engelleme
    }
  }

  return { findings, scannedDossiers: dossiers.length }
}

/**
 * Bulguları WORKFLOW_Notification tablosu ile senkronize eder:
 * - Yeni bulguları ekler (aynı id zaten varsa dokunmaz, kullanıcı okunduysa spam yapmaz)
 * - Artık mevcut olmayan (çözülen) eski `scan:*` kayıtlarını otomatik okundu olarak işaretler
 */
export function syncFindingsToDb(
  db: Database.Database,
  findings: NotificationFinding[]
): { created: NotificationFinding[]; resolvedCount: number } {
  if (!tableExists(db, 'WORKFLOW_Notification')) {
    ensureSchemaIntegrity(db)
  }

  const existingRows = db
    .prepare(`SELECT id, read_at FROM WORKFLOW_Notification WHERE id LIKE 'scan:%'`)
    .all() as Array<{ id: string; read_at: string | null }>

  const existingMap = new Map<string, string | null>()
  for (const r of existingRows) {
    existingMap.set(r.id, r.read_at)
  }

  const activeIds = new Set(findings.map((f) => f.id))
  const created: NotificationFinding[] = []
  let resolvedCount = 0

  const insertStmt = db.prepare(`
    INSERT INTO WORKFLOW_Notification (id, task_id, dosya_id, user_id, title, message, type, channel, read_at, created_at)
    VALUES (?, NULL, ?, NULL, ?, ?, ?, 'IN_APP', NULL, CURRENT_TIMESTAMP)
  `)
  const updateStmt = db.prepare(`
    UPDATE WORKFLOW_Notification
    SET title = ?, message = ?, type = ?
    WHERE id = ? AND read_at IS NULL
  `)
  const resolveStmt = db.prepare(`
    UPDATE WORKFLOW_Notification
    SET read_at = CURRENT_TIMESTAMP
    WHERE id = ? AND read_at IS NULL
  `)

  const tx = db.transaction(() => {
    for (const f of findings) {
      if (!existingMap.has(f.id)) {
        insertStmt.run(f.id, f.dosyaId, f.title, f.message, f.type)
        created.push(f)
      } else if (existingMap.get(f.id) === null) {
        updateStmt.run(f.title, f.message, f.type, f.id)
      }
    }

    for (const [id, readAt] of existingMap.entries()) {
      if (!activeIds.has(id) && readAt === null) {
        resolveStmt.run(id)
        resolvedCount++
      }
    }
  })

  tx()
  return { created, resolvedCount }
}

/**
 * Arka planda çalışan, açık çalışma alanındaki dosyaları periyodik olarak tarayıp
 * uygulama içi (zil + push) ve isteğe bağlı masaüstü (OS) bildirimleri üreten yönetici.
 */
class BackgroundNotificationManager {
  private config: NotificationManagerConfig = { ...DEFAULT_CONFIG }
  private timer: NodeJS.Timeout | null = null
  private startupTimer: NodeJS.Timeout | null = null
  private scanning = false
  private lastScanAt: string | null = null
  private lastScannedDossiers = 0
  private lastFindingCount = 0
  private lastNewAlertsCount = 0
  private lastError: string | null = null
  private prefsLoaded = false

  private ensurePrefsLoaded(): void {
    if (this.prefsLoaded) return
    try {
      const prefs = appPreferencesStore.get()
      this.config.enabled = prefs.backgroundMonitoringEnabled
      this.config.desktopNotificationsEnabled = prefs.desktopNotificationsEnabled
      this.config.launchAtLogin = prefs.launchAtLogin
      this.config.startHidden = prefs.startHidden
      this.config.minimizeToTray = prefs.minimizeToTray
      this.config.notificationConsentAsked = prefs.notificationConsentAsked
      this.prefsLoaded = true
    } catch {
      // Test ortamı / app hazır değil
    }
  }

  public start(triggerImmediate = true): void {
    this.ensurePrefsLoaded()
    this.stop()
    if (!this.config.enabled) return

    if (triggerImmediate) {
      this.startupTimer = setTimeout(() => {
        this.startupTimer = null
        void this.scanNow({ reason: 'startup', notifyDesktop: true })
      }, 2500)
      if (typeof this.startupTimer.unref === 'function') this.startupTimer.unref()
    }

    this.timer = setInterval(() => {
      if (!this.config.enabled) return
      void this.scanNow({ reason: 'interval', notifyDesktop: true })
    }, this.config.intervalMs)

    if (typeof this.timer.unref === 'function') this.timer.unref()
    console.info(
      `[NotificationManager] Arka plan tarayıcısı başlatıldı (${Math.round(this.config.intervalMs / 1000)} sn aralıkla).`
    )
  }

  public stop(): void {
    if (this.startupTimer) {
      clearTimeout(this.startupTimer)
      this.startupTimer = null
    }
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  public getStatus(): NotificationManagerStatus {
    this.ensurePrefsLoaded()
    let desktopSupported = false
    try {
      desktopSupported = Boolean(Notification && Notification.isSupported())
    } catch {
      desktopSupported = false
    }
    return {
      running: Boolean(this.timer),
      scanning: this.scanning,
      enabled: this.config.enabled,
      desktopNotificationsEnabled: this.config.desktopNotificationsEnabled,
      launchAtLogin: this.config.launchAtLogin,
      startHidden: this.config.startHidden,
      minimizeToTray: this.config.minimizeToTray,
      notificationConsentAsked: this.config.notificationConsentAsked,
      desktopSupported,
      intervalMs: this.config.intervalMs,
      lastScanAt: this.lastScanAt,
      lastScannedDossiers: this.lastScannedDossiers,
      lastFindingCount: this.lastFindingCount,
      lastNewAlertsCount: this.lastNewAlertsCount,
      lastError: this.lastError,
      workspaceOpen: workspaceManager.isOpen()
    }
  }

  public updateConfig(partial: Partial<NotificationManagerConfig>): NotificationManagerStatus {
    this.ensurePrefsLoaded()
    if (typeof partial.enabled === 'boolean') this.config.enabled = partial.enabled
    if (typeof partial.desktopNotificationsEnabled === 'boolean') {
      this.config.desktopNotificationsEnabled = partial.desktopNotificationsEnabled
    }
    if (typeof partial.launchAtLogin === 'boolean') {
      this.config.launchAtLogin = partial.launchAtLogin
    }
    if (typeof partial.startHidden === 'boolean') {
      this.config.startHidden = partial.startHidden
    }
    if (typeof partial.minimizeToTray === 'boolean') {
      this.config.minimizeToTray = partial.minimizeToTray
    }
    if (typeof partial.notificationConsentAsked === 'boolean') {
      this.config.notificationConsentAsked = partial.notificationConsentAsked
    }
    if (typeof partial.intervalMs === 'number' && Number.isFinite(partial.intervalMs)) {
      this.config.intervalMs = Math.max(15_000, Math.min(partial.intervalMs, 3_600_000))
    }
    if (typeof partial.staleDaysThreshold === 'number' && partial.staleDaysThreshold > 0) {
      this.config.staleDaysThreshold = Math.floor(partial.staleDaysThreshold)
    }
    if (typeof partial.upcomingDaysThreshold === 'number' && partial.upcomingDaysThreshold >= 0) {
      this.config.upcomingDaysThreshold = Math.floor(partial.upcomingDaysThreshold)
    }

    try {
      const saved = appPreferencesStore.update({
        backgroundMonitoringEnabled: this.config.enabled,
        desktopNotificationsEnabled: this.config.desktopNotificationsEnabled,
        launchAtLogin: this.config.launchAtLogin,
        startHidden: this.config.startHidden,
        minimizeToTray: this.config.minimizeToTray,
        notificationConsentAsked: this.config.notificationConsentAsked
      })
      if (
        typeof partial.launchAtLogin === 'boolean' ||
        typeof partial.startHidden === 'boolean'
      ) {
        applyLoginItemSettings(saved)
      }
    } catch {
      // Test ortamı / app hazır değil
    }

    if (this.config.enabled && workspaceManager.isOpen()) {
      this.start(false)
    } else if (!this.config.enabled) {
      this.stop()
    }

    this.broadcastUpdate()
    return this.getStatus()
  }

  public async scanNow(options?: {
    reason?: 'startup' | 'interval' | 'manual' | 'workspace_open'
    notifyDesktop?: boolean
  }): Promise<ScanResult> {
    const nowIso = new Date().toISOString()

    if (!workspaceManager.isOpen()) {
      return {
        success: true,
        skipped: true,
        scannedDossiers: 0,
        totalFindings: 0,
        createdCount: 0,
        resolvedCount: 0,
        criticalCount: 0,
        warningCount: 0,
        infoCount: 0,
        scannedAt: nowIso
      }
    }

    if (this.scanning) {
      return {
        success: true,
        skipped: true,
        scannedDossiers: this.lastScannedDossiers,
        totalFindings: this.lastFindingCount,
        createdCount: 0,
        resolvedCount: 0,
        criticalCount: 0,
        warningCount: 0,
        infoCount: 0,
        scannedAt: this.lastScanAt ?? nowIso
      }
    }

    this.scanning = true
    this.lastError = null

    try {
      const db = workspaceManager.getDb()
      const { findings, scannedDossiers } = collectWorkspaceFindings(db, {
        staleDaysThreshold: this.config.staleDaysThreshold,
        upcomingDaysThreshold: this.config.upcomingDaysThreshold,
        todayIso: nowIso
      })

      const { created, resolvedCount } = syncFindingsToDb(db, findings)

      const criticalCount = findings.filter((f) => f.type === 'error').length
      const warningCount = findings.filter((f) => f.type === 'warning').length
      const infoCount = findings.filter((f) => f.type === 'info').length

      this.lastScanAt = nowIso
      this.lastScannedDossiers = scannedDossiers
      this.lastFindingCount = findings.length
      this.lastNewAlertsCount = created.length

      if (options?.notifyDesktop !== false && this.config.desktopNotificationsEnabled) {
        this.emitDesktopNotification(created)
      }

      this.broadcastUpdate({
        scannedDossiers,
        totalFindings: findings.length,
        createdCount: created.length,
        resolvedCount,
        criticalCount,
        warningCount,
        infoCount,
        scannedAt: nowIso
      })

      return {
        success: true,
        scannedDossiers,
        totalFindings: findings.length,
        createdCount: created.length,
        resolvedCount,
        criticalCount,
        warningCount,
        infoCount,
        scannedAt: nowIso
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      this.lastError = msg
      console.warn('[NotificationManager] Tarama hatası:', msg)
      return {
        success: false,
        scannedDossiers: 0,
        totalFindings: 0,
        createdCount: 0,
        resolvedCount: 0,
        criticalCount: 0,
        warningCount: 0,
        infoCount: 0,
        scannedAt: nowIso,
        error: msg
      }
    } finally {
      this.scanning = false
    }
  }

  private emitDesktopNotification(created: NotificationFinding[]): void {
    try {
      const actionable = created.filter((f) => f.type === 'error' || f.type === 'warning')
      if (actionable.length === 0) return
      if (!Notification || !Notification.isSupported()) return

      const critical = actionable.filter((f) => f.type === 'error')
      const title =
        actionable.length === 1
          ? actionable[0].title
          : critical.length > 0
            ? `Temin 360 — ${critical.length} Kritik, ${actionable.length - critical.length} Uyarı`
            : `Temin 360 — ${actionable.length} Yeni Dosya Uyarısı`

      const body =
        actionable.length === 1
          ? actionable[0].message
          : actionable
              .slice(0, 2)
              .map((a) => `• ${a.title}`)
              .join('\n') + (actionable.length > 2 ? `\n+${actionable.length - 2} uyarı daha` : '')

      const note = new Notification({ title, body })
      note.on('click', () => {
        const win = BrowserWindow.getAllWindows().find((w) => !w.isDestroyed())
        if (win) {
          if (win.isMinimized()) win.restore()
          win.show()
          win.focus()
          const targetRoute =
            actionable.length === 1
              ? `/bildirimler?id=${encodeURIComponent(actionable[0].id)}`
              : '/bildirimler?tab=active'
          win.webContents.send('app:navigate', targetRoute)
        }
      })
      note.show()
    } catch {
      // OS bildirim izni/ortam hatası ana akışı etkilememeli
    }
  }

  private broadcastUpdate(summary?: Partial<ScanResult>): void {
    try {
      const payload = {
        status: this.getStatus(),
        summary: summary ?? null
      }
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed() && win.webContents && !win.webContents.isDestroyed()) {
          win.webContents.send('notifications:updated', payload)
        }
      }
    } catch {
      // Window kapatılma anlarında sessiz geç
    }
  }
}

export const notificationManager = new BackgroundNotificationManager()
