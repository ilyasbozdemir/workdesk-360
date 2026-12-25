// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  evaluateUploadConflict,
  runWithTokenRefresh,
  shouldAdoptRemoteBackup,
  summarizeRemoteBackups,
  type RemoteBackupFile,
  type RemoteBackupSummary
} from '../workspace/gdriveConflict'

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

function summary(overrides: Partial<RemoteBackupSummary>): RemoteBackupSummary {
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

describe('summarizeRemoteBackups', () => {
  it('en güncel manifesti revizyona göre seçer', () => {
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
  })

  it('başka projeye ait veya manifest olmayan dosyaları yok sayar', () => {
    const files = [
      manifestFile({
        appProperties: { projectId: 'baska-proje', dataRevision: '9', backupId: 'b9' }
      }),
      manifestFile({
        name: 'Proje_2026-12-01_10-00.temin',
        appProperties: { dataRevision: '9', backupId: 'b9' }
      })
    ]
    const res = summarizeRemoteBackups(files, PROJECT_ID)
    expect(res.latestDataRevision).toBe(0)
    expect(res.latestBackupId).toBeNull()
  })

  it('en güncel manifestin dosya kimliklerini ve SHA bilgisini özetler', () => {
    const files = [
      manifestFile({
        id: 'manifest-9',
        appProperties: {
          dataRevision: '5',
          backupId: 'b5',
          deviceId: 'd2',
          sha256: 'deadbeef'
        }
      })
    ]
    const res = summarizeRemoteBackups(files, PROJECT_ID)
    expect(res.latestFileId).toBe('temin-file-1')
    expect(res.latestManifestFileId).toBe('manifest-9')
    expect(res.latestFileName).toBe('Proje_2026-12-01_10-00.temin')
    expect(res.latestSha256).toBe('deadbeef')
  })

  it('boş listede sıfır revizyon ve tek cihaz bilgisi döner', () => {
    const res = summarizeRemoteBackups([], PROJECT_ID)
    expect(res.latestDataRevision).toBe(0)
    expect(res.deviceCount).toBe(0)
  })

  it('requireExistingTarget: true iken hedef .temin dosyası olmayan yetim manifestleri eler ve geçerli yedeğe düşer', () => {
    const files: RemoteBackupFile[] = [
      // Yetim manifest (rev 2774) — hedef temin-deleted listede yok
      manifestFile({
        id: 'manifest-orphan',
        name: 'Proje_2026-12-25_12-00.json',
        appProperties: {
          dataRevision: '2774',
          backupId: 'b-orphan',
          deviceId: 'd2',
          targetFileId: 'temin-deleted'
        }
      }),
      // Geçerli manifest (rev 2354) — hedef temin-live listede mevcut
      manifestFile({
        id: 'manifest-live',
        name: 'Proje_2026-12-24_10-00.json',
        appProperties: {
          dataRevision: '2354',
          backupId: 'b-live',
          deviceId: 'd1',
          targetFileId: 'temin-live'
        }
      }),
      {
        id: 'temin-live',
        name: 'Proje_2026-12-24_10-00.temin',
        createdTime: '2026-12-24T10:00:00.000Z'
      }
    ]

    const res = summarizeRemoteBackups(files, PROJECT_ID, { requireExistingTarget: true })
    expect(res.latestDataRevision).toBe(2354)
    expect(res.latestFileId).toBe('temin-live')
    expect(res.orphanManifestCount).toBe(1)
    expect(res.orphanManifestIds).toEqual(['manifest-orphan'])
  })

  it('requireExistingTarget: true iken tüm manifestler yetimse revizyon 0 döner (sahte çakışma üretmez)', () => {
    const files: RemoteBackupFile[] = [
      manifestFile({
        id: 'manifest-orphan-1',
        name: 'Proje_2026-12-25_12-00.json',
        appProperties: {
          dataRevision: '2774',
          backupId: 'b-orphan-1',
          deviceId: 'd1',
          targetFileId: 'temin-gone'
        }
      })
    ]

    const res = summarizeRemoteBackups(files, PROJECT_ID, { requireExistingTarget: true })
    expect(res.latestDataRevision).toBe(0)
    expect(res.latestFileId).toBeNull()
    expect(res.orphanManifestIds).toEqual(['manifest-orphan-1'])
  })

  it('excludeTargetFileIds ile HTTP 404 olduğu doğrulanan yedeği hariç tutup bir önceki geçerli yedeği seçer', () => {
    const files: RemoteBackupFile[] = [
      manifestFile({
        id: 'manifest-404',
        name: 'Proje_2026-12-25_12-00.json',
        appProperties: {
          dataRevision: '2774',
          backupId: 'b-404',
          deviceId: 'd1',
          targetFileId: 'temin-404'
        }
      }),
      manifestFile({
        id: 'manifest-ok',
        name: 'Proje_2026-12-24_10-00.json',
        appProperties: {
          dataRevision: '2354',
          backupId: 'b-ok',
          deviceId: 'd1',
          targetFileId: 'temin-ok'
        }
      })
    ]

    const res = summarizeRemoteBackups(files, PROJECT_ID, {
      excludeTargetFileIds: ['temin-404']
    })
    expect(res.latestDataRevision).toBe(2354)
    expect(res.latestFileId).toBe('temin-ok')
    expect(res.orphanManifestIds).toEqual(['manifest-404'])
  })
})

describe('evaluateUploadConflict (#114)', () => {
  it('bulut yerelden yeniyse REMOTE_NEWER çakışması üretir', () => {
    const res = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 7 }),
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })
    expect(res.conflict).toBe(true)
    expect(res.reason).toBe('REMOTE_NEWER')
    expect(res.remoteRevision).toBe(7)
  })

  it('çoklu cihazda REMOTE_NEWER durumunda Ağ Paylaşımı önerir', () => {
    const res = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 7, deviceCount: 2, deviceIds: ['a', 'b'] }),
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })
    expect(res.suggestNetworkShare).toBe(true)
  })

  it('aynı revizyonda farklı cihazın yedeği varsa CONCURRENT_REVISION üretir', () => {
    const res = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 5 }),
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })
    expect(res.conflict).toBe(true)
    expect(res.reason).toBe('CONCURRENT_REVISION')
    expect(res.suggestNetworkShare).toBe(true)
  })

  it('aynı revizyon ve aynı cihaz ise çakışma üretmez (kendi tekrar yüklemesi)', () => {
    const res = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 5, latestDeviceId: 'device-local' }),
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })
    expect(res.conflict).toBe(false)
    expect(res.reason).toBeNull()
  })

  it('aynı revizyon ve aynı backupId ise çakışma üretmez (güncel bulut)', () => {
    const res = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 5, latestBackupId: 'backup-local' }),
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-cloud'
    })
    expect(res.conflict).toBe(false)
  })

  it('yerel revizyon buluttan yeniyse çakışma üretmez (yerel güncel)', () => {
    const res = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 3 }),
      localRevision: 9,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })
    expect(res.conflict).toBe(false)
    expect(res.remoteRevision).toBe(3)
  })

  it('bulutta yedek yoksa (revizyon 0) ilk yüklemeye izin verir', () => {
    const res = evaluateUploadConflict({
      remote: summary({
        latestDataRevision: 0,
        latestBackupId: null,
        latestDeviceId: null,
        deviceCount: 0,
        deviceIds: [],
        deviceLabels: []
      }),
      localRevision: 1,
      localLastBackupId: null,
      localDeviceId: 'device-local'
    })
    expect(res.conflict).toBe(false)
  })

  it('bulut özeti okunamadıysa REMOTE_UNCERTAIN ile fail-closed davranır', () => {
    const res = evaluateUploadConflict({
      remote: null,
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })
    expect(res.conflict).toBe(true)
    expect(res.uncertain).toBe(true)
    expect(res.reason).toBe('REMOTE_UNCERTAIN')
  })
})

