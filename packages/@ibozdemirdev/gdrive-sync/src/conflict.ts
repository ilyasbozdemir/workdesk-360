import type {
  RemoteBackupFile,
  RemoteBackupSummary,
  SummarizeRemoteBackupsOptions,
  UploadConflictEvaluation
} from './types'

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
 * Summarizes the latest remote backup for a project from JSON manifest files on Google Drive.
 * Filters out orphan manifests whose target backup file is missing when `requireExistingTarget` is true.
 */
export function summarizeRemoteBackups(
  files: RemoteBackupFile[],
  projectId: string,
  options?: SummarizeRemoteBackupsOptions
): RemoteBackupSummary {
  const safeFiles = files || []
  const fileExt = options?.fileExtension ?? '.temin'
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
    latestFileName: latest?.name ? latest.name.replace(/\.json$/i, fileExt) : null,
    latestSha256: latest?.appProperties?.sha256 || null,
    deviceIds,
    deviceLabels,
    deviceCount: deviceIds.length,
    ...(orphanManifestIds.length > 0
      ? { orphanManifestIds, orphanManifestCount: orphanManifestIds.length }
      : {})
  }
}

/**
 * Evaluates upload conflicts before pushing a local backup to Google Drive.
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
 * Runs an operation with a single-attempt token refresh on unauthorized responses.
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
