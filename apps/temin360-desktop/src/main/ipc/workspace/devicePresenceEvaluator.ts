import crypto from 'node:crypto'
import type {
  DevicePresenceRecord,
  DevicePresenceState,
  DeviceVisibilityItem,
  MultiDeviceGuidance,
  NetworkSyncRuntimeStatus,
  OrgScopeIdentity
} from '../../../shared/types/devicePresence'
import type { UploadConflictEvaluation } from './gdriveConflict'

export const DEFAULT_HEARTBEAT_INTERVAL_MS = 2 * 60 * 1000 // 2 dk
export const DEFAULT_LEASE_TTL_MS = 3 * 60 * 1000 // 3 dk aktif eşiği
export const DEFAULT_UNCERTAIN_THRESHOLD_MS = 20 * 60 * 1000 // 20 dk belirsiz eşiği
const MAX_FUTURE_CLOCK_SKEW_MS = 5 * 60 * 1000

const PLACEHOLDER_ORG_NAMES = new Set([
  '',
  'kurum adı',
  'kurum adi',
  'idare adı',
  'idare adi',
  'varsayılan kurum',
  'varsayilan kurum',
  'belirtilmedi',
  'yok',
  '-'
])

function normalizeOrgToken(raw?: string | null): string {
  if (!raw) return ''
  return String(raw)
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/\s+/g, ' ')
}

function shortSha256(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex').slice(0, 16)
}

export interface DeriveOrgScopeInput {
  kurumAdi?: string | null
  detsisKodu?: string | null
  kurumsalKod?: string | null
  birimAdi?: string | null
  harcamaBirimKodu?: string | null
}

/**
 * Kurum ve birim kimliğini doğrular ve anonim deterministik hash üretir.
 * Kurum kimliği boş veya sahte/placeholder ise `isVerified = false` döner
 * ve hiçbir cihaz eşleştirmesi yapılmaz (Veri Güvenliği Kural #10).
 */
export function deriveOrgScopeIdentity(input: DeriveOrgScopeInput): OrgScopeIdentity {
  const cleanDetsis = normalizeOrgToken(input.detsisKodu)
  const cleanKurumsal = normalizeOrgToken(input.kurumsalKod)
  const cleanKurumAdi = normalizeOrgToken(input.kurumAdi)

  const hasValidName = cleanKurumAdi.length >= 3 && !PLACEHOLDER_ORG_NAMES.has(cleanKurumAdi)
  const hasValidCode = cleanDetsis.length >= 4 || cleanKurumsal.length >= 4
  const isVerified = hasValidName || hasValidCode

  const kurumCanonical = cleanDetsis
    ? `detsis:${cleanDetsis}`
    : cleanKurumsal
      ? `kurumsal:${cleanKurumsal}`
      : hasValidName
        ? `name:${cleanKurumAdi}`
        : ''

  const cleanBirimKod = normalizeOrgToken(input.harcamaBirimKodu)
  const cleanBirimAdi = normalizeOrgToken(input.birimAdi)
  const hasValidUnit =
    cleanBirimKod.length >= 2 ||
    (cleanBirimAdi.length >= 2 && !PLACEHOLDER_ORG_NAMES.has(cleanBirimAdi))

  const birimCanonical = hasValidUnit
    ? `${kurumCanonical}|unit:${cleanBirimKod || cleanBirimAdi}`
    : `${kurumCanonical}|unit:default`

  return {
    kurumId: isVerified ? shortSha256(kurumCanonical) : '',
    birimId: isVerified ? shortSha256(birimCanonical) : '',
    kurumDisplay: String(input.kurumAdi || '').trim() || 'Doğrulanmamış Kurum',
    birimDisplay: String(input.birimAdi || '').trim() || 'Genel Birim',
    isVerified,
    hasUnitScope: isVerified && hasValidUnit
  }
}