describe('shouldAdoptRemoteBackup (temp DB yerine bulutu al)', () => {
  const newer = () =>
    evaluateUploadConflict({
      remote: summary({ latestDataRevision: 7 }),
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })

  it('bulut yeni + yerel değişiklik yok + otomatik akış ise adopt eder', () => {
    expect(
      shouldAdoptRemoteBackup({ evaluation: newer(), hasUnsavedChanges: false })
    ).toBe(true)
  })

  it('yerel temp değişiklik varsa adopt etmez (kullanıcı işi korunur)', () => {
    expect(
      shouldAdoptRemoteBackup({ evaluation: newer(), hasUnsavedChanges: true })
    ).toBe(false)
  })

  it('elle zorunlu yüklemede (force) adopt etmez, onay akışı korunur', () => {
    expect(
      shouldAdoptRemoteBackup({ evaluation: newer(), force: true, hasUnsavedChanges: false })
    ).toBe(false)
  })

  it('allowConflictOverwrite ile adopt etmez', () => {
    expect(
      shouldAdoptRemoteBackup({
        evaluation: newer(),
        allowConflictOverwrite: true,
        hasUnsavedChanges: false
      })
    ).toBe(false)
  })

  it('eşzamanlı revizyonda adopt etmez (kullanıcı kararı gerekir)', () => {
    const concurrent = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 5 }),
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })
    expect(
      shouldAdoptRemoteBackup({ evaluation: concurrent, hasUnsavedChanges: false })
    ).toBe(false)
  })

  it('belirsizlikte (REMOTE_UNCERTAIN) adopt etmez', () => {
    const uncertain = evaluateUploadConflict({
      remote: null,
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })
    expect(
      shouldAdoptRemoteBackup({ evaluation: uncertain, hasUnsavedChanges: false })
    ).toBe(false)
  })

  it('indirilecek dosya kimliği yoksa adopt etmez', () => {
    const noFile = evaluateUploadConflict({
      remote: summary({ latestDataRevision: 7, latestFileId: null, latestFileName: null }),
      localRevision: 5,
      localLastBackupId: 'backup-local',
      localDeviceId: 'device-local'
    })
    expect(
      shouldAdoptRemoteBackup({ evaluation: noFile, hasUnsavedChanges: false })
    ).toBe(false)
  })
})

