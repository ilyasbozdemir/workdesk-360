// Google Drive çoklu cihaz yedekleme çakışma değerlendirmesi (saf mantık).
// Bu modül Electron/IO bağımlılığı içermez; hem main süreç hem testler kullanır.

export interface RemoteBackupFile {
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
  deviceIds: string[]
  deviceLabels: string[]
  deviceCount: number
}

/**
 * Google Drive'daki JSON manifest dosyalarından proje bazlı en güncel yedeği özetler.
 * Çoklu cihaz tespiti için farklı deviceId'leri de döner.
 */
export function summarizeRemoteBackups(
  files: RemoteBackupFile[],
  projectId: string
): RemoteBackupSummary {
  const manifests = (files || []).filter((f) => {
    const props = f.appProperties || {}
    return (
      String(f.name || '').toLowerCase().endsWith('.json') &&
      Boolean(props.targetFileId) &&
      props.projectId === projectId
    )
  })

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
    deviceIds,
    deviceLabels,
    deviceCount: deviceIds.length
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
}

const NO_CONFLICT: UploadConflictEvaluation = {
  conflict: false,
  uncertain: false,
  reason: null,
  remoteRevision: 0,
  remoteBackupId: null,
  remoteDeviceCount: 0,
  remoteDevices: [],
  suggestNetworkShare: false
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
      suggestNetworkShare: remote.deviceCount > 1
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
      suggestNetworkShare: true
    }
  }

  return { ...NO_CONFLICT, remoteRevision: remote.latestDataRevision }
}
