// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LEASE_TTL_MS,
  classifyDevicePresenceState,
  deduplicateSameOrgRecords,
  deriveOrgScopeIdentity,
  evaluateMultiDeviceAwareness
} from '../devicePresenceEvaluator'
import { evaluateUploadConflict, shouldAdoptRemoteBackup } from '../gdriveConflict'
import type {
  DevicePresenceRecord,
  NetworkSyncRuntimeStatus
} from '../../../../shared/types/devicePresence'

const NOW = Date.parse('2026-12-15T10:00:00.000Z')
const isoAgo = (ms: number): string => new Date(NOW - ms).toISOString()

const IDLE_NETWORK: NetworkSyncRuntimeStatus = {
  isActive: false,
  localServerRunning: false,
  localIp: null,
  port: null,
  socketConnected: false,
  available: true,
  lastError: null
}

const ACTIVE_NETWORK: NetworkSyncRuntimeStatus = {
  isActive: true,
  localServerRunning: true,
  localIp: '192.168.1.42',
  port: 4000,
  socketConnected: true,
  available: true,
  lastError: null
}

const FAILED_NETWORK: NetworkSyncRuntimeStatus = {
  isActive: false,
  localServerRunning: false,
  localIp: null,
  port: null,
  socketConnected: false,
  available: false,
  lastError: 'ECONNREFUSED 192.168.1.50:4000'
}

const ORG_X_UNIT_Y = deriveOrgScopeIdentity({
  kurumAdi: 'Örnek Belediye Başkanlığı',
  detsisKodu: '96904102',
  birimAdi: 'Destek Hizmetleri Müdürlüğü'
})

const ORG_X_UNIT_Z = deriveOrgScopeIdentity({
  kurumAdi: 'Örnek Belediye Başkanlığı',
  detsisKodu: '96904102',
  birimAdi: 'Fen İşleri Müdürlüğü'
})

const ORG_OTHER = deriveOrgScopeIdentity({
  kurumAdi: 'Farklı Kurum Müdürlüğü',
  detsisKodu: '11112222',
  birimAdi: 'Destek Hizmetleri Müdürlüğü'
})

function makeRecord(overrides: Partial<DevicePresenceRecord> = {}): DevicePresenceRecord {
  return {
    schemaVersion: 1,
    kurumId: ORG_X_UNIT_Y.kurumId,
    birimId: ORG_X_UNIT_Y.birimId,
    kurumDisplay: ORG_X_UNIT_Y.kurumDisplay,
    birimDisplay: ORG_X_UNIT_Y.birimDisplay,
    deviceId: 'dev-a',
    deviceName: 'Bilgisayar A',
    sessionId: 'sess-1',
    projectId: 'proj-1',
    dataRevision: 5,
    lastBackupId: 'bak-5',
    lastActiveAt: isoAgo(30_000),
    lastSyncAt: isoAgo(60_000),
    leaseTtlMs: DEFAULT_LEASE_TTL_MS,
    networkSyncActive: false,
    ...overrides
  }
}