describe('runWithTokenRefresh', () => {
  type FakeResponse = { status: number; ok: boolean }

  it('200 OK durumunda refreshToken veya onTokenRefreshed çağırmaz', async () => {
    const execute = vi.fn<(token: string) => Promise<FakeResponse>>().mockResolvedValue({
      status: 200,
      ok: true
    })
    const refreshToken = vi.fn<() => Promise<string | null>>().mockResolvedValue('fresh-token')
    const onTokenRefreshed = vi.fn()

    const result = await runWithTokenRefresh({
      token: 'valid-token',
      execute,
      isUnauthorized: (res) => res.status === 401,
      refreshToken,
      onTokenRefreshed
    })

    expect(result).toEqual({ status: 200, ok: true })
    expect(execute).toHaveBeenCalledTimes(1)
    expect(execute).toHaveBeenCalledWith('valid-token')
    expect(refreshToken).not.toHaveBeenCalled()
    expect(onTokenRefreshed).not.toHaveBeenCalled()
  })

  it('401 durumunda token yeniler, onTokenRefreshed çağırır ve tek kez yeni token ile dener', async () => {
    const execute = vi
      .fn<(token: string) => Promise<FakeResponse>>()
      .mockResolvedValueOnce({ status: 401, ok: false })
      .mockResolvedValueOnce({ status: 200, ok: true })
    const refreshToken = vi.fn<() => Promise<string | null>>().mockResolvedValue('fresh-token')
    const onTokenRefreshed = vi.fn()

    const result = await runWithTokenRefresh({
      token: 'expired-token',
      execute,
      isUnauthorized: (res) => res.status === 401,
      refreshToken,
      onTokenRefreshed
    })

    expect(result).toEqual({ status: 200, ok: true })
    expect(execute).toHaveBeenCalledTimes(2)
    expect(execute).toHaveBeenNthCalledWith(1, 'expired-token')
    expect(execute).toHaveBeenNthCalledWith(2, 'fresh-token')
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(onTokenRefreshed).toHaveBeenCalledWith('fresh-token')
  })

  it('401 sonrası refreshToken null dönerse tekrar denemez ve 401 sonucunu korur', async () => {
    const execute = vi.fn<(token: string) => Promise<FakeResponse>>().mockResolvedValue({
      status: 401,
      ok: false
    })
    const refreshToken = vi.fn<() => Promise<string | null>>().mockResolvedValue(null)
    const onTokenRefreshed = vi.fn()

    const result = await runWithTokenRefresh({
      token: 'expired-token',
      execute,
      isUnauthorized: (res) => res.status === 401,
      refreshToken,
      onTokenRefreshed
    })

    expect(result).toEqual({ status: 401, ok: false })
    expect(execute).toHaveBeenCalledTimes(1)
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(onTokenRefreshed).not.toHaveBeenCalled()
  })

  it('yenilenen token ile de 401 dönerse tek deneme sonunda durur (sonsuz döngü yok)', async () => {
    const execute = vi.fn<(token: string) => Promise<FakeResponse>>().mockResolvedValue({
      status: 401,
      ok: false
    })
    const refreshToken = vi.fn<() => Promise<string | null>>().mockResolvedValue('still-bad-token')
    const onTokenRefreshed = vi.fn()

    const result = await runWithTokenRefresh({
      token: 'expired-token',
      execute,
      isUnauthorized: (res) => res.status === 401,
      refreshToken,
      onTokenRefreshed
    })

    expect(result).toEqual({ status: 401, ok: false })
    expect(execute).toHaveBeenCalledTimes(2)
    expect(refreshToken).toHaveBeenCalledTimes(1)
    expect(onTokenRefreshed).toHaveBeenCalledWith('still-bad-token')
  })
})
