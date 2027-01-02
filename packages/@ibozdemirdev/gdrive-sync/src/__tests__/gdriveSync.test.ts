import { describe, expect, it, vi } from 'vitest'
import {
  cleanAccessToken,
  cleanSecret,
  evaluateUploadConflict,
  extractProjectRootName,
  formatFileSize,
  isBackupOfProject,
  isSupportedBackup,
  parseBackupFilenameTimestamp,
  runWithTokenRefresh,
  shouldAdoptRemoteBackup,
  sortCloudBackups,
  summarizeRemoteBackups,
  type RemoteBackupFile,
  type RemoteBackupSummary
} from '../index'

const PROJECT_ID = 'proje-1'

function manifestFile(
  overrides: Partial<RemoteBackupFile> & { appProperties: Record<string, string> }
): RemoteBackupFile {
  return {
    id: overrides.id,
    name: overrides.name ?? 'Proje_2026-12-01_10-00.json',
    createdTime: overrides.createdTime ?? '2026-12-01T10:00:00.000Z',
    modifiedTime: overrides.modifiedTime,
    appProperties: { projectId: PROJECT_ID, targetFileId: 'temin-file-1', ...overrides.appProperties }
  }
}

function summary(overrides: Partial<RemoteBackupSummary> = {}): RemoteBackupSummary {
  return {
    latestDataRevision: 3,
    latestBackupId: 'backup-cloud',
    latestDeviceId: 'device-cloud',
    latestDeviceName: 'Ofis PC',
    latestCreatedAt: '2026-12-01T10:00:00.000Z',
    latestFileId: 'temin-file-1',
    latestManifestFileId: 'manifest-file-1',
    latestFileName: 'Proje_2026-12-01_10-00.temin',
    latestSha256: 'abc123',
    deviceIds: ['device-cloud'],
    deviceLabels: ['Ofis PC'],
    deviceCount: 1,
    ...overrides
  }
}

describe('@ibozdemirdev/gdrive-sync', () => {
  it('picks the latest manifest by revision and tracks unique devices', () => {
    const files = [
      manifestFile({ appProperties: { dataRevision: '2', backupId: 'b2', deviceId: 'd1' } }),
      manifestFile({
        name: 'Proje_2026-12-02_10-00.json',
        appProperties: { dataRevision: '5', backupId: 'b5', deviceId: 'd2', deviceLabel: 'Ev PC' }
      })
    ]
    const res = summarizeRemoteBackups(files, PROJECT_ID)
    expect(res.latestDataRevision).toBe(5)
    expect(res.latestBackupId).toBe('b5')
    expect(res.latestDeviceId).toBe('d2')
    expect(res.deviceCount).toBe(2)
    expect(res.latestFileName).toBe('Proje_2026-12-02_10-00.temin')
  })

  it('filters out orphan manifests when requireExistingTarget is true', () => {
    const files: RemoteBackupFile[] = [
      manifestFile({
        id: 'manifest-orphan',
        appProperties: { dataRevision: '20', backupId: 'b-orphan', targetFileId: 'missing-id' }
      }),
      manifestFile({
        id: 'manifest-live',
        appProperties: { dataRevision: '10', backupId: 'b-live', targetFileId: 'live-id' }
      }),
      { id: 'live-id', name: 'Proje_2026-12-01_10-00.temin' }
    ]
    const res = summarizeRemoteBackups(files, PROJECT_ID, { requireExistingTarget: true })
    expect(res.latestDataRevision).toBe(10)
    expect(res.orphanManifestIds).toEqual(['manifest-orphan'])
    expect(res.orphanManifestCount).toBe(1)
  })

  it('detects REMOTE_NEWER, CONCURRENT_REVISION, and REMOTE_UNCERTAIN conflicts', () => {
    expect(
      evaluateUploadConflict({ remote: null, localRevision: 1 }).reason
    ).toBe('REMOTE_UNCERTAIN')

    expect(
      evaluateUploadConflict({
        remote: summary({ latestDataRevision: 7 }),
        localRevision: 5,
        localLastBackupId: 'b-local',
        localDeviceId: 'd-local'
      }).reason
    ).toBe('REMOTE_NEWER')

    const concurrent = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 5, latestBackupId: 'b-cloud', latestDeviceId: 'd-cloud' }),
      localRevision: 5,
      localLastBackupId: 'b-local',
      localDeviceId: 'd-local'
    })
    expect(concurrent.conflict).toBe(true)
    expect(concurrent.reason).toBe('CONCURRENT_REVISION')
    expect(concurrent.suggestNetworkShare).toBe(true)
  })

  it('evaluates shouldAdoptRemoteBackup safely', () => {
    const evaluation = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 7 }),
      localRevision: 5
    })
    expect(shouldAdoptRemoteBackup({ evaluation, hasUnsavedChanges: false })).toBe(true)
    expect(shouldAdoptRemoteBackup({ evaluation, hasUnsavedChanges: true })).toBe(false)
    expect(shouldAdoptRemoteBackup({ evaluation, hasUnsavedChanges: false, force: true })).toBe(false)
  })

  it('retries once on unauthorized with runWithTokenRefresh', async () => {
    const execute = vi
      .fn<(token: string) => Promise<{ status: number }>>()
      .mockResolvedValueOnce({ status: 401 })
      .mockResolvedValueOnce({ status: 200 })
    const refreshToken = vi.fn().mockResolvedValue('fresh-token')
    const onTokenRefreshed = vi.fn()

    const result = await runWithTokenRefresh({
      token: 'stale-token',
      execute,
      isUnauthorized: (res) => res.status === 401,
      refreshToken,
      onTokenRefreshed
    })

    expect(result.status).toBe(200)
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(onTokenRefreshed).toHaveBeenCalledWith('fresh-token')
    expect(execute).toHaveBeenNthCalledWith(2, 'fresh-token')
  })

  it('provides backup filename, token, and sorting helpers', () => {
    expect(cleanSecret(' "abc\n 123" ')).toBe('abc123')
    expect(cleanAccessToken('Bearer tok_123\r\n')).toBe('tok_123')
    expect(isSupportedBackup('backup.temin', ['temin'])).toBe(true)
    expect(isSupportedBackup('notes.txt', ['temin'])).toBe(false)
    expect(formatFileSize(2048)).toBe('2.0 KB')
    expect(extractProjectRootName('Proje_2026-10-19_15-30.temin')).toBe('Proje')
    expect(isBackupOfProject('Proje_2026-10-19_15-30.temin', 'Proje')).toBe(true)
    expect(isBackupOfProject('Proje_ek_2026-10-19_15-30.temin', 'Proje')).toBe(false)
    expect(parseBackupFilenameTimestamp('Proje_2026-10-19_15-30.temin')).not.toBeNull()

    const sorted = sortCloudBackups([
      { id: '1', name: 'Proje_2026-01-01_10-00.temin' },
      { id: '2', name: 'Proje_2026-12-01_10-00.temin' }
    ])
    expect(sorted[0].id).toBe('2')
  })
})