export function isValidDevicePresenceRecord(obj: unknown): obj is DevicePresenceRecord {
  if (!obj || typeof obj !== 'object') return false
  const rec = obj as Record<string, unknown>
  return (
    rec.schemaVersion === 1 &&
    typeof rec.kurumId === 'string' &&
    rec.kurumId.length > 0 &&
    typeof rec.birimId === 'string' &&
    rec.birimId.length > 0 &&
    typeof rec.deviceId === 'string' &&
    rec.deviceId.length > 0 &&
    typeof rec.deviceName === 'string' &&
    typeof rec.sessionId === 'string' &&
    typeof rec.lastActiveAt === 'string' &&
    typeof rec.dataRevision === 'number' &&
    Number.isFinite(rec.dataRevision)
  )
}

/**
 * Bir cihaz kaydının durumunu heartbeat/lease yaşına göre sınıflandırır.
 * - `closedGracefully === true` -> 'offline'
 * - Lease süresi içinde -> 'active'
 * - Lease süresi dolmuş ancak uncertain eşiği içinde -> 'uncertain'
 *   (Heartbeat süresinin dolması cihazın kesin kapandığı anlamına gelmez!)
 * - Çok eski -> 'offline'
 */
export function classifyDevicePresenceState(
  record: Pick<DevicePresenceRecord, 'lastActiveAt' | 'leaseTtlMs' | 'closedGracefully'>,
  nowMs: number,
  options?: {
    activeThresholdMs?: number
    uncertainThresholdMs?: number
  }
): DevicePresenceState {
  if (record.closedGracefully === true) {
    return 'offline'
  }
  const activeMs = Date.parse(record.lastActiveAt)
  if (!Number.isFinite(activeMs)) {
    return 'uncertain'
  }
  // Saat kayması / ileri tarihli kayıt durumunda belirsiz yerine güvenli kontrol
  if (activeMs - nowMs > MAX_FUTURE_CLOCK_SKEW_MS) {
    return 'uncertain'
  }

  const ageMs = Math.max(0, nowMs - activeMs)
  const leaseMs =
    Number.isFinite(record.leaseTtlMs) && record.leaseTtlMs > 0
      ? record.leaseTtlMs
      : (options?.activeThresholdMs ?? DEFAULT_LEASE_TTL_MS)
  const uncertainMs = Math.max(
    leaseMs,
    options?.uncertainThresholdMs ?? DEFAULT_UNCERTAIN_THRESHOLD_MS
  )

  if (ageMs <= leaseMs) return 'active'
  if (ageMs <= uncertainMs) return 'uncertain'
  return 'offline'
}

/**
 * Aynı kuruma ait cihaz kayıtlarını `deviceId` bazında tekilleştirir.
 * - Farklı kurumların kayıtları kesinlikle dışlanır.
 * - Aynı cihazın birden fazla oturumu veya geç gelen eski heartbeat kaydı tekilleştirilir;
 *   yalnızca en yeni `lastActiveAt` (eşitse en yüksek `dataRevision`) korunur.
 */
export function deduplicateSameOrgRecords(
  records: readonly DevicePresenceRecord[],
  localOrg: OrgScopeIdentity
): DevicePresenceRecord[] {
  if (!localOrg.isVerified || !localOrg.kurumId) {
    return []
  }

  const byDevice = new Map<string, DevicePresenceRecord>()
  for (const rec of records) {
    if (!isValidDevicePresenceRecord(rec)) continue
    if (rec.kurumId !== localOrg.kurumId) continue

    const existing = byDevice.get(rec.deviceId)
    if (!existing) {
      byDevice.set(rec.deviceId, rec)
      continue
    }

    const existingTs = Date.parse(existing.lastActiveAt) || 0
    const nextTs = Date.parse(rec.lastActiveAt) || 0
    if (nextTs > existingTs) {
      byDevice.set(rec.deviceId, rec)
    } else if (nextTs === existingTs) {
      // Aynı milisaniyede iki kayıt varsa açık oturumu ve yüksek revizyonu koru
      if (existing.closedGracefully && !rec.closedGracefully) {
        byDevice.set(rec.deviceId, rec)
      } else if (rec.dataRevision > existing.dataRevision) {
        byDevice.set(rec.deviceId, rec)
      }
    }
  }

  return Array.from(byDevice.values())
}

