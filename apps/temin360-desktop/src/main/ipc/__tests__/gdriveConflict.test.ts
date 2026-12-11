// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  evaluateUploadConflict,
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
