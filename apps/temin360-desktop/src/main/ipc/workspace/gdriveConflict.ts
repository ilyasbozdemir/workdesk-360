// Google Drive çoklu cihaz yedekleme çakışma değerlendirmesi (saf mantık).
// Bu modül Electron/IO bağımlılığı içermez; hem main süreç hem testler kullanır.

export interface RemoteBackupFile {
  id?: string
  name?: string
  createdTime?: string
  modifiedTime?: string
  appProperties?: Record<string, string>
}

export interface RemoteBackupSummary {
  latestDataRevision: number
  latestBackupId: string | null
  latestDeviceId: string | null
  latestDeviceName: string | null
  latestCreatedAt: string | null
  /** En güncel manifestin hedeflediği .temin Drive dosya kimliği */
  latestFileId: string | null
  /** En güncel manifestin Drive dosya kimliği (JSON) */
  latestManifestFileId: string | null
  /** En güncel .temin dosya adı (manifest adından türetilir) */
  latestFileName: string | null
  latestSha256: string | null
  deviceIds: string[]
  deviceLabels: string[]
  deviceCount: number
  /** Hedef .temin dosyası Drive'da bulunamayan (yetim) manifest dosya kimlikleri */
  orphanManifestIds?: string[]
  orphanManifestCount?: number
}

export interface SummarizeRemoteBackupsOptions {
  /**
   * `true` verildiğinde yalnızca `files` listesinde hedef `.temin` dosyası
   * gerçekten bulunan (çöp kutusunda olmayan) manifestler dikkate alınır.
   * Yetim `.json` manifestlerin sahte çakışma ve HTTP 404 üretmesini önler.
   */
  requireExistingTarget?: boolean
  /**
   * İndirilemediği (HTTP 404) doğrulanan hedef `.temin` dosya kimlikleri.
   */
  excludeTargetFileIds?: Iterable<string>
}

/**
 * Google Drive'daki JSON manifest dosyalarından proje bazlı en güncel yedeği özetler.
 * Çoklu cihaz tespiti için farklı deviceId'leri de döner.
 *
 * `options.requireExistingTarget` verildiğinde hedef `.temin` dosyası klasörde
 * bulunmayan (silinmiş / çöp kutusundaki) yetim `.json` manifestler elenir.
 */
export function summarizeRemoteBackups(
  files: RemoteBackupFile[],
  projectId: string,
  options?: SummarizeRemoteBackupsOptions
): RemoteBackupSummary {
  const safeFiles = files || []
  const liveFileIds = new Set<string>()
  for (const f of safeFiles) {
    const name = String(f.name || '').toLowerCase()
    if (f.id && !name.endsWith('.json')) {
      liveFileIds.add(f.id)
    }
  }
  const excludedTargetIds = new Set<string>(options?.excludeTargetFileIds || [])
  const requireExistingTarget = Boolean(options?.requireExistingTarget)

  const candidateManifests = safeFiles.filter((f) => {
    const props = f.appProperties || {}
    return (
      String(f.name || '').toLowerCase().endsWith('.json') &&
      Boolean(props.targetFileId) &&
      props.projectId === projectId
    )
  })

  const manifests: RemoteBackupFile[] = []
  const orphanManifestIds: string[] = []
  for (const m of candidateManifests) {
    const targetFileId = String(m.appProperties?.targetFileId || '')
    const isExcluded = excludedTargetIds.has(targetFileId)
    const isMissingTarget = requireExistingTarget && !liveFileIds.has(targetFileId)
    if (isExcluded || isMissingTarget) {
      if (m.id) orphanManifestIds.push(m.id)
      continue
    }
    manifests.push(m)
  }

  const score = (f: RemoteBackupFile): { revision: number; time: number } => ({
    revision: Number(f.appProperties?.dataRevision || 0),
    time: Date.parse(f.createdTime || f.modifiedTime || '') || 0
  })

  manifests.sort((a, b) => {
    const sa = score(a)
    const sb = score(b)
    return sb.revision - sa.revision || sb.time - sa.time
  })

  const latest = manifests[0]
  const deviceIds = Array.from(
    new Set(manifests.map((f) => f.appProperties?.deviceId || '').filter(Boolean))
  )
  const deviceLabels = Array.from(
    new Set(
      manifests
        .map(
          (f) =>
            f.appProperties?.deviceLabel ||
            f.appProperties?.deviceName ||
            f.appProperties?.userName ||
            ''
        )
        .filter(Boolean)
    )
  )

  return {
    latestDataRevision: latest ? score(latest).revision : 0,
    latestBackupId: latest?.appProperties?.backupId || null,
    latestDeviceId: latest?.appProperties?.deviceId || null,
    latestDeviceName:
      latest?.appProperties?.deviceLabel || latest?.appProperties?.deviceName || null,
    latestCreatedAt: latest?.createdTime || latest?.modifiedTime || null,
    latestFileId: latest?.appProperties?.targetFileId || null,
    latestManifestFileId: latest?.id || null,
    latestFileName: latest?.name ? latest.name.replace(/\.json$/i, '.temin') : null,
    latestSha256: latest?.appProperties?.sha256 || null,
    deviceIds,
    deviceLabels,
    deviceCount: deviceIds.length,
    ...(orphanManifestIds.length > 0
      ? { orphanManifestIds, orphanManifestCount: orphanManifestIds.length }
      : {})
  }
}

