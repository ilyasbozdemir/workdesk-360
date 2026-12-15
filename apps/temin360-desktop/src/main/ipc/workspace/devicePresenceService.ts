import crypto from 'node:crypto'
import { BrowserWindow, ipcMain } from 'electron'
import { workspaceManager } from '../../database/workspace'
import { getAnonymousDeviceId } from '../../utils/anonymousDevice'
import { getDeviceInfo } from '../../utils/deviceInfo'
import { fetchWithRetry, isNetworkOnline } from '../../utils/networkStatus'
import { getExpressServerStatus } from '../../network/expressServer'
import { getSocketClientStatus } from '../../client'
import { getSocketServer } from '../../server'
import type {
  DevicePresenceRecord,
  MultiDeviceGuidance,
  NetworkSyncRuntimeStatus,
  OrgScopeIdentity
} from '../../../shared/types/devicePresence'
import type { UploadConflictEvaluation } from './gdriveConflict'
import {
  DEFAULT_LEASE_TTL_MS,
  deriveOrgScopeIdentity,
  evaluateMultiDeviceAwareness,
  isValidDevicePresenceRecord
} from './devicePresenceEvaluator'

const APP_SESSION_ID = crypto.randomUUID()
const PRESENCE_MIN_REFRESH_INTERVAL_MS = 60 * 1000 // Gereksiz API çağrısını önler
const PRESENCE_RECORD_TYPE = 'device_presence'

let lastPresenceGuidance: MultiDeviceGuidance | null = null
let lastRefreshAtMs = 0
let cachedPresenceFileId: string | null = null
let cachedPresenceFileKey: string | null = null
let cachedFolderId: string | null = null

function broadcastPresenceUpdate(guidance: MultiDeviceGuidance): void {
  try {
    BrowserWindow.getAllWindows().forEach((win) => {
      if (!win.isDestroyed()) {
        win.webContents.send('workspace:device-presence-updated', guidance)
      }
    })
  } catch {
    // non-fatal
  }
}

export function getCurrentNetworkSyncStatus(): NetworkSyncRuntimeStatus {
  const expressStatus = getExpressServerStatus()
  const socketStatus = getSocketClientStatus()
  const socketServerActive = Boolean(getSocketServer())
  const isActive = expressStatus.running || socketStatus.connected || socketServerActive
  return {
    isActive,
    localServerRunning: expressStatus.running || socketServerActive,
    localIp: expressStatus.ip,
    port: expressStatus.port,
    socketConnected: socketStatus.connected,
    available: isNetworkOnline() || expressStatus.running,
    lastError: socketStatus.lastError
  }
}

function readSettingsMap(): Record<string, string> {
  const db = workspaceManager.getDb()
  if (!db) return {}
  try {
    const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{
      key: string
      value: string
    }>
    const map: Record<string, string> = {}
    for (const r of rows) {
      if (r?.key) map[r.key] = String(r.value ?? '')
    }
    return map
  } catch {
    return {}
  }
}

export function resolveLocalOrgScope(): OrgScopeIdentity {
  const db = workspaceManager.getDb()
  const meta = workspaceManager.getMeta()
  const settings = readSettingsMap()

  let kurumAdi = settings.institutionName || meta?.institution || ''
  let detsisKodu = settings.detsisKodu || ''
  const kurumsalKod = settings.kurumsalKod || ''
  let birimAdi = settings.harcamaBirimAdi || ''
  const harcamaBirimKodu = settings.harcamaBirimKodu || ''

  if (db) {
    try {
      const kurumRow = db
        .prepare(
          'SELECT kurum_adi, detsis_kodu, harcama_birim_adi FROM TANIM_Kurum WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id ASC LIMIT 1'
        )
        .get() as
        | { kurum_adi?: string; detsis_kodu?: string; harcama_birim_adi?: string }
        | undefined
      if (kurumRow) {
        if (!kurumAdi && kurumRow.kurum_adi) kurumAdi = kurumRow.kurum_adi
        if (!detsisKodu && kurumRow.detsis_kodu) detsisKodu = kurumRow.detsis_kodu
        if (!birimAdi && kurumRow.harcama_birim_adi) birimAdi = kurumRow.harcama_birim_adi
      }
    } catch {
      // Eski şemalarda is_deleted olmayabilir; sessizce settings/meta ile devam et
    }
  }

  return deriveOrgScopeIdentity({
    kurumAdi,
    detsisKodu,
    kurumsalKod,
    birimAdi,
    harcamaBirimKodu
  })
}

