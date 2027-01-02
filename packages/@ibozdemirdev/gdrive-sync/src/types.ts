export interface BackupManifest {
  backupId: string
  projectId: string
  dataRevision: number
  createdAt?: string
  deviceId?: string
  deviceName?: string
  sha256?: string
}

export interface RemoteBackupFile {
  id?: string
  name?: string
  createdTime?: string
  modifiedTime?: string
  appProperties?: Record<string, string>
}

export interface GDriveFile {
  id: string
  name: string
  size?: string
  modifiedTime?: string
  createdTime?: string
  description?: string
  manifest?: BackupManifest | null
  manifestFileId?: string | null
  manifestVerified?: boolean
  isVerified?: boolean
  appProperties?: Record<string, string>
}

export interface RemoteBackupSummary {
  latestDataRevision: number
  latestBackupId: string | null
  latestDeviceId: string | null
  latestDeviceName: string | null
  latestCreatedAt: string | null
  latestFileId: string | null
  latestManifestFileId: string | null
  latestFileName: string | null
  latestSha256: string | null
  deviceIds: string[]
  deviceLabels: string[]
  deviceCount: number
  orphanManifestIds?: string[]
  orphanManifestCount?: number
}

export interface SummarizeRemoteBackupsOptions {
  requireExistingTarget?: boolean
  excludeTargetFileIds?: Iterable<string>
  /** Backup file extension including leading dot (default: ".temin") */
  fileExtension?: string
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
  remoteFileId: string | null
  remoteManifestFileId: string | null
  remoteFileName: string | null
  remoteSha256: string | null
}