export interface EvaluateMultiDeviceInput {
  localOrg: OrgScopeIdentity
  localDeviceId: string
  localDeviceName: string
  localProjectId: string | null
  localRevision: number
  hasLocalUnsavedChanges: boolean
  remoteRecords: readonly DevicePresenceRecord[]
  remoteConflict?: UploadConflictEvaluation | null
  networkSyncStatus: NetworkSyncRuntimeStatus
  isOnline: boolean
  nowMs?: number
}

const DEFAULT_NETWORK_ALTERNATIVE_NOTE =
  'Ağ Paylaşımı aynı yerel ağdaki (LAN) bilgisayarlar için uygundur. Cihazlar farklı ağlardaysa veya bağlantı kurulamıyorsa, her cihazın işini bitirip Google Drive yedeğini tamamlamasını bekleyin ve çakışan sürümleri ayrı kopya olarak saklayın.'

/**
 * Çoklu cihaz algılama, kurum/birim farkındalığı, #114 çakışma koruması ve
 * Ağ Paylaşımı yönlendirmesini tek merkezde değerlendirir.
 */
export function evaluateMultiDeviceAwareness(
  input: EvaluateMultiDeviceInput
): MultiDeviceGuidance {
  const nowMs = input.nowMs ?? Date.now()
  const evaluatedAt = new Date(nowMs).toISOString()

  // Kural #10: Kurum kimliği doğrulanmadan cihaz kayıtları arasında ilişki kurulmaz
  if (!input.localOrg.isVerified) {
    return {
      scenario: 'NONE',
      severity: 'none',
      title: '',
      message: '',
      canSafeAdopt: false,
      preserveLocalChanges: true,
      suggestNetworkShare: false,
      devices: [],
      otherActiveOrUncertainCount: 0,
      networkSyncStatus: input.networkSyncStatus,
      evaluatedAt
    }
  }

  const sameOrgRecords = deduplicateSameOrgRecords(input.remoteRecords, input.localOrg)

  const devices: DeviceVisibilityItem[] = sameOrgRecords
    .map((rec) => {
      const isCurrentDevice = rec.deviceId === input.localDeviceId
      const state: DevicePresenceState = isCurrentDevice
        ? input.isOnline
          ? 'active'
          : 'offline'
        : classifyDevicePresenceState(rec, nowMs)

      return {
        deviceId: rec.deviceId,
        deviceName: rec.deviceName || 'Bilinmeyen Cihaz',
        kurumDisplay: rec.kurumDisplay || input.localOrg.kurumDisplay,
        birimDisplay: rec.birimDisplay || input.localOrg.birimDisplay,
        state,
        lastActiveAt: rec.lastActiveAt,
        lastSyncAt: rec.lastSyncAt,
        isCurrentDevice,
        isSameUnit: rec.birimId === input.localOrg.birimId,
        isSameProject: Boolean(
          input.localProjectId && rec.projectId && rec.projectId === input.localProjectId
        ),
        dataRevision: rec.dataRevision,
        networkSyncActive: rec.networkSyncActive
      }
    })
    .sort((a, b) => {
      if (a.isCurrentDevice !== b.isCurrentDevice) return a.isCurrentDevice ? -1 : 1
      const order: Record<DevicePresenceState, number> = { active: 0, uncertain: 1, offline: 2 }
      if (order[a.state] !== order[b.state]) return order[a.state] - order[b.state]
      return (Date.parse(b.lastActiveAt) || 0) - (Date.parse(a.lastActiveAt) || 0)
    })

  // Mevcut cihaz listede yoksa görünürlük için ekle
  if (!devices.some((d) => d.isCurrentDevice)) {
    devices.unshift({
      deviceId: input.localDeviceId,
      deviceName: input.localDeviceName || 'Bu Bilgisayar',
      kurumDisplay: input.localOrg.kurumDisplay,
      birimDisplay: input.localOrg.birimDisplay,
      state: input.isOnline ? 'active' : 'offline',
      lastActiveAt: evaluatedAt,
      lastSyncAt: null,
      isCurrentDevice: true,
      isSameUnit: true,
      isSameProject: Boolean(input.localProjectId),
      dataRevision: input.localRevision,
      networkSyncActive: input.networkSyncStatus.isActive
    })
  }

  const otherDevices = devices.filter((d) => !d.isCurrentDevice)
  const otherActiveOrUncertain = otherDevices.filter(
    (d) => d.state === 'active' || d.state === 'uncertain'
  )
  const otherSameFile = otherActiveOrUncertain.filter((d) => d.isSameProject)
  const otherSameUnitActive = otherDevices.filter(
    (d) => d.isSameUnit && d.state === 'active'
  )

  const networkErrorNote = input.networkSyncStatus.lastError
    ? `Ağ Paylaşımı bağlantısı şu an kurulamıyor (${input.networkSyncStatus.lastError}). ${DEFAULT_NETWORK_ALTERNATIVE_NOTE}`
    : DEFAULT_NETWORK_ALTERNATIVE_NOTE

  // Senaryo C: #114 Çakışma veya Bulutta Daha Yeni Revizyon (En yüksek veri güvenliği önceliği)
  if (input.remoteConflict?.conflict) {
    const reason = input.remoteConflict.reason ?? undefined
    const canSafeAdopt = reason === 'REMOTE_NEWER' && !input.hasLocalUnsavedChanges

    if (reason === 'REMOTE_UNCERTAIN') {
      return {
        scenario: 'REMOTE_UNCERTAIN',
        severity: 'warning',
        title: 'Bulut sürümü doğrulanamadı',
        message:
          'Bulut bağlantısı veya yedek durumu şu an doğrulanamadığı için yerel verileriniz koruma altına alındı. Otomatik üzerine yazma yapılmadı.',
        detailNote:
          'İnternet bağlantınızı kontrol edip yenileyebilir veya şimdilik yerelde güvenle çalışmaya devam edebilirsiniz.',
        conflictReason: reason,
        canSafeAdopt: false,
        preserveLocalChanges: true,
        suggestNetworkShare: !input.networkSyncStatus.isActive,
        networkAlternativeNote: networkErrorNote,
        devices,
        otherActiveOrUncertainCount: otherActiveOrUncertain.length,
        networkSyncStatus: input.networkSyncStatus,
        evaluatedAt
      }
    }

    if (reason === 'CONCURRENT_REVISION') {
      return {
        scenario: 'CONCURRENT_REVISION',
        severity: 'warning',
        title: 'Başka bir cihazda eşzamanlı çalışma tespit edildi',
        message:
          'Bu dosya başka bir cihazda da aynı sürüm üzerinde güncellenmiş görünüyor. Verilerinizin kaybolmaması için otomatik üzerine yazma durduruldu.',
        detailNote:
          'İsterseniz buluttaki sürümü alabilir (mevcut çalışmanızın .bak yedeği saklanır), şimdilik yerelde devam edebilir veya aynı ağdaysanız Ağ Paylaşımı modülüne geçebilirsiniz.',
        conflictReason: reason,
        canSafeAdopt: false,
        preserveLocalChanges: true,
        suggestNetworkShare: !input.networkSyncStatus.isActive,
        networkAlternativeNote: networkErrorNote,
        devices,
        otherActiveOrUncertainCount: otherActiveOrUncertain.length,
        networkSyncStatus: input.networkSyncStatus,
        evaluatedAt
      }
    }

    // REMOTE_NEWER
    return {
      scenario: 'REMOTE_NEWER_REVISION',
      severity: canSafeAdopt ? 'info' : 'warning',
      title: canSafeAdopt
        ? 'Google Drive üzerinde daha güncel bir yedek hazır'
        : 'Bulutta daha güncel sürüm var ve yerelde kaydedilmemiş çalışmanız bulunuyor',
      message: canSafeAdopt
        ? 'Başka bir cihazdan daha yeni bir yedek yüklendi. Yerelde bekleyen değişikliğiniz olmadığı için güncel sürümü tek tıkla güvenle alabilirsiniz.'
        : 'Başka bir cihazda daha yeni bir sürüm (v' +
          input.remoteConflict.remoteRevision +
          ') oluşturulmuş; sizin bilgisayarınızda da yerel değişiklikler bulunuyor. Hiçbir veri otomatik olarak ezilmedi.',
      detailNote: canSafeAdopt
        ? 'Güncelleme öncesi yerel dosyanızın .bak yedeği otomatik olarak saklanır.'
        : 'Şimdilik yerelde çalışmaya devam edebilir, yerel yedeğinizi koruyarak bulut sürümünü inceleyebilir veya ortak çalışma için Ağ Paylaşımı modülüne geçebilirsiniz.',
      conflictReason: reason,
      canSafeAdopt,
      preserveLocalChanges: input.hasLocalUnsavedChanges,
      suggestNetworkShare: !input.networkSyncStatus.isActive,
      networkAlternativeNote: networkErrorNote,
      devices,
      otherActiveOrUncertainCount: otherActiveOrUncertain.length,
      networkSyncStatus: input.networkSyncStatus,
      evaluatedAt
    }
  }

  // Senaryo D: Ağ Paylaşımı zaten aktif -> gereksiz yönlendirme yapma
  if (input.networkSyncStatus.isActive) {
    return {
      scenario: 'NETWORK_SYNC_ACTIVE',
      severity: 'info',
      title: 'Ağ Paylaşımı aktif',
      message:
        'Ağ Paylaşımı modülü üzerinden ortak çalışma bağlantısı etkin. Mevcut güvenli çalışma modeliniz korunuyor.',
      canSafeAdopt: false,
      preserveLocalChanges: true,
      suggestNetworkShare: false,
      devices,
      otherActiveOrUncertainCount: otherActiveOrUncertain.length,
      networkSyncStatus: input.networkSyncStatus,
      evaluatedAt
    }
  }

  // Senaryo B: Aynı dosya başka bir cihazda açık (aktif veya belirsiz)
  if (otherSameFile.length > 0) {
    const names = otherSameFile.map((d) => d.deviceName).join(', ')
    return {
      scenario: 'SAME_FILE_OTHER_DEVICE',
      severity: 'warning',
      title: 'Aynı dosya başka bir cihazda açık',
      message:
        'Bu çalışma dosyası başka bir cihazda da açık. Diğer cihazda yapılacak değişiklikler mevcut verilerinizle çakışabilir. Veri güvenliği için devam etmeden önce çalışma yöntemini kontrol edin.',
      detailNote: `Algılanan cihaz(lar): ${names}. Google Drive gerçek zamanlı ortak çalışma veritabanı değildir; aynı yerel ağdaysanız Ağ Paylaşımı modülünü kullanabilirsiniz.`,
      canSafeAdopt: false,
      preserveLocalChanges: true,
      suggestNetworkShare: true,
      networkAlternativeNote: networkErrorNote,
      devices,
      otherActiveOrUncertainCount: otherActiveOrUncertain.length,
      networkSyncStatus: input.networkSyncStatus,
      evaluatedAt
    }
  }

  // Senaryo A: Aynı kurum/birimde farklı cihaz aktif
  if (otherSameUnitActive.length > 0) {
    const names = otherSameUnitActive.map((d) => d.deviceName).join(', ')
    return {
      scenario: 'SAME_UNIT_OTHER_DEVICE',
      severity: 'info',
      title: 'Aynı kurum/birimde başka bir cihaz algılandı',
      message:
        'Aynı kurum/birim üzerinde farklı bir cihazdan da çalışma yapıldığı tespit edildi. Bağımsız Google Drive yedekleriyle çalışmak veri çakışmasına neden olabilir. Birden fazla kullanıcı aynı çalışma alanında çalışacaksa Ağ Paylaşımı modülünü kullanmanızı öneriyoruz.',
      detailNote: `Aktif cihaz(lar): ${names}.`,
      canSafeAdopt: false,
      preserveLocalChanges: true,
      suggestNetworkShare: true,
      networkAlternativeNote: networkErrorNote,
      devices,
      otherActiveOrUncertainCount: otherActiveOrUncertain.length,
      networkSyncStatus: input.networkSyncStatus,
      evaluatedAt
    }
  }

  return {
    scenario: 'NONE',
    severity: 'none',
    title: '',
    message: '',
    canSafeAdopt: false,
    preserveLocalChanges: true,
    suggestNetworkShare: false,
    devices,
    otherActiveOrUncertainCount: otherActiveOrUncertain.length,
    networkSyncStatus: input.networkSyncStatus,
    evaluatedAt
  }
}