async function resolveGDriveAccessToken(settings: Record<string, string>): Promise<string | null> {
  const token = String(settings.gdriveAccessToken || '').trim()
  if (token) return token
  return null
}

async function ensurePresenceFolderId(accessToken: string): Promise<string | null> {
  if (cachedFolderId) return cachedFolderId
  try {
    const q = encodeURIComponent(
      "name = 'TEMIN_360_YEDEKLER' and mimeType = 'application/vnd.google-apps.folder' and trashed = false"
    )
    const res = await fetchWithRetry(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&pageSize=1`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      2,
      '[DevicePresence]'
    )
    if (!res.ok) return null
    const data = (await res.json()) as { files?: Array<{ id: string }> }
    if (data.files && data.files.length > 0) {
      cachedFolderId = data.files[0].id
      return cachedFolderId
    }
    return null
  } catch {
    return null
  }
}

async function upsertLocalPresenceRecord(
  accessToken: string,
  folderId: string,
  record: DevicePresenceRecord
): Promise<void> {
  const fileName = `presence_${record.kurumId}_${record.deviceId}.json`
  const fileKey = `${folderId}:${fileName}`
  const bodyJson = JSON.stringify(record)

  let existingId = cachedPresenceFileKey === fileKey ? cachedPresenceFileId : null
  if (!existingId) {
    const q = encodeURIComponent(
      `name = '${fileName}' and '${folderId}' in parents and trashed = false`
    )
    const listRes = await fetchWithRetry(
      `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&pageSize=1`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      2,
      '[DevicePresence]'
    )
    if (listRes.ok) {
      const listJson = (await listRes.json()) as { files?: Array<{ id: string }> }
      existingId = listJson.files?.[0]?.id ?? null
    }
  }

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    ...(existingId ? {} : { parents: [folderId] }),
    appProperties: {
      recordType: PRESENCE_RECORD_TYPE,
      kurumId: record.kurumId,
      birimId: record.birimId,
      deviceId: record.deviceId,
      projectId: record.projectId || ''
    }
  }

  const boundary = 'temin360_presence_' + Date.now()
  const multipartBody =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${bodyJson}\r\n` +
    `--${boundary}--`

  const uploadUrl = existingId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart&fields=id`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id'

  const uploadRes = await fetchWithRetry(
    uploadUrl,
    {
      method: existingId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    },
    2,
    '[DevicePresence]'
  )

  if (uploadRes.ok) {
    const uploaded = (await uploadRes.json()) as { id?: string }
    if (uploaded.id) {
      cachedPresenceFileId = uploaded.id
      cachedPresenceFileKey = fileKey
    }
  }
}

async function fetchSameOrgPresenceRecords(
  accessToken: string,
  folderId: string,
  kurumId: string
): Promise<DevicePresenceRecord[]> {
  const q = encodeURIComponent(
    `'${folderId}' in parents and trashed = false and appProperties has { key='recordType' and value='${PRESENCE_RECORD_TYPE}' } and appProperties has { key='kurumId' and value='${kurumId}' }`
  )
  const listRes = await fetchWithRetry(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&pageSize=30`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    2,
    '[DevicePresence]'
  )
  if (!listRes.ok) return []

  const listJson = (await listRes.json()) as { files?: Array<{ id: string }> }
  const files = listJson.files ?? []
  if (files.length === 0) return []

  const results: DevicePresenceRecord[] = []
  await Promise.all(
    files.map(async (f) => {
      try {
        const dlRes = await fetchWithRetry(
          `https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
          2,
          '[DevicePresence]'
        )
        if (!dlRes.ok) return
        const parsed = await dlRes.json()
        if (isValidDevicePresenceRecord(parsed) && parsed.kurumId === kurumId) {
          results.push(parsed)
        }
      } catch {
        // Bozuk/okunamayan tekil presence kaydı diğerlerini engellemez
      }
    })
  )

  return results
}

function buildLocalPresenceRecord(
  org: OrgScopeIdentity,
  networkSyncActive: boolean,
  closedGracefully = false
): DevicePresenceRecord {
  const meta = workspaceManager.getMeta()
  const settings = readSettingsMap()
  const deviceInfo = getDeviceInfo()
  return {
    schemaVersion: 1,
    kurumId: org.kurumId,
    birimId: org.birimId,
    kurumDisplay: org.kurumDisplay,
    birimDisplay: org.birimDisplay,
    deviceId: getAnonymousDeviceId(),
    deviceName: deviceInfo.hostname || 'Bilinmeyen Bilgisayar',
    sessionId: APP_SESSION_ID,
    projectId: meta?.project_id || null,
    dataRevision: meta?.data_revision ?? 1,
    lastBackupId: meta?.last_backup_id || null,
    lastActiveAt: new Date().toISOString(),
    lastSyncAt: settings.lastGdriveSync || null,
    leaseTtlMs: DEFAULT_LEASE_TTL_MS,
    networkSyncActive,
    ...(closedGracefully ? { closedGracefully: true } : {})
  }
}

export async function refreshDevicePresence(options?: {
  force?: boolean
  remoteConflict?: UploadConflictEvaluation | null
}): Promise<MultiDeviceGuidance> {
  const nowMs = Date.now()
  if (
    !options?.force &&
    !options?.remoteConflict &&
    lastPresenceGuidance &&
    nowMs - lastRefreshAtMs < PRESENCE_MIN_REFRESH_INTERVAL_MS
  ) {
    return lastPresenceGuidance
  }

  const org = resolveLocalOrgScope()
  const meta = workspaceManager.getMeta()
  const deviceId = getAnonymousDeviceId()
  const deviceName = getDeviceInfo().hostname || 'Bu Bilgisayar'
  const networkSyncStatus = getCurrentNetworkSyncStatus()
  const online = isNetworkOnline()

  let remoteRecords: DevicePresenceRecord[] = []

  if (org.isVerified && online) {
    const settings = readSettingsMap()
    const accessToken = await resolveGDriveAccessToken(settings)
    if (accessToken) {
      try {
        const folderId = await ensurePresenceFolderId(accessToken)
        if (folderId) {
          const localRec = buildLocalPresenceRecord(org, networkSyncStatus.isActive, false)
          await upsertLocalPresenceRecord(accessToken, folderId, localRec)
          remoteRecords = await fetchSameOrgPresenceRecords(accessToken, folderId, org.kurumId)
        }
      } catch {
        // Ağ veya token hatası durumunda yerel veriyi koru, hassas bilgi loglama
        console.warn('[DevicePresence] Bulut aktiflik yenilemesi atlandı (bağlantı/yetki).')
      }
    }
  }

  const guidance = evaluateMultiDeviceAwareness({
    localOrg: org,
    localDeviceId: deviceId,
    localDeviceName: deviceName,
    localProjectId: meta?.project_id || null,
    localRevision: meta?.data_revision ?? 1,
    hasLocalUnsavedChanges: workspaceManager.isDirty(),
    remoteRecords,
    remoteConflict: options?.remoteConflict ?? null,
    networkSyncStatus,
    isOnline: online,
    nowMs: Date.now()
  })

  lastPresenceGuidance = guidance
  lastRefreshAtMs = Date.now()
  broadcastPresenceUpdate(guidance)
  return guidance
}

/**
 * Uygulama kapanışında bu cihazın aktiflik kaydını `closedGracefully: true` olarak işaretler.
 * Başarısız olursa (çevrimdışı / beklenmedik kapanma) lease süresi dolduğunda diğer cihazlar
 * bu cihazı önce "Belirsiz" olarak değerlendirir ve asla otomatik veri üzerine yazmaz.
 */
export async function markDevicePresenceOffline(): Promise<void> {
  const org = resolveLocalOrgScope()
  if (!org.isVerified || !isNetworkOnline()) return
  const settings = readSettingsMap()
  const accessToken = await resolveGDriveAccessToken(settings)
  if (!accessToken) return
  try {
    const folderId = await ensurePresenceFolderId(accessToken)
    if (!folderId) return
    const networkSyncStatus = getCurrentNetworkSyncStatus()
    const closingRec = buildLocalPresenceRecord(org, networkSyncStatus.isActive, true)
    await upsertLocalPresenceRecord(accessToken, folderId, closingRec)
  } catch {
    // Kapanışta ağ hatası sessizce geçilir
  }
}

export function getCachedDevicePresence(): MultiDeviceGuidance | null {
  return lastPresenceGuidance
}

export function registerDevicePresenceIpcHandlers(): void {
  ipcMain.handle('workspace:get-device-presence', async () => {
    if (lastPresenceGuidance) {
      return { success: true, guidance: lastPresenceGuidance }
    }
    const guidance = await refreshDevicePresence({ force: false })
    return { success: true, guidance }
  })

  ipcMain.handle(
    'workspace:refresh-device-presence',
    async (_, opts?: { force?: boolean }) => {
      const guidance = await refreshDevicePresence({ force: opts?.force !== false })
      return { success: true, guidance }
    }
  )
}
