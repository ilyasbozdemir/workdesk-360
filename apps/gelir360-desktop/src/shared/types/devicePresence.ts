export type UploadConflictReason = 'REMOTE_NEWER' | 'CONCURRENT_REVISION' | 'REMOTE_UNCERTAIN'

export type DevicePresenceState = 'active' | 'uncertain' | 'offline'

export interface OrgScopeIdentity {
  /** Kurum için deterministik anonim SHA-256 özet (ilk 16 hex) — PII içermez */
  kurumId: string
  /** Kurum+Birim için deterministik anonim SHA-256 özet (ilk 16 hex) — PII içermez */
  birimId: string
  /** Yalnız yerel UI görünürlüğü için (loglara yazılmaz) */
  kurumDisplay: string
  /** Yalnız yerel UI görünürlüğü için (loglara yazılmaz) */
  birimDisplay: string
  /** Kurum kimliği gerçek ve doğrulanmış mı? false ise diğer cihazlarla ilişki kurulmaz */
  isVerified: boolean
  /** Birim kimliği ayrıca doğrulanmış mı? */
  hasUnitScope: boolean
}

/**
 * Her cihazın Google Drive'da yalnızca kendi adına (`presence_<kurumId>_<deviceId>.json`)
 * yazdığı aktiflik/lease kaydı. Atomik kilit gerektirmez; iki cihaz birbirinin kaydını ezmez.
 */
export interface DevicePresenceRecord {
  schemaVersion: 1
  kurumId: string
  birimId: string
  kurumDisplay?: string
  birimDisplay?: string
  deviceId: string
  deviceName: string
  sessionId: string
  projectId: string | null
  dataRevision: number
  lastBackupId: string | null
  lastActiveAt: string
  lastSyncAt: string | null
  leaseTtlMs: number
  networkSyncActive: boolean
  closedGracefully?: boolean
}

export interface DeviceVisibilityItem {
  deviceId: string
  deviceName: string
  kurumDisplay: string
  birimDisplay: string
  state: DevicePresenceState
  lastActiveAt: string
  lastSyncAt: string | null
  isCurrentDevice: boolean
  isSameUnit: boolean
  isSameProject: boolean
  dataRevision: number
  networkSyncActive: boolean
}

export type MultiDeviceScenario =
  | 'NONE'
  | 'NETWORK_SYNC_ACTIVE'
  | 'SAME_FILE_OTHER_DEVICE'
  | 'SAME_UNIT_OTHER_DEVICE'
  | 'REMOTE_NEWER_REVISION'
  | 'CONCURRENT_REVISION'
  | 'REMOTE_UNCERTAIN'

export interface NetworkSyncRuntimeStatus {
  isActive: boolean
  localServerRunning: boolean
  localIp: string | null
  port: number | null
  socketConnected: boolean
  available: boolean
  lastError: string | null
}

export interface MultiDeviceGuidance {
  scenario: MultiDeviceScenario
  severity: 'none' | 'info' | 'warning'
  title: string
  message: string
  detailNote?: string
  /** Mevcut #114 çakışma sebebi (varsa) */
  conflictReason?: UploadConflictReason
  /** Yerel değişiklik yoksa güvenli adopt önerilebilir */
  canSafeAdopt: boolean
  /** Yerel değişiklikler korunmalı mı? (asla otomatik üzerine yazma yok) */
  preserveLocalChanges: boolean
  /** Aynı yerel ağ için Ağ Paylaşımı yönlendirmesi gösterilsin mi? */
  suggestNetworkShare: boolean
  /** Farklı ağ / bağlantı kurulamama durumunda kullanıcıya gösterilecek alternatif notu */
  networkAlternativeNote?: string
  /** Yalnızca aynı doğrulanmış kuruma ait cihazların görünürlük listesi */
  devices: DeviceVisibilityItem[]
  /** Diğer aktif veya belirsiz cihaz sayısı */
  otherActiveOrUncertainCount: number
  /** Ağ Paylaşımı çalışma durumu */
  networkSyncStatus: NetworkSyncRuntimeStatus
  /** Değerlendirme zamanı (ISO) */
  evaluatedAt: string
}
