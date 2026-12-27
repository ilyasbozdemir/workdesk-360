export interface NotificationRecord {
  id: string
  taskId?: string | null
  dosyaId?: number | null
  userId?: string | null
  title: string
  message: string
  type: string
  channel?: string
  readAt?: string | null
  createdAt?: string | null
}

export interface NotificationStatus {
  running: boolean
  workspaceOpen: boolean
  lastScannedDossiers: number
  lastScanAt: string | null
  enabled?: boolean
  desktopNotificationsEnabled?: boolean
  launchAtLogin?: boolean
  startHidden?: boolean
  minimizeToTray?: boolean
  notificationConsentAsked?: boolean
  desktopSupported?: boolean
}

export type BildirimTabFilter =
  | 'all'
  | 'active'
  | 'closed'
  | 'ekap'
  | 'error'
  | 'warning'
  | 'calendar'

export function isEkapNotification(n: NotificationRecord): boolean {
  const hay = `${n.id} ${n.title} ${n.message}`.toLocaleLowerCase('tr-TR')
  return hay.includes('ekap') || hay.includes('dtn')
}

export function getCategoryLabel(n: NotificationRecord): string {
  if (n.id.startsWith('scan:unclosed_monthly_deadline')) return 'Kapatılmayan Dosya'
  if (n.id.startsWith('scan:missing_ekap_notification')) return 'EKAP Bildirim'
  if (n.id.startsWith('scan:missing_ekap_dtn')) return 'EKAP / DTN'
  if (n.id.startsWith('scan:overdue_delivery') || n.id.startsWith('scan:upcoming_delivery')) {
    return 'Teslim Tarihi'
  }
  if (n.id.startsWith('scan:overdue_offer') || n.id.startsWith('scan:upcoming_offer')) {
    return 'Son Teklif'
  }
  if (n.id.startsWith('scan:duplicate_fatura')) return 'Mükerrer Fatura'
  if (n.id.startsWith('scan:missing_')) return 'Eksik Veri'
  if (n.id.startsWith('scan:stale_dossier')) return 'Bekleyen Dosya'
  return 'Süreç Bildirimi'
}

export function parseInitialBildirimParams(): {
  tab: BildirimTabFilter
  id: string | null
} {
  const hashQuery = window.location.hash.split('?')[1] || ''
  const searchQuery = window.location.search.replace(/^\?/, '')
  const sp = new URLSearchParams(hashQuery || searchQuery)
  const rawTab = sp.get('tab') as BildirimTabFilter | null
  const validTabs: BildirimTabFilter[] = [
    'all',
    'active',
    'closed',
    'ekap',
    'error',
    'warning',
    'calendar'
  ]
  const tab: BildirimTabFilter = rawTab && validTabs.includes(rawTab) ? rawTab : 'all'
  const id = sp.get('id')
  return { tab, id }
}