export type UploadConflictReason = 'REMOTE_NEWER' | 'CONCURRENT_REVISION' | 'REMOTE_UNCERTAIN'

export interface UploadConflictEvaluation {
  conflict: boolean
  uncertain: boolean
  reason: UploadConflictReason | null
  remoteRevision: number
  remoteBackupId: string | null
  remoteDeviceCount: number
  remoteDevices: string[]
  suggestNetworkShare: boolean
  /** Buluttaki en güncel .temin dosyasının Drive kimliği (adopt için) */
  remoteFileId: string | null
  remoteManifestFileId: string | null
  remoteFileName: string | null
  remoteSha256: string | null
}

const NO_CONFLICT: UploadConflictEvaluation = {
  conflict: false,
  uncertain: false,
  reason: null,
  remoteRevision: 0,
  remoteBackupId: null,
  remoteDeviceCount: 0,
  remoteDevices: [],
  suggestNetworkShare: false,
  remoteFileId: null,
  remoteManifestFileId: null,
  remoteFileName: null,
  remoteSha256: null
}

/**
 * Yükleme öncesi çakışma değerlendirmesi (issue #114):
 *
 * - REMOTE_NEWER: Buluttaki en güncel yedek, bu cihazın revizyonundan yeni.
 *   Eski/bekleyen cihazın yeni veriyi ezmesi engellenir.
 * - CONCURRENT_REVISION: Aynı revizyon numarasına rağmen buluttaki en son yedek
 *   farklı bir cihazdan ve bu cihazın bildiği son yedekten farklı. İki cihaz
 *   aynı temel sürümden bağımsız değişiklik yapmış demektir ("son yazan kazanır"
 *   uygulanmaz); Ağ Paylaşımı önerilir.
 * - REMOTE_UNCERTAIN: Bulut manifestleri okunamadı (ağ/API hatası). Emin
 *   olunamayan durumda yükleme durdurulur; yalnızca açık kullanıcı onayı
 *   (allowConflictOverwrite) ile devam edilebilir.
 *
 * Bulutta bu projeye ait yedek yoksa (remoteRevision 0) veya yerel revizyon
 * buluttan yeni ise çakışma yoktur.
 */