describe('TEMİN 360 — Çoklu Cihaz Algılama, Kurum/Birim Farkındalığı & Güvenli Çalışma Yönlendirmesi', () => {
  it('1. Tek cihaz, tek kurum/birim -> uyarı üretmez (NONE)', () => {
    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: false,
      remoteRecords: [makeRecord({ deviceId: 'dev-a' })],
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('NONE')
    expect(res.devices).toHaveLength(1)
    expect(res.devices[0].isCurrentDevice).toBe(true)
    expect(res.devices[0].state).toBe('active')
  })

  it('2. Aynı kurum/birimde iki farklı cihaz (farklı dosya) -> Senaryo A uyarısı ve Ağ Paylaşımı önerisi', () => {
    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: false,
      remoteRecords: [
        makeRecord({ deviceId: 'dev-a', projectId: 'proj-1' }),
        makeRecord({ deviceId: 'dev-b', deviceName: 'Bilgisayar B', projectId: 'proj-2' })
      ],
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('SAME_UNIT_OTHER_DEVICE')
    expect(res.message).toContain('Aynı kurum/birim üzerinde farklı bir cihazdan da çalışma yapıldığı tespit edildi')
    expect(res.suggestNetworkShare).toBe(true)
    expect(res.devices).toHaveLength(2)
  })

  it('3. Aynı kurumda farklı birimler -> SAME_UNIT uyarısı üretmez', () => {
    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: false,
      remoteRecords: [
        makeRecord({ deviceId: 'dev-a', projectId: 'proj-1' }),
        makeRecord({
          deviceId: 'dev-b',
          deviceName: 'Bilgisayar B',
          birimId: ORG_X_UNIT_Z.birimId,
          birimDisplay: ORG_X_UNIT_Z.birimDisplay,
          projectId: 'proj-2'
        })
      ],
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('NONE')
    expect(res.devices).toHaveLength(2)
    expect(res.devices.find((d) => d.deviceId === 'dev-b')?.isSameUnit).toBe(false)
  })

  it('4. Farklı kurumlarda cihazlar -> kesinlikle dışlanır ve görünürlük listesine girmez', () => {
    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: false,
      remoteRecords: [
        makeRecord({ deviceId: 'dev-a' }),
        makeRecord({
          deviceId: 'dev-other-org',
          deviceName: 'Başka Kurum PC',
          kurumId: ORG_OTHER.kurumId,
          birimId: ORG_OTHER.birimId,
          kurumDisplay: ORG_OTHER.kurumDisplay,
          projectId: 'proj-1'
        })
      ],
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('NONE')
    expect(res.devices.map((d) => d.deviceId)).toEqual(['dev-a'])
  })

  it('5. Doğrulanmamış kurum kimliğinde cihazlar arasında ilişki kurulmaz (Kural #10)', () => {
    const unverified = deriveOrgScopeIdentity({ kurumAdi: 'Kurum Adı', birimAdi: '' })
    expect(unverified.isVerified).toBe(false)

    const res = evaluateMultiDeviceAwareness({
      localOrg: unverified,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 1,
      hasLocalUnsavedChanges: false,
      remoteRecords: [makeRecord({ deviceId: 'dev-b' })],
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('NONE')
    expect(res.devices).toEqual([])
  })

  it('6. Aynı dosyanın iki cihazda açık olması -> Senaryo B uyarısı', () => {
    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: false,
      remoteRecords: [
        makeRecord({ deviceId: 'dev-a', projectId: 'proj-1' }),
        makeRecord({ deviceId: 'dev-b', deviceName: 'Bilgisayar B', projectId: 'proj-1' })
      ],
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('SAME_FILE_OTHER_DEVICE')
    expect(res.message).toContain('Bu çalışma dosyası başka bir cihazda da açık')
    expect(res.suggestNetworkShare).toBe(true)
  })

  it('7. Bir cihazda değişiklik + bulutta daha yeni revizyon -> otomatik ezme yok, yerel değişiklik korunur', () => {
    const conflict = evaluateUploadConflict({
      localRevision: 5,
      localLastBackupId: 'bak-5',
      localDeviceId: 'dev-a',
      remote: {
        latestDataRevision: 7,
        latestBackupId: 'bak-7',
        latestDeviceId: 'dev-b',
        latestDeviceName: 'Bilgisayar B',
        latestCreatedAt: isoAgo(15_000),
        latestFileId: 'drive-7',
        latestManifestFileId: 'm-7',
        latestFileName: 'dosya_v7.temin',
        latestSha256: 'abc',
        deviceIds: ['dev-b'],
        deviceLabels: ['Bilgisayar B'],
        deviceCount: 1
      }
    })

    expect(
      shouldAdoptRemoteBackup({
        evaluation: conflict,
        force: false,
        allowConflictOverwrite: false,
        hasUnsavedChanges: true
      })
    ).toBe(false)

    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: true,
      remoteRecords: [makeRecord({ deviceId: 'dev-b', dataRevision: 7 })],
      remoteConflict: conflict,
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('REMOTE_NEWER_REVISION')
    expect(res.canSafeAdopt).toBe(false)
    expect(res.preserveLocalChanges).toBe(true)
  })

  it('8. İki cihazın eşzamanlı değişiklik yapması -> CONCURRENT_REVISION + Ağ Paylaşımı önerisi', () => {
    const conflict = evaluateUploadConflict({
      localRevision: 5,
      localLastBackupId: 'bak-5-a',
      localDeviceId: 'dev-a',
      remote: {
        latestDataRevision: 5,
        latestBackupId: 'bak-5-b',
        latestDeviceId: 'dev-b',
        latestDeviceName: 'Bilgisayar B',
        latestCreatedAt: isoAgo(10_000),
        latestFileId: 'drive-5b',
        latestManifestFileId: 'm-5b',
        latestFileName: 'dosya_v5b.temin',
        latestSha256: 'def',
        deviceIds: ['dev-b'],
        deviceLabels: ['Bilgisayar B'],
        deviceCount: 1
      }
    })

    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: true,
      remoteRecords: [makeRecord({ deviceId: 'dev-b', dataRevision: 5 })],
      remoteConflict: conflict,
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('CONCURRENT_REVISION')
    expect(res.canSafeAdopt).toBe(false)
    expect(res.preserveLocalChanges).toBe(true)
    expect(res.suggestNetworkShare).toBe(true)
  })

  it('9. İnternet kesilmesi / belirsiz bulut durumu -> yerel değişiklikler korunur, otomatik üzerine yazma yok', () => {
    const conflict = evaluateUploadConflict({
      localRevision: 5,
      localLastBackupId: 'bak-5',
      localDeviceId: 'dev-a',
      remote: null
    })

    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: true,
      remoteRecords: [],
      remoteConflict: conflict,
      networkSyncStatus: IDLE_NETWORK,
      isOnline: false,
      nowMs: NOW
    })

    expect(res.scenario).toBe('REMOTE_UNCERTAIN')
    expect(res.preserveLocalChanges).toBe(true)
    expect(res.canSafeAdopt).toBe(false)
    expect(res.devices[0].state).toBe('offline')
  })

  it('10 & 11. Beklenmedik kapanma ve heartbeat süresinin dolması -> Belirsiz (uncertain) durum, kesin kapandı varsayılmaz', () => {
    // 5 dk önce son heartbeat (lease 3 dk doldu ama 20 dk uncertain eşiği içinde)
    const crashedRec = makeRecord({
      deviceId: 'dev-b',
      lastActiveAt: isoAgo(5 * 60 * 1000),
      closedGracefully: false
    })
    expect(classifyDevicePresenceState(crashedRec, NOW)).toBe('uncertain')

    // Aynı dosya belirsiz durumdaki cihazda açıksa hâlâ Senaryo B uyarısı verilir
    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: false,
      remoteRecords: [makeRecord({ deviceId: 'dev-a' }), crashedRec],
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })
    expect(res.scenario).toBe('SAME_FILE_OTHER_DEVICE')
    expect(res.devices.find((d) => d.deviceId === 'dev-b')?.state).toBe('uncertain')

    // Zarif kapanma (closedGracefully = true) -> offline
    const gracefulRec = makeRecord({ deviceId: 'dev-c', closedGracefully: true })
    expect(classifyDevicePresenceState(gracefulRec, NOW)).toBe('offline')

    // 30 dk eski -> offline
    const staleRec = makeRecord({ deviceId: 'dev-d', lastActiveAt: isoAgo(30 * 60 * 1000) })
    expect(classifyDevicePresenceState(staleRec, NOW)).toBe('offline')
  })

  it('12. Cihazın yeniden çevrimiçi olması -> tekrar active durumuna geçer', () => {
    const recoveredRec = makeRecord({
      deviceId: 'dev-b',
      lastActiveAt: isoAgo(10_000),
      closedGracefully: false
    })
    expect(classifyDevicePresenceState(recoveredRec, NOW)).toBe('active')
  })

  it('13. Bulutta daha yeni revizyon + yerelde değişiklik yok -> güvenli adopt önerilir', () => {
    const conflict = evaluateUploadConflict({
      localRevision: 5,
      localLastBackupId: 'bak-5',
      localDeviceId: 'dev-a',
      remote: {
        latestDataRevision: 6,
        latestBackupId: 'bak-6',
        latestDeviceId: 'dev-b',
        latestDeviceName: 'Bilgisayar B',
        latestCreatedAt: isoAgo(20_000),
        latestFileId: 'drive-6',
        latestManifestFileId: 'm-6',
        latestFileName: 'dosya_v6.temin',
        latestSha256: 'ghi',
        deviceIds: ['dev-b'],
        deviceLabels: ['Bilgisayar B'],
        deviceCount: 1
      }
    })

    expect(
      shouldAdoptRemoteBackup({
        evaluation: conflict,
        force: false,
        allowConflictOverwrite: false,
        hasUnsavedChanges: false
      })
    ).toBe(true)

    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: false,
      remoteRecords: [makeRecord({ deviceId: 'dev-b', dataRevision: 6 })],
      remoteConflict: conflict,
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('REMOTE_NEWER_REVISION')
    expect(res.canSafeAdopt).toBe(true)
    expect(res.severity).toBe('info')
  })

  it('14. Ağ Paylaşımı zaten aktifse Senaryo D döner ve gereksiz yönlendirme yapılmaz', () => {
    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: false,
      remoteRecords: [
        makeRecord({ deviceId: 'dev-a', networkSyncActive: true }),
        makeRecord({ deviceId: 'dev-b', networkSyncActive: true })
      ],
      networkSyncStatus: ACTIVE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.scenario).toBe('NETWORK_SYNC_ACTIVE')
    expect(res.suggestNetworkShare).toBe(false)
  })

  it('15. Ağ Paylaşımı bağlantısı başarısızsa kullanıcıya alternatif açıklama sunulur', () => {
    const res = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 5,
      hasLocalUnsavedChanges: false,
      remoteRecords: [makeRecord({ deviceId: 'dev-a' }), makeRecord({ deviceId: 'dev-b' })],
      networkSyncStatus: FAILED_NETWORK,
      isOnline: true,
      nowMs: NOW
    })

    expect(res.networkAlternativeNote).toContain('ECONNREFUSED')
    expect(res.networkAlternativeNote).toContain('farklı ağlardaysa')
  })

  it('16, 17, 18 & 19. Aynı cihazın birden fazla oturumu, geç gelen eski heartbeat ve eşzamanlı aktiflik kaydı doğru tekilleştirilir', () => {
    const deduped = deduplicateSameOrgRecords(
      [
        // Aynı cihazda 2 oturum + geç gelen eski heartbeat
        makeRecord({ deviceId: 'dev-a', sessionId: 'sess-old', lastActiveAt: isoAgo(120_000), dataRevision: 4 }),
        makeRecord({ deviceId: 'dev-a', sessionId: 'sess-new', lastActiveAt: isoAgo(5_000), dataRevision: 6 }),
        // Eşzamanlı ikinci cihaz kaydı (ayrı deviceId)
        makeRecord({ deviceId: 'dev-b', sessionId: 'sess-b1', lastActiveAt: isoAgo(5_000), dataRevision: 5 })
      ],
      ORG_X_UNIT_Y
    )

    expect(deduped).toHaveLength(2)
    const devA = deduped.find((d) => d.deviceId === 'dev-a')
    expect(devA?.sessionId).toBe('sess-new')
    expect(devA?.dataRevision).toBe(6)

    // Tek cihazın 2 oturumu asla farklı cihaz uyarısı üretmez
    const singleDeviceMultiSession = evaluateMultiDeviceAwareness({
      localOrg: ORG_X_UNIT_Y,
      localDeviceId: 'dev-a',
      localDeviceName: 'Bilgisayar A',
      localProjectId: 'proj-1',
      localRevision: 6,
      hasLocalUnsavedChanges: false,
      remoteRecords: [
        makeRecord({ deviceId: 'dev-a', sessionId: 'sess-1', lastActiveAt: isoAgo(10_000) }),
        makeRecord({ deviceId: 'dev-a', sessionId: 'sess-2', lastActiveAt: isoAgo(20_000) })
      ],
      networkSyncStatus: IDLE_NETWORK,
      isOnline: true,
      nowMs: NOW
    })
    expect(singleDeviceMultiSession.scenario).toBe('NONE')
    expect(singleDeviceMultiSession.devices).toHaveLength(1)
  })
})