export function evaluateUploadConflict(input: {
  remote: RemoteBackupSummary | null
  localRevision: number
  localLastBackupId?: string | null
  localDeviceId?: string | null
}): UploadConflictEvaluation {
  const { remote, localRevision, localLastBackupId, localDeviceId } = input

  if (!remote) {
    return {
      ...NO_CONFLICT,
      conflict: true,
      uncertain: true,
      reason: 'REMOTE_UNCERTAIN'
    }
  }

  if (remote.latestDataRevision > localRevision) {
    return {
      conflict: true,
      uncertain: false,
      reason: 'REMOTE_NEWER',
      remoteRevision: remote.latestDataRevision,
      remoteBackupId: remote.latestBackupId,
      remoteDeviceCount: remote.deviceCount,
      remoteDevices: remote.deviceLabels,
      suggestNetworkShare: remote.deviceCount > 1,
      remoteFileId: remote.latestFileId,
      remoteManifestFileId: remote.latestManifestFileId,
      remoteFileName: remote.latestFileName,
      remoteSha256: remote.latestSha256
    }
  }

  const isConcurrent =
    remote.latestDataRevision === localRevision &&
    Boolean(remote.latestBackupId) &&
    Boolean(localLastBackupId) &&
    remote.latestBackupId !== localLastBackupId &&
    Boolean(remote.latestDeviceId) &&
    Boolean(localDeviceId) &&
    remote.latestDeviceId !== localDeviceId

  if (isConcurrent) {
    return {
      conflict: true,
      uncertain: false,
      reason: 'CONCURRENT_REVISION',
      remoteRevision: remote.latestDataRevision,
      remoteBackupId: remote.latestBackupId,
      remoteDeviceCount: remote.deviceCount,
      remoteDevices: remote.deviceLabels,
      suggestNetworkShare: true,
      remoteFileId: remote.latestFileId,
      remoteManifestFileId: remote.latestManifestFileId,
      remoteFileName: remote.latestFileName,
      remoteSha256: remote.latestSha256
    }
  }

  return {
    ...NO_CONFLICT,
    remoteRevision: remote.latestDataRevision,
    remoteFileId: remote.latestFileId,
    remoteManifestFileId: remote.latestManifestFileId,
    remoteFileName: remote.latestFileName,
    remoteSha256: remote.latestSha256
  }
}

/**
 * Temp çalışma DB'si yerine buluttaki yeni sürümün otomatik alınması (issue #114
 * "önce bulutu al, sonra yükle" modeli) için güvenli koşul:
 *
 * - Bulut yerelden KESİN yeni olmalı (REMOTE_NEWER). Eşzamanlı revizyon/belirsizlikte
 *   ASLA otomatik alınmaz; kullanıcı kararı gerekir.
 * - Yerel temp DB'de kaydedilmemiş kullanıcı değişikliği OLMAMALI
 *   (hasUnsavedChanges === false). Boşta bekleyen eski cihaz, yeni sürümü alıp
 *   temp'ini onunla yeniler; üzerine yazma olmaz.
 * - Yalnızca otomatik akışta (force/allowConflictOverwrite yokken). Elle zorunlu
 *   yükleme mevcut onay akışını korur.
 */
export function shouldAdoptRemoteBackup(input: {
  evaluation: UploadConflictEvaluation
  force?: boolean
  allowConflictOverwrite?: boolean
  hasUnsavedChanges: boolean
}): boolean {
  const { evaluation, force, allowConflictOverwrite, hasUnsavedChanges } = input
  if (!evaluation.conflict || evaluation.reason !== 'REMOTE_NEWER') return false
  if (force || allowConflictOverwrite) return false
  if (hasUnsavedChanges) return false
  return Boolean(evaluation.remoteFileId && evaluation.remoteFileName)
}

/**
 * 401 Unauthorized döndüğünde tek seferlik token yenileme ve yeniden deneme
 * uygular. Yenileme yapılamazsa veya ikinci deneme de 401 dönerse sonucu olduğu
 * gibi döndürür (sonsuz döngü oluşturmaz, fail-closed davranış korunur).
 */
export async function runWithTokenRefresh<T>(params: {
  token: string
  execute: (token: string) => Promise<T>
  isUnauthorized: (result: T) => boolean
  refreshToken?: () => Promise<string | null>
  onTokenRefreshed?: (newToken: string) => void
}): Promise<T> {
  const { token, execute, isUnauthorized, refreshToken, onTokenRefreshed } = params
  const first = await execute(token)
  if (isUnauthorized(first) && refreshToken) {
    const nextToken = await refreshToken()
    if (nextToken) {
      onTokenRefreshed?.(nextToken)
      return execute(nextToken)
    }
  }
  return first
}
