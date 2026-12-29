import { ipcMain, app, BrowserWindow } from 'electron'
import { basename, join, dirname, extname } from 'path'
import { homedir, tmpdir } from 'os'
import fs from 'fs'
import crypto from 'crypto'
import AdmZip from 'adm-zip'
import Database from 'better-sqlite3'
import { workspaceManager } from '../../database/workspace'
import { atomicReplaceWorkspaceFile } from '../../database/workspace/DtmWorkspace'
import {
  buildProjectKey,
  computeFileSha256,
  gdriveSyncStore
} from '../../database/gdriveSyncDb'
import { localSecretVault } from '../../security/localSecretVault'
import { allExtensions, defaultFormat } from '../../config/fileFormats'
import { getDeviceInfo } from '../../utils/deviceInfo'
import { getAnonymousDeviceId } from '../../utils/anonymousDevice'
import { fetchWithRetry, isNetworkOnline, isOfflineError } from '../../utils/networkStatus'
import { isBackupManifest, type BackupManifest } from '../../../shared/types/backupManifest'
import {
  evaluateUploadConflict,
  runWithTokenRefresh,
  shouldAdoptRemoteBackup,
  summarizeRemoteBackups,
  type RemoteBackupFile,
  type RemoteBackupSummary
} from './gdriveConflict'
import { registerDevicePresenceIpcHandlers } from './devicePresenceService'

export {
  summarizeRemoteBackups,
  evaluateUploadConflict,
  shouldAdoptRemoteBackup
} from './gdriveConflict'
export type { RemoteBackupFile, RemoteBackupSummary } from './gdriveConflict'

interface RemoteBackupListing {
  files: RemoteBackupFile[]
  complete: boolean
  summary: RemoteBackupSummary
}

/**
 * Buluttaki klasör dosya listesini ve manifest özetini okur. Ağ/API hatasında
 * `null` döner; çağıran taraf bu belirsizliği `evaluateUploadConflict` ile
 * REMOTE_UNCERTAIN çakışması olarak ele alır (fail-closed: emin olunamazsa
 * otomatik yükleme durdurulur).
 *
 * Tüm sayfalar eksiksiz okunduysa `requireExistingTarget: true` ile hedef
 * `.temin` dosyası silinmiş yetim `.json` manifestler elenir.
 */
async function fetchRemoteBackupListing(
  token: string,
  folderId: string,
  projectId: string,
  options?: {
    refreshToken?: () => Promise<string | null>
    onTokenRefreshed?: (newToken: string) => void
    excludeTargetFileIds?: Iterable<string>
  }
): Promise<RemoteBackupListing | null> {
  try {
    let activeToken = token
    const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`)
    const fields = encodeURIComponent(
      'nextPageToken,files(id,name,createdTime,modifiedTime,appProperties)'
    )
    const files: RemoteBackupFile[] = []
    let pageToken: string | undefined = undefined
    const maxPages = 5
    let page = 0

    do {
      page++
      const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
      const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&pageSize=200&orderBy=createdTime desc${pageParam}`
      const res = await runWithTokenRefresh({
        token: activeToken,
        execute: (tok) => fetchWithRetry(url, { headers: { Authorization: `Bearer ${tok}` } }),
        isUnauthorized: (response) => response.status === 401,
        refreshToken: options?.refreshToken,
        onTokenRefreshed: (newToken) => {
          activeToken = newToken
          options?.onTokenRefreshed?.(newToken)
        }
      })
      if (!res.ok) {
        console.warn('[Google Drive] Uzak manifest listesi okunamadı:', res.status)
        return null
      }
      const data = (await res.json()) as {
        nextPageToken?: string
        files?: RemoteBackupFile[]
      }
      if (Array.isArray(data.files)) {
        files.push(...data.files)
      }
      pageToken = data.nextPageToken
    } while (pageToken && page < maxPages)

    const complete = !pageToken
    const summary = summarizeRemoteBackups(files, projectId, {
      requireExistingTarget: complete,
      excludeTargetFileIds: options?.excludeTargetFileIds
    })

    if (summary.orphanManifestCount && summary.orphanManifestCount > 0) {
      console.warn(
        `[Google Drive] ${summary.orphanManifestCount} yetim manifest (.temin dosyası Drive'da yok) çakışma hesabından hariç tutuldu.`
      )
    }

    return { files, complete, summary }
  } catch (err) {
    console.warn('[Google Drive] Uzak manifest özeti alınamadı:', err)
    return null
  }
}

async function fetchRemoteBackupSummary(
  token: string,
  folderId: string,
  projectId: string,
  options?: {
    refreshToken?: () => Promise<string | null>
    onTokenRefreshed?: (newToken: string) => void
    excludeTargetFileIds?: Iterable<string>
  }
): Promise<RemoteBackupSummary | null> {
  const listing = await fetchRemoteBackupListing(token, folderId, projectId, options)
  return listing ? listing.summary : null
}

/**
 * Hedef `.temin` dosyasının Drive'da gerçekten silinmiş veya çöp kutusunda
 * olup olmadığını metadata sorgusu ile doğrular. Ağ/5xx hatasında `false` döner
 * (fail-closed: emin olunamayan dosyayı yetim saymaz).
 */
async function isRemoteFileConfirmedMissing(
  token: string,
  fileId: string,
  options?: {
    refreshToken?: () => Promise<string | null>
    onTokenRefreshed?: (newToken: string) => void
  }
): Promise<boolean> {
  try {
    const res = await runWithTokenRefresh({
      token,
      execute: (tok) =>
        fetchWithRetry(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,trashed`,
          { headers: { Authorization: `Bearer ${tok}` } }
        ),
      isUnauthorized: (response) => response.status === 401,
      refreshToken: options?.refreshToken,
      onTokenRefreshed: options?.onTokenRefreshed
    })
    if (res.status === 404) return true
    if (res.ok) {
      const meta = (await res.json()) as { id?: string; trashed?: boolean }
      return meta.trashed === true
    }
    return false
  } catch {
    return false
  }
}

async function cleanupOrphanManifestBestEffort(
  token: string,
  manifestFileId: string | null | undefined,
  reason: string
): Promise<void> {
  if (!manifestFileId) return
  try {
    const res = await fetchWithRetry(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(manifestFileId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      }
    )
    if (res.ok || res.status === 404) {
      console.log(
        `[Google Drive] Yetim manifest temizlendi (${manifestFileId}): ${reason}`
      )
    }
  } catch {
    // Best-effort cleanup
  }
}

let inflightRefreshPromise: Promise<string | null> | null = null

function readGdriveSecret(
  db: any,
  key: 'gdriveAccessToken' | 'gdriveRefreshToken' | 'gdriveClientId' | 'gdriveClientSecret'
): string {
  const vaultVal = localSecretVault.getSecret(key)
  if (vaultVal && vaultVal.trim()) return vaultVal.trim()

  // Eski SQLite settings kaydı varsa otomatik olarak LocalSecretVault'a taşı ve SQLite'tan sil
  try {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
      | { value?: string }
      | undefined
    const legacyVal = row?.value?.trim()
    if (legacyVal) {
      localSecretVault.setSecret(key, legacyVal)
      try {
        db.prepare('DELETE FROM settings WHERE key = ?').run(key)
      } catch {
        // read-only db fallback
      }
      return legacyVal
    }
  } catch {
    // ignore
  }
  return ''
}

function saveGdriveSecret(
  db: any,
  key: 'gdriveAccessToken' | 'gdriveRefreshToken' | 'gdriveClientId' | 'gdriveClientSecret',
  value: string
): void {
  const clean = String(value ?? '').trim()
  localSecretVault.setSecret(key, clean)
  if (clean) {
    try {
      gdriveSyncStore.deleteConfig('disconnected_at')
    } catch {
      // ignore sync store error
    }
  }
  try {
    db.prepare('DELETE FROM settings WHERE key = ?').run(key)
  } catch {
    // read-only db fallback
  }
}

function maskGdriveValue(val?: string | null): string {
  const v = String(val ?? '').trim()
  if (!v) return '(yok)'
  if (v.length <= 10) return `*** (len=${v.length})`
  return `${v.slice(0, 6)}...${v.slice(-4)} (len=${v.length})`
}

// Shared Google Drive Token Refresh Helper (LocalSecretVault + settings'ten dinamik okunur)
async function tryRefreshToken(db: any): Promise<string | null> {
  if (!isNetworkOnline()) return null
  if (inflightRefreshPromise) return inflightRefreshPromise

  inflightRefreshPromise = (async () => {
    try {
      const refreshToken = readGdriveSecret(db, 'gdriveRefreshToken')
      const clientId = readGdriveSecret(db, 'gdriveClientId')
      const clientSecret = readGdriveSecret(db, 'gdriveClientSecret')

      console.log('[Google Drive] Token yenileme kontrolü:', {
        source: 'localSecretVault',
        clientId: maskGdriveValue(clientId),
        clientSecret: maskGdriveValue(clientSecret),
        refreshToken: maskGdriveValue(refreshToken)
      })

      if (!refreshToken) return null

      if (!clientId || !clientSecret) {
        console.warn(
          '[Google Drive] gdriveClientId veya gdriveClientSecret ayarlanmamış. Token otomatik yenilenemiyor.'
        )
        return null
      }

      const cleanRefresh = String(refreshToken)
        .trim()
        .replace(/^["']|["']$/g, '')
        .replace(/[\r\n\s]+/g, '')

      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: cleanRefresh,
          grant_type: 'refresh_token'
        }).toString()
      })

      if (res.ok) {
        const data = (await res.json()) as { access_token?: string }
        if (data.access_token) {
          saveGdriveSecret(db, 'gdriveAccessToken', data.access_token)
          console.log(
            '[Google Drive] Access token otomatik yenilendi ve kasaya kaydedildi:',
            maskGdriveValue(data.access_token)
          )
          return data.access_token
        }
      } else {
        const errText = await res.text()
        console.warn('[Google Drive] Refresh token isteği başarısız:', res.status, errText)
      }
    } catch (err) {
      if (isOfflineError(err)) {
        console.warn('[Google Drive] Çevrimdışı olduğu için token yenilenemedi.')
      } else {
        console.error('[Google Drive] Token yenileme hatası:', err)
      }
    }
    return null
  })().finally(() => {
    inflightRefreshPromise = null
  })

  return inflightRefreshPromise
}

async function pruneOldBackups(
  token: string,
  folderId: string,
  projectRoot?: string,
  maxVersions = 7
): Promise<void> {
  try {
    const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`)
    const res = await fetchWithRetry(
      `https://www.googleapis.com/drive/v3/files?q=${query}&pageSize=200&fields=nextPageToken,files(id,name,modifiedTime,createdTime,appProperties)&orderBy=modifiedTime%20desc`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    )
    if (res.ok) {
      const data = (await res.json()) as {
        nextPageToken?: string
        files?: Array<{
          id: string
          name: string
          appProperties?: Record<string, string>
        }>
      }
      const allFiles = data.files || []
      const liveTeminIds = new Set(
        allFiles.filter((f) => f.name?.toLowerCase().endsWith('.temin')).map((f) => f.id)
      )
      let teminFiles = allFiles.filter((f) => f.name?.toLowerCase().endsWith('.temin'))

      if (projectRoot) {
        const cleanRoot = projectRoot.trim().toLowerCase()
        const escaped = cleanRoot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        try {
          const pattern = new RegExp(
            `^${escaped}(?:(?:[-_.](?:\\d{4}[-_.]\\d{2}[-_.]\\d{2}(?:[-_.T]\\d{2}[-_.]\\d{2}(?:[-_.]\\d{2})?)?)|_surum\\s*#?\\d+)?\\.temin$`,
            'i'
          )
          teminFiles = teminFiles.filter((f) => pattern.test(f.name.trim().toLowerCase()))
        } catch {
          teminFiles = teminFiles.filter((f) => f.name.trim().toLowerCase().startsWith(cleanRoot))
        }
      }

      const deletedTeminIds = new Set<string>()
      if (teminFiles.length > maxVersions) {
        const toDeleteTemin = teminFiles.slice(maxVersions)
        for (const file of toDeleteTemin) {
          // .temin dosyasını sil
          const delRes = await fetchWithRetry(`https://www.googleapis.com/drive/v3/files/${file.id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` }
          }).catch((e) => {
            console.error(e)
            return null
          })
          if (delRes && (delRes.ok || delRes.status === 404)) {
            deletedTeminIds.add(file.id)
          }

          // Eşleşen .json manifest dosyalarını hem targetFileId hem dosya adına göre sil
          const matchingJsonName = file.name.replace(/\.temin$/i, '.json').toLowerCase()
          const matchingJsons = allFiles.filter((jf) => {
            if (!jf.name?.toLowerCase().endsWith('.json')) return false
            return (
              jf.appProperties?.targetFileId === file.id ||
              jf.name.trim().toLowerCase() === matchingJsonName
            )
          })
          for (const matchingJson of matchingJsons) {
            await fetchWithRetry(
              `https://www.googleapis.com/drive/v3/files/${matchingJson.id}`,
              {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` }
              }
            ).catch(console.error)
          }

          // Otomatik budamada da yalnızca harici senkron metadata'sını temizle (yerel iş verisine dokunma)
          try {
            gdriveSyncStore.clearDeletedFileFromProjectState(file.id)
            gdriveSyncStore.markFileDismissed({
              gdriveFileId: file.id,
              fileName: file.name,
              reason: 'deleted'
            })
          } catch {
            /* best-effort sync metadata cleanup */
          }
        }
      }

      // Tam klasör listesi alındıysa hedef .temin dosyası artık bulunmayan yetim .json manifestleri temizle
      if (!data.nextPageToken) {
        const remainingLiveIds = new Set(
          Array.from(liveTeminIds).filter((id) => !deletedTeminIds.has(id))
        )
        const orphanJsons = allFiles.filter((jf) => {
          if (!jf.name?.toLowerCase().endsWith('.json')) return false
          const targetId = jf.appProperties?.targetFileId
          if (!targetId) return false
          if (remainingLiveIds.has(targetId)) return false
          if (projectRoot) {
            const cleanRoot = projectRoot.trim().toLowerCase()
            if (!jf.name.trim().toLowerCase().startsWith(cleanRoot)) return false
          }
          return true
        })
        for (const orphan of orphanJsons) {
          await cleanupOrphanManifestBestEffort(
            token,
            orphan.id,
            `hedef .temin dosyası bulunamadı (${orphan.appProperties?.targetFileId})`
          )
        }
      }
    }
  } catch (err) {
    console.error('Google Drive backup pruning error:', err)
  }
}

function broadcastGdriveStatus(payload: {
  status: 'uploading' | 'synced' | 'skipped' | 'error' | 'conflict'
  message?: string
  error?: string
  fileId?: string
  fileName?: string
  reason?: string | null
  localRevision?: number
  remoteRevision?: number
  remoteDevices?: string[]
  suggestNetworkShare?: boolean
}): void {
  try {
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) {
        win.webContents.send('workspace:gdrive-status', payload)
      }
    }
  } catch {}
}

let cachedAppFolderId: string | null = null

async function getOrCreateAppFolder(token: string): Promise<string> {
  if (cachedAppFolderId) {
    return cachedAppFolderId
  }

  const folderName = 'TEMIN_360_YEDEKLER'
  const query = encodeURIComponent(
    `mimeType = 'application/vnd.google-apps.folder' and (name = 'TEMIN_360_YEDEKLER' or name = 'TEMIN_360_YEDEKLERİ') and trashed = false`
  )

  // 1. Klasörü ara (Geçici 500 hatalarına karşı retry yetenekli)
  const searchRes = await fetchWithRetry(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${token}` } }
  )

  if (searchRes.status === 401) {
    cachedAppFolderId = null
    throw new Error(
      'GDRIVE_TOKEN_EXPIRED: Google Drive erişim jetonu (access token) süresi dolmuş veya geçersiz. ' +
        'Lütfen Google OAuth Playground (developers.google.com/oauthplayground) adresinden yeni bir access_token alıp ' +
        "Ayarlar > Google Drive bölümünden güncelleyin. OAuth token'ları yaklaşık 1 saat geçerlidir."
    )
  }

  if (searchRes.ok) {
    const data = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> }
    if (data.files && data.files.length > 0) {
      cachedAppFolderId = data.files[0].id
      console.log(`[Google Drive] ${data.files[0].name} klasörü bağlandı:`, cachedAppFolderId)
      return cachedAppFolderId
    }
  } else {
    const errText = await searchRes.text()
    throw new Error(`Google Drive klasör arama hatası (${searchRes.status}): ${errText}`)
  }

  // 2. Klasör bulunamadıysa oluştur
  console.log(`[Google Drive] ${folderName} bulunamadı, oluşturuluyor...`)
  const createRes = await fetchWithRetry('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      description: 'TEMİN 360 Doğrudan Temin Çalışma Alanı Bulut Yedekleri'
    })
  })

  if (createRes.status === 401) {
    throw new Error(
      'GDRIVE_TOKEN_EXPIRED: Google Drive erişim jetonu (access token) süresi dolmuş veya geçersiz. ' +
        'Lütfen Google OAuth Playground adresinden yeni bir access_token alıp Ayarlar > Google Drive bölümünden güncelleyin.'
    )
  }

  if (createRes.ok) {
    const folderData = (await createRes.json()) as { id: string }
    console.log(`[Google Drive] ${folderName} klasörü oluşturuldu:`, folderData.id)
    return folderData.id
  }

  const createErr = await createRes.text()
  throw new Error(`Google Drive klasör oluşturma hatası (${createRes.status}): ${createErr}`)
}

/**
 * Google Drive yedek dosya adındaki tarih-saat ekini temizler.
 * Örn: "Güneyyurt Belediyesi Doğrudan Temin_2026-12-21_09-42.temin"
 *   -> "Güneyyurt Belediyesi Doğrudan Temin.temin"
 */
export function stripBackupTimestampFromFileName(fileName: string): string {
  const hasKnownExt = allExtensions.some((ext) => fileName.toLowerCase().endsWith('.' + ext))
  const ext = hasKnownExt ? extname(fileName) : `.${defaultFormat.ext}`
  const base = hasKnownExt ? fileName.slice(0, -ext.length) : fileName
  const cleanedBase = base
    .replace(/_\d{4}[-_.]\d{2}[-_.]\d{2}(?:[-_.]\d{2}[-_.]\d{2}(?:[-_.]\d{2})?)?$/, '')
    .trim()
  return `${cleanedBase || base}${ext}`
}

export interface BackupRestoreOptions {
  fileName: string
  targetManifest?: BackupManifest | null
  expectedSha256?: string
  expectedSize?: number
  overwriteActive?: boolean
  currentPath?: string | null
  destinationPath?: string | null
}

export interface BackupRestoreResult {
  success: boolean
  targetPath: string
  verifiedSha256: boolean
  verifiedSize: boolean
  contentVerified: boolean
  actualSha256: string
  actualSize: number
}

export function verifyAndRestoreBackupBuffer(
  buffer: Buffer,
  options: BackupRestoreOptions
): BackupRestoreResult {
  // 1. Temel ZIP başlık doğrulaması
  if (!buffer || buffer.length < 512 || buffer.subarray(0, 2).toString() !== 'PK') {
    throw new Error(
      'Güvenlik Hatası: İndirilen dosya geçerli bir TEMİN 360 arşivi değil veya bozuk (0 byte / geçersiz başlık).'
    )
  }

  // 2. Bütünlük ve Manifest Doğrulaması (SHA-256 + Boyut)
  const actualSha256 = crypto.createHash('sha256').update(buffer).digest('hex')
  const actualSize = buffer.length

  const expectedSha = options.targetManifest?.sha256 || options.expectedSha256
  if (expectedSha) {
    if (actualSha256.toLowerCase() !== expectedSha.toLowerCase()) {
      throw new Error(
        `Güvenlik ve Bütünlük Hatası: İndirilen yedeğin SHA-256 özeti (${actualSha256}) manifestteki (${expectedSha}) ile uyuşmuyor! Dosya aktarım sırasında bozulmuş veya üzerinde oynanmış olabilir. Yerel çalışma dosyanız korundu.`
      )
    }
  }

  const expectedSize = options.targetManifest?.fileSize ?? options.expectedSize
  if (typeof expectedSize === 'number') {
    if (actualSize !== expectedSize) {
      throw new Error(
        `Güvenlik ve Bütünlük Hatası: İndirilen dosya boyutu (${actualSize} bayt) manifestteki beklenen (${expectedSize} bayt) ile uyuşmuyor! Yerel çalışma dosyanız korundu.`
      )
    }
  }

  // 3. ZIP arşivi yapısal doğrulaması (meta.json ve database.sqlite varlığı)
  let testZip: AdmZip
  try {
    testZip = new AdmZip(buffer)
  } catch (zipErr: unknown) {
    const msg = zipErr instanceof Error ? zipErr.message : String(zipErr)
    throw new Error(`İndirilen arşiv açılamadı (bozuk zip): ${msg}`)
  }

  const entries = testZip.getEntries()
  if (!entries || entries.length === 0) {
    throw new Error('İndirilen arşiv geçersiz veya boş.')
  }
  const hasMeta = entries.some((e) => e.entryName === 'meta.json')
  const dbEntry = entries.find((e) => e.entryName.endsWith('.sqlite'))
  if (!hasMeta || !dbEntry) {
    throw new Error('İndirilen arşivde zorunlu dosyalar (meta.json veya database.sqlite) eksik.')
  }

  // 4. SQLite veritabanı bütünlük doğrulaması (PRAGMA quick_check)
  const dbData = dbEntry.getData()
  if (!dbData || dbData.length === 0) {
    throw new Error('İndirilen arşivdeki SQLite veritabanı boş.')
  }

  const tempSqliteDir = fs.mkdtempSync(join(tmpdir(), 'temin-chk-'))
  const tempSqliteFile = join(tempSqliteDir, 'verify.sqlite')
  try {
    fs.writeFileSync(tempSqliteFile, dbData)
    const checkDb = new Database(tempSqliteFile, { readonly: true })
    try {
      const checkRow = checkDb.prepare('PRAGMA quick_check;').get() as
        | Record<string, unknown>
        | undefined
      const checkVal = checkRow ? Object.values(checkRow)[0] : null
      if (checkVal !== 'ok') {
        throw new Error(`SQLite bütünlük kontrolü başarısız: ${String(checkVal)}`)
      }
    } finally {
      checkDb.close()
    }
  } catch (sqlErr: unknown) {
    const msg = sqlErr instanceof Error ? sqlErr.message : String(sqlErr)
    throw new Error(
      `İndirilen veritabanı bütünlük testinden geçemedi (bozuk sqlite): ${msg}. Yerel dosyanız korundu.`
    )
  } finally {
    try {
      if (fs.existsSync(tempSqliteDir)) {
        fs.rmSync(tempSqliteDir, { recursive: true, force: true })
      }
    } catch {
      /* ignore cleanup */
    }
  }

  // 5. Hedef dosya atomik değiştirme ve güvenlik yedeği akışı
  const currentPath = options.currentPath || workspaceManager.getCurrentFilePath()
  let targetPath: string

  if (options.overwriteActive && currentPath && fs.existsSync(currentPath)) {
    // 1. Guaranteed safety backup: must succeed or operation aborts!
    const safetyBackupPath = currentPath + '.bak'
    try {
      fs.copyFileSync(currentPath, safetyBackupPath)
      if (!fs.existsSync(safetyBackupPath) || fs.statSync(safetyBackupPath).size === 0) {
        throw new Error('Güvenlik yedeği oluşturulamadı veya boş.')
      }
    } catch (bakErr: unknown) {
      const msg = bakErr instanceof Error ? bakErr.message : String(bakErr)
      throw new Error(
        `Kritik Güvenlik Uyarısı: Mevcut çalışma alanının güvenlik kopyası (.bak) oluşturulamadı (${msg}). Olası veri kaybını önlemek için bulut yedeğini geri yükleme işlemi derhal durduruldu. Yerel dosyanız korundu.`
      )
    }

    const tempRestorePath = join(
      dirname(currentPath),
      `.${basename(currentPath)}.restore.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`
    )
    fs.writeFileSync(tempRestorePath, buffer)

    // Close active workspace before file replacement
    try {
      workspaceManager.close()
    } catch {
      /* ignore */
    }

    try {
      atomicReplaceWorkspaceFile(tempRestorePath, currentPath)
      targetPath = currentPath
    } catch (replaceErr: unknown) {
      if (fs.existsSync(safetyBackupPath)) {
        try {
          fs.copyFileSync(safetyBackupPath, currentPath)
        } catch {
          /* ignore restore error */
        }
      }
      const msg = replaceErr instanceof Error ? replaceErr.message : String(replaceErr)
      throw new Error(
        `Yedek dosyası atomik olarak yazılamadı: ${msg}. Yerel dosya güvenlik yedeğinden (.bak) geri yüklendi.`
      )
    }
  } else {
    const defaultPath =
      options.destinationPath ||
      join(homedir(), 'Desktop', stripBackupTimestampFromFileName(options.fileName))
    const tempPath = join(
      dirname(defaultPath),
      `.${basename(defaultPath)}.tmp.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`
    )
    try {
      fs.writeFileSync(tempPath, buffer)
      atomicReplaceWorkspaceFile(tempPath, defaultPath)
      targetPath = defaultPath
    } catch (err: unknown) {
      if (fs.existsSync(tempPath)) {
        try {
          fs.unlinkSync(tempPath)
        } catch {
          /* ignore */
        }
      }
      throw err
    }
  }

  return {
    success: true,
    targetPath,
    verifiedSha256: true,
    verifiedSize: true,
    contentVerified: true,
    actualSha256,
    actualSize: buffer.length
  }
}

export function registerGdriveIpcHandlers(closeAllSecondaryWindows: () => void): void {
  registerDevicePresenceIpcHandlers()
  // Tek tıkla yerel OAuth loopback akışı (Tarayıcı açıp yetkiyi otomatik alır)
  ipcMain.handle(
    'workspace:start-gdrive-oauth',
    async (_, args?: { clientId?: string; clientSecret?: string }) => {
      try {
        const db = workspaceManager.getDb()
        let clientId = args?.clientId?.trim()
        let clientSecret = args?.clientSecret?.trim()

        if (!clientId) {
          clientId = readGdriveSecret(db, 'gdriveClientId') || undefined
        }
        if (!clientSecret) {
          clientSecret = readGdriveSecret(db, 'gdriveClientSecret') || undefined
        }

        if (!clientId || !clientSecret) {
          return {
            success: false,
            error:
              'Önce Google Cloud Client ID ve Client Secret alanlarını doldurun veya client_secret.json yükleyin.'
          }
        }

        // Güncel değerleri LocalSecretVault'a kaydet (tüm workspace'lerde korunur, .temin içine sızmaz)
        try {
          saveGdriveSecret(db, 'gdriveClientId', clientId)
          saveGdriveSecret(db, 'gdriveClientSecret', clientSecret)
        } catch (dbSaveErr) {
          console.warn('Could not save client id/secret before oauth:', dbSaveErr)
        }

        const http = await import('http')
        const { shell } = await import('electron')

        const escapeHtml = (value: string): string =>
          value
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')

        const focusTeminWindow = (): boolean => {
          const windows = BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed())
          const target = windows[0]
          if (!target) return false
          try {
            if (target.isMinimized()) target.restore()
            target.show()
            target.setAlwaysOnTop(true)
            target.focus()
            target.setAlwaysOnTop(false)
            return true
          } catch {
            return false
          }
        }

        const renderOAuthPage = (opts: {
          status: 'success' | 'error'
          title: string
          heading: string
          message: string
          detail?: string
          openAppHref: string
        }): string => {
          const isSuccess = opts.status === 'success'
          const accent = isSuccess ? '#38bdf8' : '#f87171'
          const accentSoft = isSuccess ? 'rgba(56, 189, 248, 0.14)' : 'rgba(248, 113, 113, 0.14)'
          const accentBorder = isSuccess
            ? 'rgba(56, 189, 248, 0.35)'
            : 'rgba(248, 113, 113, 0.35)'
          const glow = isSuccess ? 'rgba(14, 165, 233, 0.22)' : 'rgba(239, 68, 68, 0.18)'
          const badgeText = isSuccess ? 'Google Drive Bağlandı' : 'Yetkilendirme İptal Edildi'
          const btnText = isSuccess ? 'Temin 360 Uygulamasını Aç' : 'Temin 360 Uygulamasına Dön'
          const iconSvg = isSuccess
            ? `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="${accent}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`
            : `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="${accent}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/></svg>`
          const detailBlock = opts.detail
            ? `<div class="detail">${escapeHtml(opts.detail)}</div>`
            : ''

          return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(opts.title)}</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      font-family: 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
      background:
        radial-gradient(640px circle at 50% 25%, ${glow}, transparent 65%),
        linear-gradient(180deg, #0b1120 0%, #0f172a 100%);
      color: #f8fafc;
    }
    .card {
      width: 100%;
      max-width: 460px;
      background: rgba(30, 41, 59, 0.86);
      backdrop-filter: blur(14px);
      border: 1px solid rgba(148, 163, 184, 0.18);
      border-radius: 24px;
      padding: 36px 32px 30px;
      text-align: center;
      box-shadow: 0 28px 60px rgba(2, 6, 23, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.05);
      animation: pop 0.45s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes pop {
      from { opacity: 0; transform: translateY(14px) scale(0.97); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #cbd5e1;
      margin-bottom: 22px;
    }
    .brand-dot {
      width: 8px;
      height: 8px;
      border-radius: 999px;
      background: #38bdf8;
      box-shadow: 0 0 12px rgba(56, 189, 248, 0.85);
    }
    .icon-wrap {
      width: 72px;
      height: 72px;
      margin: 0 auto 18px;
      border-radius: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: ${accentSoft};
      border: 1px solid ${accentBorder};
      box-shadow: 0 0 0 8px rgba(15, 23, 42, 0.25);
    }
    .pill {
      display: inline-block;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 600;
      color: ${accent};
      background: ${accentSoft};
      border: 1px solid ${accentBorder};
      margin-bottom: 14px;
    }
    h1 {
      margin: 0 0 10px;
      font-size: 24px;
      line-height: 1.25;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #f8fafc;
    }
    p {
      margin: 0 auto;
      max-width: 360px;
      font-size: 14px;
      line-height: 1.6;
      color: #94a3b8;
    }
    .detail {
      margin-top: 14px;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.65);
      border: 1px solid rgba(148, 163, 184, 0.16);
      font-size: 12px;
      color: #cbd5e1;
      word-break: break-word;
    }
    .actions {
      margin-top: 26px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .btn-primary {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      padding: 13px 18px;
      border-radius: 14px;
      border: none;
      background: ${isSuccess ? 'linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%)' : 'linear-gradient(135deg, #475569 0%, #334155 100%)'};
      color: #ffffff;
      font-size: 14px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      box-shadow: ${isSuccess ? '0 10px 24px rgba(14, 165, 233, 0.28)' : '0 8px 18px rgba(15, 23, 42, 0.35)'};
      transition: transform 0.15s ease, filter 0.15s ease;
    }
    .btn-primary:hover { transform: translateY(-1px); filter: brightness(1.08); }
    .btn-primary:active { transform: translateY(0); }
    .btn-secondary {
      width: 100%;
      padding: 10px 14px;
      border-radius: 12px;
      border: 1px solid rgba(148, 163, 184, 0.22);
      background: transparent;
      color: #cbd5e1;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .btn-secondary:hover { background: rgba(148, 163, 184, 0.1); color: #f8fafc; }
    .hint {
      margin-top: 16px;
      font-size: 12px;
      color: #64748b;
      min-height: 18px;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand"><span class="brand-dot"></span>TEMİN 360</div>
    <div class="icon-wrap">${iconSvg}</div>
    <div class="pill">${badgeText}</div>
    <h1>${escapeHtml(opts.heading)}</h1>
    <p>${escapeHtml(opts.message)}</p>
    ${detailBlock}
    <div class="actions">
      <a id="open-app-link" class="btn-primary" href="${escapeHtml(opts.openAppHref)}">
        <span>${btnText}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>
      </a>
      <button id="close-tab-btn" type="button" class="btn-secondary">Bu Sekmeyi Kapat</button>
    </div>
    <div id="status-hint" class="hint"></div>
  </main>
  <script>
    (function () {
      var openLink = document.getElementById('open-app-link');
      var closeBtn = document.getElementById('close-tab-btn');
      var hint = document.getElementById('status-hint');

      if (openLink) {
        openLink.addEventListener('click', function (e) {
          e.preventDefault();
          hint.textContent = 'Temin 360 uygulaması öne getiriliyor...';
          fetch(openLink.getAttribute('href'), { method: 'POST' })
            .then(function (r) {
              if (!r.ok) throw new Error('status');
              hint.textContent = 'Temin 360 açıldı. Bu sekmeyi güvenle kapatabilirsiniz.';
              setTimeout(function () { window.close(); }, 350);
            })
            .catch(function () {
              hint.textContent = 'Bağlantı süresi dolduysa uygulamaya görev çubuğundan dönebilirsiniz.';
            });
        });
      }

      if (closeBtn) {
        closeBtn.addEventListener('click', function () {
          window.close();
          hint.textContent = 'Tarayıcı sekmeyi otomatik kapatamadıysa Ctrl+W ile kapatabilirsiniz.';
        });
      }
    })();
  </script>
</body>
</html>`
        }

        return new Promise((resolve) => {
          let isResolved = false
          let port = 0
          let closeTimer: ReturnType<typeof setTimeout> | null = null
          let authTimeoutTimer: ReturnType<typeof setTimeout> | null = null

          const scheduleServerClose = (delayMs: number): void => {
            if (closeTimer) clearTimeout(closeTimer)
            closeTimer = setTimeout(() => {
              try {
                server.close()
              } catch {}
            }, delayMs)
          }

          const server = http.createServer(async (req, res) => {
            try {
              const reqUrl = new URL(req.url || '', `http://127.0.0.1:${port}`)

              if (reqUrl.pathname === '/favicon.ico') {
                res.writeHead(204)
                res.end()
                return
              }

              if (reqUrl.pathname === '/open-app') {
                const focused = focusTeminWindow()
                if (req.method === 'POST') {
                  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
                  res.end(JSON.stringify({ ok: focused }))
                } else {
                  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
                  res.end(
                    renderOAuthPage({
                      status: 'success',
                      title: 'Temin 360 - Uygulama Açıldı',
                      heading: 'Temin 360 Öne Getirildi',
                      message:
                        'Uygulama penceresine geçebilirsiniz. Bu sekmeyi artık kapatmanız yeterli.',
                      openAppHref: `http://127.0.0.1:${port}/open-app`
                    })
                  )
                }
                return
              }

              const code = reqUrl.searchParams.get('code')
              const error = reqUrl.searchParams.get('error')

              if (error) {
                if (authTimeoutTimer) clearTimeout(authTimeoutTimer)
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
                res.end(
                  renderOAuthPage({
                    status: 'error',
                    title: 'Temin 360 - Giriş İptal Edildi',
                    heading: 'Giriş İptal Edildi',
                    message:
                      'Google Drive yetkilendirmesi tamamlanmadı. Temin 360 uygulamasına dönüp tekrar deneyebilirsiniz.',
                    detail: `Hata kodu: ${error}`,
                    openAppHref: `http://127.0.0.1:${port}/open-app`
                  })
                )
                scheduleServerClose(120000)
                if (!isResolved) {
                  isResolved = true
                  resolve({ success: false, error: `Google Yetkilendirme Hatası: ${error}` })
                }
                return
              }

              if (code) {
                if (authTimeoutTimer) clearTimeout(authTimeoutTimer)
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
                res.end(
                  renderOAuthPage({
                    status: 'success',
                    title: 'Temin 360 - Bağlantı Başarılı',
                    heading: 'Google Drive Bağlantısı Başarılı!',
                    message:
                      'Yetkilendirme tamamlandı. Aşağıdaki bağlantıya tıklayarak doğrudan Temin 360 uygulamasına dönebilirsiniz.',
                    openAppHref: `http://127.0.0.1:${port}/open-app`
                  })
                )
                // Kullanıcının "Uygulamayı Aç" butonuna tıklayabilmesi için kısa süre açık tut
                scheduleServerClose(120000)

                // Exchange authorization code for tokens
                const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                  body: new URLSearchParams({
                    code,
                    client_id: clientId,
                    client_secret: clientSecret,
                    redirect_uri: `http://127.0.0.1:${port}`,
                    grant_type: 'authorization_code'
                  }).toString()
                })

                if (!tokenRes.ok) {
                  const errText = await tokenRes.text()
                  if (!isResolved) {
                    isResolved = true
                    resolve({
                      success: false,
                      error: `Token alma hatası (${tokenRes.status}): ${errText}`
                    })
                  }
                  return
                }

                const tokenData = (await tokenRes.json()) as {
                  access_token?: string
                  refresh_token?: string
                }
                if (tokenData.access_token) {
                  saveGdriveSecret(db, 'gdriveAccessToken', tokenData.access_token)
                }
                if (tokenData.refresh_token) {
                  saveGdriveSecret(db, 'gdriveRefreshToken', tokenData.refresh_token)
                }
                console.log('[Google Drive] OAuth tokenlari LocalSecretVault kasasına kaydedildi:', {
                  accessToken: maskGdriveValue(tokenData.access_token),
                  refreshToken: maskGdriveValue(tokenData.refresh_token)
                })

                if (!isResolved) {
                  isResolved = true
                  resolve({
                    success: true,
                    accessToken: tokenData.access_token,
                    refreshToken: tokenData.refresh_token
                  })
                }
              }
            } catch (e: any) {
              scheduleServerClose(5000)
              if (!isResolved) {
                isResolved = true
                resolve({ success: false, error: e.message })
              }
            }
          })

          server.listen(0, '127.0.0.1', () => {
            const addr = server.address()
            port = typeof addr === 'object' && addr ? addr.port : 0
            const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
              clientId
            )}&redirect_uri=${encodeURIComponent(
              `http://127.0.0.1:${port}`
            )}&response_type=code&scope=${encodeURIComponent(
              'https://www.googleapis.com/auth/drive.file'
            )}&access_type=offline&prompt=consent`

            shell.openExternal(authUrl)
          })

          // Timeout after 3 minutes if user didn't finish
          authTimeoutTimer = setTimeout(() => {
            if (!isResolved) {
              isResolved = true
              try {
                server.close()
              } catch {}
              resolve({
                success: false,
                error: 'Oturum açma işlemi zaman aşımına uğradı (3 dakika).'
              })
            }
          }, 180000)
        })
      } catch (error: any) {
        console.error('Google OAuth loopback error:', error)
        return { success: false, error: error.message }
      }
    }
  )

  /**
   * Buluttaki daha yeni yedeği doğrulanmış şekilde indirip aktif çalışma alanını
   * güncel sürümle değiştirir (#114 "önce bulutu al" modeli).
   *
   * Güvenlik zinciri: manifest JSON indirilir (veya manifestteki SHA-256 özeti
   * kullanılır) → ZIP başlığı → verifyAndRestoreBackupBuffer (SHA-256 + boyut +
   * ZIP yapısı + SQLite quick_check, `.bak` güvenlik kopyası ve atomik
   * değiştirme) → workspaceManager.open() ile temp DB'ye alma.
   * Herhangi bir adım başarısız olursa yerel çalışma alanı korunur ve
   * { ok: false } dönülür; çağıran taraf çakışma davranışına düşer.
   */
  async function adoptRemoteBackup(input: {
    cleanToken: string
    remoteFileId: string
    remoteFileName: string
    remoteManifestFileId?: string | null
    remoteSha256?: string | null
    remoteBackupId?: string | null
    refreshToken?: () => Promise<string | null>
    onTokenRefreshed?: (newToken: string) => void
  }): Promise<
    | { ok: true; fileName: string }
    | { ok: false; error: string; notFound?: boolean; httpStatus?: number }
  > {
    const { remoteFileId, remoteFileName } = input
    let activeToken = input.cleanToken
    const refreshOpts = {
      isUnauthorized: (response: Response) => response.status === 401,
      refreshToken: input.refreshToken,
      onTokenRefreshed: (newToken: string) => {
        activeToken = newToken
        input.onTokenRefreshed?.(newToken)
      }
    }
    try {
      // 1. Manifest JSON (varsa) — sha256/boyut doğrulaması buradan beslenir
      let targetManifest: BackupManifest | null = null
      if (input.remoteManifestFileId) {
        const mRes = await runWithTokenRefresh({
          token: activeToken,
          execute: (tok) =>
            fetchWithRetry(
              `https://www.googleapis.com/drive/v3/files/${input.remoteManifestFileId}?alt=media`,
              { headers: { Authorization: `Bearer ${tok}` } }
            ),
          ...refreshOpts
        })
        if (mRes.ok) {
          const rawM = (await mRes.json()) as unknown
          if (isBackupManifest(rawM)) {
            targetManifest = rawM
          } else {
            console.warn('[Google Drive] Adopt: manifest şema doğrulaması başarısız, özet SHA ile devam ediliyor.')
          }
        } else {
          console.warn(`[Google Drive] Adopt: manifest indirilemedi (HTTP ${mRes.status}), özet SHA ile devam ediliyor.`)
        }
      }

      // 2. .temin dosyasını indir
      const res = await runWithTokenRefresh({
        token: activeToken,
        execute: (tok) =>
          fetchWithRetry(
            `https://www.googleapis.com/drive/v3/files/${remoteFileId}?alt=media`,
            { headers: { Authorization: `Bearer ${tok}` } }
          ),
        ...refreshOpts
      })
      if (!res.ok) {
        return {
          ok: false,
          httpStatus: res.status,
          notFound: res.status === 404,
          error: `Bulut yedeği indirilemedi (HTTP ${res.status}).`
        }
      }
      const buffer = Buffer.from(await res.arrayBuffer())
      if (!buffer || buffer.length < 512 || buffer.subarray(0, 2).toString() !== 'PK') {
        return { ok: false, error: 'İndirilen bulut yedeği geçerli bir TEMİN 360 arşivi değil.' }
      }

      // 3. Bütünlük doğrulaması + güvenli geri yükleme (aktif dosyayı değiştirir, .bak alır)
      const restoreResult = verifyAndRestoreBackupBuffer(buffer, {
        fileName: remoteFileName,
        targetManifest,
        expectedSha256: targetManifest?.sha256 ? undefined : input.remoteSha256 || undefined,
        overwriteActive: true,
        currentPath: workspaceManager.getCurrentFilePath()
      })

      // 4. Güncel sürümü temp çalışma DB'sine al
      closeAllSecondaryWindows()
      workspaceManager.open(restoreResult.targetPath, true)

      try {
        const currentPath = workspaceManager.getCurrentFilePath()
        const activeMeta = workspaceManager.getMeta()
        const projectKey = buildProjectKey(activeMeta?.project_id, currentPath)
        const adoptedBackupId = targetManifest?.backupId || input.remoteBackupId || null
        const nowIso = new Date().toISOString()

        gdriveSyncStore.upsertProjectState({
          projectKey,
          filePath: currentPath,
          lastSyncAt: nowIso,
          lastSyncRevision: activeMeta?.data_revision ?? 1,
          contentHash: currentPath ? computeFileSha256(currentPath) : null,
          lastBackupFileId: remoteFileId,
          lastBackupFileName: remoteFileName,
          lastBackupId: adoptedBackupId
        })
        gdriveSyncStore.recordBackupEvent({
          projectKey,
          fileName: remoteFileName,
          gdriveFileId: remoteFileId,
          backupId: adoptedBackupId,
          sha256: targetManifest?.sha256 || input.remoteSha256 || null,
          appVersion: targetManifest?.appVersion || (app?.getVersion ? app.getVersion() : null),
          status: 'downloaded'
        })

        const newDb = workspaceManager.getDb()
        newDb
          .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('lastBackupFileId', ?)`)
          .run(remoteFileId)
        newDb
          .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('lastBackupFileName', ?)`)
          .run(remoteFileName)
        if (adoptedBackupId) {
          newDb
            .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('lastBackupId', ?)`)
            .run(adoptedBackupId)
        }
        newDb
          .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('lastGdriveSync', ?)`)
          .run(nowIso)
        if (activeMeta && adoptedBackupId) {
          activeMeta.last_backup_id = adoptedBackupId
        }
        workspaceManager.markSynced('gdrive')
        workspaceManager.save(true)
      } catch (dbErr) {
        console.warn('[Google Drive] Adopt sonrası senkron bilgisi güncellenemedi:', dbErr)
      }

      return { ok: true, fileName: remoteFileName }
    } catch (err: any) {
      console.warn('[Google Drive] Bulut sürümü alma (adopt) başarısız:', err?.message || err)
      return { ok: false, error: err?.message || String(err) }
    }
  }

  ipcMain.handle(
    'workspace:backup-gdrive',
    async (_, args?: { token?: string; force?: boolean; allowConflictOverwrite?: boolean; allowUnprotectedCloudBackup?: boolean }) => {
      try {
        const filePath = workspaceManager.getCurrentFilePath()
        if (!filePath) {
          return { success: false, error: 'Aktif bir çalışma dosyası bulunamadı!' }
        }
        const preMeta = workspaceManager.getMeta()
        const preProjectKey = buildProjectKey(preMeta?.project_id, filePath)
        const isDisconnected = Boolean(gdriveSyncStore.getConfig('disconnected_at'))
        if (!args?.force && isDisconnected) {
          console.log(
            '[Google Drive] Bağlantı kullanıcı tarafından kaldırıldığı için otomatik yükleme atlandı.'
          )
          return {
            success: true,
            skipped: true,
            message: 'Google Drive bağlantısı kapalı olduğu için yükleme atlandı.'
          }
        }

        const hadUnsavedChanges = workspaceManager.isDirty()
        workspaceManager.save()

        // Harici gdrive-sync.sqlite içerik hash ve revizyon kontrolü:
        // İçerik değişmemişse (ör. uygulama açılıp kapatıldığında) ASLA tekrar push etme!
        const hasExternalChanges = gdriveSyncStore.hasUnpushedChanges({
          projectKey: preProjectKey,
          filePath,
          dataRevision: preMeta?.data_revision ?? null
        })

        // Dosyada güncelleme/değişiklik yoksa gereksiz Google Drive yüklemesi yapma
        if (!args?.force && !hadUnsavedChanges && !hasExternalChanges) {
          // "Önce bulutu al" (#114): yerel temp DB'de değişiklik yoksa ve bulutta
          // daha yeni sürüm varsa, yükleme yerine buluttaki sürüm doğrulanarak
          // temp çalışma DB'sine alınır. Eski/bekleyen cihaz yeni veriyi ezemez,
          // kendini güncel sürümle yeniler. Kontrol edilemezse mevcut skip
          // davranışı korunur (yükleme yapılmadığı için ezme riski yoktur).
          try {
            const adoptDb = workspaceManager.getDb()
            let adoptToken = args?.token
            if (!adoptToken) {
              adoptToken = readGdriveSecret(adoptDb, 'gdriveAccessToken') || undefined
            }
            if (!adoptToken) {
              adoptToken = (await tryRefreshToken(adoptDb)) || undefined
            }
            if (adoptToken) {
              let cleanAdoptToken = String(adoptToken)
                .trim()
                .replace(/^["']|["']$/g, '')
                .replace(/^Bearer\s+/i, '')
                .replace(/[\r\n\s]+/g, '')
              let adoptFolderId: string
              try {
                adoptFolderId = await getOrCreateAppFolder(cleanAdoptToken)
              } catch (folderErr) {
                if (folderErr instanceof Error && folderErr.message.includes('GDRIVE_TOKEN_EXPIRED')) {
                  const newAdoptToken = await tryRefreshToken(adoptDb)
                  if (!newAdoptToken) throw folderErr
                  cleanAdoptToken = newAdoptToken
                  adoptFolderId = await getOrCreateAppFolder(cleanAdoptToken)
                } else {
                  throw folderErr
                }
              }
              const adoptMeta = workspaceManager.getMeta()
              const adoptProjectId = adoptMeta?.project_id || ''
              const adoptRevision = adoptMeta?.data_revision || 1
              const excludedTargetIds = new Set<string>()
              const tokenRefreshCallbacks = {
                refreshToken: () => tryRefreshToken(adoptDb),
                onTokenRefreshed: (newToken: string) => {
                  cleanAdoptToken = newToken
                }
              }
              for (let attempt = 0; attempt < 5; attempt++) {
                const remote = adoptProjectId
                  ? await fetchRemoteBackupSummary(
                      cleanAdoptToken,
                      adoptFolderId,
                      adoptProjectId,
                      {
                        ...tokenRefreshCallbacks,
                        excludeTargetFileIds: excludedTargetIds
                      }
                    )
                  : null
                const evaluation = evaluateUploadConflict({
                  remote,
                  localRevision: adoptRevision,
                  localLastBackupId: adoptMeta?.last_backup_id || null,
                  localDeviceId: getAnonymousDeviceId()
                })
                if (
                  !shouldAdoptRemoteBackup({
                    evaluation,
                    force: args?.force,
                    allowConflictOverwrite: args?.allowConflictOverwrite,
                    hasUnsavedChanges: false
                  })
                ) {
                  break
                }
                const adopted = await adoptRemoteBackup({
                  cleanToken: cleanAdoptToken,
                  remoteFileId: evaluation.remoteFileId as string,
                  remoteFileName: evaluation.remoteFileName as string,
                  remoteManifestFileId: evaluation.remoteManifestFileId,
                  remoteSha256: evaluation.remoteSha256,
                  remoteBackupId: evaluation.remoteBackupId,
                  ...tokenRefreshCallbacks
                })
                if (adopted.ok) {
                  const adoptMsg =
                    'Bulutta daha yeni bir sürüm bulundu; çalışma alanı doğrulanan bulut sürümüyle güncellendi. Bu cihazdan yükleme yapılmadı.'
                  broadcastGdriveStatus({
                    status: 'synced',
                    message: adoptMsg,
                    fileId: evaluation.remoteFileId as string,
                    fileName: adopted.fileName
                  })
                  return {
                    success: true,
                    adopted: true,
                    skipped: true,
                    fileId: evaluation.remoteFileId,
                    backupFileName: adopted.fileName,
                    message: adoptMsg
                  }
                }
                if (adopted.notFound && evaluation.remoteFileId) {
                  const confirmedMissing = await isRemoteFileConfirmedMissing(
                    cleanAdoptToken,
                    evaluation.remoteFileId,
                    tokenRefreshCallbacks
                  )
                  if (confirmedMissing) {
                    console.warn(
                      `[Google Drive] Yetim manifest tespit edildi (.temin Drive'da yok: ${evaluation.remoteFileId}), sonraki geçerli yedek kontrol ediliyor.`
                    )
                    excludedTargetIds.add(evaluation.remoteFileId)
                    await cleanupOrphanManifestBestEffort(
                      cleanAdoptToken,
                      evaluation.remoteManifestFileId,
                      `hedef .temin silinmiş (${evaluation.remoteFileId})`
                    )
                    continue
                  }
                }
                console.warn('[Google Drive] Otomatik sürüm alma başarısız, yükleme atlandı:', adopted.error)
                break
              }
            }
          } catch (adoptErr) {
            console.warn('[Google Drive] Bulut sürüm kontrolü yapılamadı, yükleme atlanıyor:', adoptErr)
          }
          console.log('[Google Drive] Dosyada değişiklik bulunmadığı için yükleme atlandı.')
          broadcastGdriveStatus({
            status: 'skipped',
            message: 'Dosyada değişiklik bulunmadığı için yükleme atlandı.'
          })
          return {
            success: true,
            skipped: true,
            message:
              'Dosyada son yedeklemeden bu yana herhangi bir değişiklik yapılmadığı için Google Drive yüklemesi atlandı.'
          }
        }

        broadcastGdriveStatus({
          status: 'uploading',
          message: 'Google Drive bulutuna yükleniyor...'
        })

        const db = workspaceManager.getDb()
        let token = args?.token
        if (!token) {
          token = readGdriveSecret(db, 'gdriveAccessToken') || undefined
          if (!token) {
            token = (await tryRefreshToken(db)) || undefined
          }
        }

        const fileName = basename(filePath)

        if (token) {
          let cleanToken = String(token)
            .trim()
            .replace(/^["']|["']$/g, '')
            .replace(/^Bearer\s+/i, '')
            .replace(/[\r\n\s]+/g, '')

          // 401 durumunda refresh token ile otomatik yenile
          let folderId: string
          try {
            folderId = await getOrCreateAppFolder(cleanToken)
          } catch (err: any) {
            if (err.message?.includes('GDRIVE_TOKEN_EXPIRED')) {
              console.log('[Google Drive] Token expire, refresh deneniyor...')
              const newToken = await tryRefreshToken(db)
              if (newToken) {
                cleanToken = newToken
                folderId = await getOrCreateAppFolder(cleanToken)
              } else {
                return {
                  success: false,
                  error:
                    'Google Drive erişim jetonu süresi dolmuş. Lütfen yeni Access Token girin ya da Refresh Token ve API ayarlarınızı kontrol edin.'
                }
              }
            } else {
              throw err
            }
          }

          // Cihaz / PC Kimlik Bilgileri
          const devInfo = getDeviceInfo()

          // Güncel yerel veriyi kaydet (Diskte dosya yoksa force: true ile oluşturulmasını sağla)
          try {
            if (!fs.existsSync(filePath)) {
              workspaceManager.save(true)
            } else {
              workspaceManager.save()
            }
          } catch (saveErr) {
            console.warn('[Google Drive] Dosya diske kaydedilemedi veya sürücüye ulaşılamıyor:', saveErr)
          }

          let currentData: Buffer
          try {
            if (!fs.existsSync(filePath)) {
              return {
                success: false,
                error: `Yedeklenecek çalışma dosyası bulunamadı veya sürücüye (harici disk/USB) erişilemiyor: ${filePath}`
              }
            }
            currentData = fs.readFileSync(filePath)
            const pkgSecurity =
              typeof workspaceManager.getPackageSecurityInfo === 'function'
                ? workspaceManager.getPackageSecurityInfo(filePath)
                : null
            if (
              pkgSecurity &&
              (!pkgSecurity.isPackageEncrypted || !pkgSecurity.hasPassphraseSlot) &&
              !args?.allowUnprotectedCloudBackup
            ) {
              return {
                success: false,
                code: !pkgSecurity.isPackageEncrypted
                  ? 'CLOUD_BACKUP_UNENCRYPTED_PACKAGE'
                  : 'CLOUD_BACKUP_NO_PASSPHRASE',
                error: !pkgSecurity.isPackageEncrypted
                  ? `Güvenlik nedeniyle şifresiz (eski ZIP) çalışma dosyası Google Drive'a yüklenemedi. Lütfen uygulamayı en son sürüme (>= ${pkgSecurity.minSecureAppVersion}) güncelleyip dosyayı yeniden kaydedin.`
                  : "Güvenlik nedeniyle yönetici parolası olmayan çalışma dosyası Google Drive'a yüklenemedi. Lütfen önce güçlü bir yönetici parolası belirleyin."
              }
            }
          } catch (readErr: any) {
            return {
              success: false,
              error: `Çalışma dosyası okunamadı (sürücü bağlantısını kontrol ediniz): ${readErr?.message || String(readErr)}`
            }
          }

          const currentAppVersion = app?.getVersion ? app.getVersion() : '1.0.0'
          const activeMeta = workspaceManager.getMeta()
          const anonymousDeviceId = getAnonymousDeviceId()
          const sha256 = crypto.createHash('sha256').update(currentData).digest('hex')
          const projectId = activeMeta?.project_id || crypto.randomUUID()
          const localRevision = activeMeta?.data_revision || 1

          // Çoklu cihaz çakışma koruması (#114): buluttaki en güncel manifest bu
          // cihazdan yeniyse, aynı revizyondan farklı cihazda bağımsız değişiklik
          // varsa veya bulut durumu doğrulanamıyorsa otomatik yükleme durdurulur.
          // Kullanıcı açıkça onaylamadıkça (allowConflictOverwrite) eski veri yeni
          // veriyi ezmez; "son yazan kazanır" uygulanmaz.
          if (!args?.allowConflictOverwrite) {
            const excludedTargetIds = new Set<string>()
            const conflictRefreshCallbacks = {
              refreshToken: () => tryRefreshToken(db),
              onTokenRefreshed: (newToken: string) => {
                cleanToken = newToken
              }
            }
            let evaluation = evaluateUploadConflict({
              remote: await fetchRemoteBackupSummary(cleanToken, folderId, projectId, {
                ...conflictRefreshCallbacks,
                excludeTargetFileIds: excludedTargetIds
              }),
              localRevision,
              localLastBackupId: activeMeta?.last_backup_id || null,
              localDeviceId: anonymousDeviceId
            })
            let lastAdoptError: string | null = null

            for (let attempt = 0; attempt < 5 && evaluation.conflict; attempt++) {
              // Yerel temp DB'de değişiklik yoksa buluttaki yeni sürüm doğrulanarak
              // alınır (yükleme yapılmaz); yerel değişiklik varsa aşağıda çakışma
              // olarak durdurulur, kullanıcının işi sessizce ezilmez.
              if (
                !shouldAdoptRemoteBackup({
                  evaluation,
                  force: args?.force,
                  allowConflictOverwrite: args?.allowConflictOverwrite,
                  hasUnsavedChanges: hadUnsavedChanges
                })
              ) {
                break
              }
              const adopted = await adoptRemoteBackup({
                cleanToken,
                remoteFileId: evaluation.remoteFileId as string,
                remoteFileName: evaluation.remoteFileName as string,
                remoteManifestFileId: evaluation.remoteManifestFileId,
                remoteSha256: evaluation.remoteSha256,
                remoteBackupId: evaluation.remoteBackupId,
                ...conflictRefreshCallbacks
              })
              if (adopted.ok) {
                const adoptMsg =
                  'Bulutta daha yeni bir sürüm bulundu; çalışma alanı doğrulanan bulut sürümüyle güncellendi. Bu cihazdan yükleme yapılmadı.'
                broadcastGdriveStatus({
                  status: 'synced',
                  message: adoptMsg,
                  fileId: evaluation.remoteFileId as string,
                  fileName: adopted.fileName
                })
                return {
                  success: true,
                  adopted: true,
                  skipped: true,
                  fileId: evaluation.remoteFileId,
                  backupFileName: adopted.fileName,
                  message: adoptMsg
                }
              }
              if (adopted.notFound && evaluation.remoteFileId) {
                const confirmedMissing = await isRemoteFileConfirmedMissing(
                  cleanToken,
                  evaluation.remoteFileId,
                  conflictRefreshCallbacks
                )
                if (confirmedMissing) {
                  console.warn(
                    `[Google Drive] Yetim manifest tespit edildi (.temin Drive'da yok: ${evaluation.remoteFileId}), temizlenip kalan yedekler yeniden değerlendiriliyor.`
                  )
                  excludedTargetIds.add(evaluation.remoteFileId)
                  await cleanupOrphanManifestBestEffort(
                    cleanToken,
                    evaluation.remoteManifestFileId,
                    `hedef .temin silinmiş (${evaluation.remoteFileId})`
                  )
                  evaluation = evaluateUploadConflict({
                    remote: await fetchRemoteBackupSummary(cleanToken, folderId, projectId, {
                      ...conflictRefreshCallbacks,
                      excludeTargetFileIds: excludedTargetIds
                    }),
                    localRevision,
                    localLastBackupId: activeMeta?.last_backup_id || null,
                    localDeviceId: anonymousDeviceId
                  })
                  continue
                }
              }
              lastAdoptError = adopted.error
              console.warn(
                '[Google Drive] Otomatik sürüm alma başarısız, çakışma olarak durduruluyor:',
                adopted.error
              )
              break
            }

            if (evaluation.conflict) {
              const deviceHint = evaluation.suggestNetworkShare
                ? ' Aynı ağda birden çok kişi/cihaz çalışıyorsa çakışma yaşamamak için "Ağ Paylaşımı" modülüne bağlanın; bağımsız Drive yedeklemesiyle çalışmayın.'
                : ''
              const conflictMessage =
                evaluation.reason === 'REMOTE_UNCERTAIN'
                  ? 'Buluttaki en güncel yedek doğrulanamadığı için yükleme durduruldu. Bağlantınızı kontrol edip tekrar deneyin; emin olunamayan durumda mevcut yerel ve bulut verileri korunur.'
                  : evaluation.reason === 'CONCURRENT_REVISION'
                    ? `Aynı revizyondan (${localRevision}) farklı bir cihazda da değişiklik yapıldığı tespit edildi. İki sürüm de korundu; otomatik yükleme durduruldu.${deviceHint}`
                    : lastAdoptError
                      ? `Bulutta daha yeni bir yedek var (bulut revizyonu ${evaluation.remoteRevision}, bu cihaz ${localRevision}) ancak indirilemedi (${lastAdoptError}). Yerel veri korundu.`
                      : `Bulutta daha yeni bir yedek var (bulut revizyonu ${evaluation.remoteRevision}, bu cihaz ${localRevision}). Eski verinin yeni veriyi ezmesini önlemek için yükleme durduruldu.${deviceHint}`
              broadcastGdriveStatus({
                status: 'conflict',
                message: conflictMessage,
                error: conflictMessage,
                reason: evaluation.reason,
                localRevision,
                remoteRevision: evaluation.remoteRevision,
                remoteDevices: evaluation.remoteDevices,
                suggestNetworkShare: evaluation.suggestNetworkShare
              })
              return {
                success: false,
                conflict: true,
                uncertain: evaluation.uncertain,
                reason: evaluation.reason,
                localRevision,
                remoteRevision: evaluation.remoteRevision,
                remoteBackupId: evaluation.remoteBackupId,
                remoteDeviceCount: evaluation.remoteDeviceCount,
                remoteDevices: evaluation.remoteDevices,
                suggestNetworkShare: evaluation.suggestNetworkShare,
                error: conflictMessage
              }
            }
          }

          // Versioned timestamped filename: e.g. Acme_2026-09-06_17-46-12.temin
          const now = new Date()
          const pad = (n: number) => String(n).padStart(2, '0')
          const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
          const timeStr = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`
          const rawBase = fileName
            .replace(/\.temin$/i, '')
            .replace(/_\d{4}[-_.]\d{2}[-_.]\d{2}(?:[-_.T]\d{2}[-_.]\d{2}(?:[-_.]\d{2})?)?$/, '')
          const backupFileName = `${rawBase}_${dateStr}_${timeStr}.temin`

          // 1. Anonim Manifest Nesnesi Oluştur (Gizli/kişisel veri içermez)
          const manifest: BackupManifest = {
            manifestVersion: 1,
            backupId: crypto.randomUUID(),
            projectId,
            fileName: backupFileName,
            sha256,
            fileSize: currentData.length,
            createdAt: new Date().toISOString(),
            dataRevision: localRevision,
            parentBackupId: activeMeta?.last_backup_id || null,
            appVersion: currentAppVersion,
            deviceId: anonymousDeviceId
          }

          // 2. Önce asıl .temin dosyasını Google Drive'a yükle
          const boundary = '--------------------------' + Date.now().toString(16)
          const safeProp = (v: string, maxLen = 60): string =>
            String(v || '').trim().slice(0, maxLen)

          const teminMetadata = JSON.stringify({
            name: backupFileName,
            description: `TEMİN 360 Yedeği (${dateStr} ${timeStr.replace(/-/g, ':')}) [Cihaz: ${devInfo.deviceLabel}] [Kullanıcı: ${devInfo.userFullName || devInfo.username}]`,
            parents: [folderId],
            appProperties: {
              backupId: manifest.backupId,
              projectId: manifest.projectId,
              sha256: manifest.sha256,
              dataRevision: String(manifest.dataRevision),
              appVersion: currentAppVersion,
              deviceId: anonymousDeviceId,
              deviceName: safeProp(devInfo.hostname),
              deviceLabel: safeProp(devInfo.deviceLabel),
              userName: safeProp(devInfo.username),
              userFullName: safeProp(devInfo.userFullName),
              projectRoot: safeProp(rawBase)
            }
          })

          const metadataPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${teminMetadata}\r\n`
          const fileHeaderPart = `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`
          const closingPart = `\r\n--${boundary}--`

          const metadataBuffer = Buffer.from(metadataPart, 'utf-8')
          const fileHeaderBuffer = Buffer.from(fileHeaderPart, 'utf-8')
          const closingBuffer = Buffer.from(closingPart, 'utf-8')

          const multipartBody = Buffer.concat([
            metadataBuffer,
            fileHeaderBuffer,
            currentData,
            closingBuffer
          ])

          let res = await fetchWithRetry(
            'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${cleanToken}`,
                'Content-Type': `multipart/related; boundary=${boundary}`
              },
              body: multipartBody
            }
          )

          if (res.status === 401) {
            console.log('[Google Drive] Yükleme sırasında 401 hatası, token yenileme deneniyor...')
            cachedAppFolderId = null
            const newToken = await tryRefreshToken(db)
            if (newToken) {
              cleanToken = newToken
              res = await fetchWithRetry(
                'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
                {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${cleanToken}`,
                    'Content-Type': `multipart/related; boundary=${boundary}`
                  },
                  body: multipartBody
                }
              )
            } else {
              return {
                success: false,
                error:
                  'Google Drive oturum süresi dolmuş veya geçersiz (401). Lütfen Ayarlar > Google Drive bölümünden token bilginizi yenileyin.'
              }
            }
          }

          if (!res.ok) {
            const errText = await res.text()
            if (res.status === 401) {
              return {
                success: false,
                error:
                  'Google Drive yetkilendirme hatası (401). Lütfen Ayarlar > Google Drive bölümünden token bilginizi yenileyin.'
              }
            }
            throw new Error(`Google Drive API Yükleme Hatası (${res.status}): ${errText}`)
          }

          const uploadedFile = (await res.json()) as any

          // 3. .temin başarıyla yüklendi; driveFileId ile manifesti tamamla ve manifest.json yükle
          manifest.driveFileId = uploadedFile.id
          const manifestFileName = `${rawBase}_${dateStr}_${timeStr}.json`
          const manifestBoundary = '--------------------------' + Date.now().toString(16)
          const manifestMetaJson = JSON.stringify({
            name: manifestFileName,
            parents: [folderId],
            appProperties: {
              backupId: manifest.backupId,
              projectId: manifest.projectId,
              targetFileId: uploadedFile.id,
              sha256: manifest.sha256,
              dataRevision: String(manifest.dataRevision),
              appVersion: currentAppVersion,
              deviceId: anonymousDeviceId,
              deviceName: safeProp(devInfo.hostname),
              deviceLabel: safeProp(devInfo.deviceLabel),
              userName: safeProp(devInfo.username),
              userFullName: safeProp(devInfo.userFullName)
            }
          })
          const manifestContent = Buffer.from(JSON.stringify(manifest, null, 2), 'utf-8')
          const manifestMultipart = Buffer.concat([
            Buffer.from(
              `--${manifestBoundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${manifestMetaJson}\r\n`,
              'utf-8'
            ),
            Buffer.from(`--${manifestBoundary}\r\nContent-Type: application/json\r\n\r\n`, 'utf-8'),
            manifestContent,
            Buffer.from(`\r\n--${manifestBoundary}--`, 'utf-8')
          ])

          const manifestRes = await fetchWithRetry(
            'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${cleanToken}`,
                'Content-Type': `multipart/related; boundary=${manifestBoundary}`
              },
              body: manifestMultipart
            }
          )

          // 4. Her iki dosya da başarıyla yüklendiğinde yedeklemeyi tamamen başarılı say
          if (!manifestRes.ok) {
            console.warn(
              '[Google Drive] Kısmi Başarısızlık: .temin yüklendi ancak manifest.json yüklenemedi.'
            )
            // Yedek + manifest tek başarı birimidir. Manifest yazılamadıysa
            // yetim .temin dosyası bulutta bırakılmaz; geri silinir.
            try {
              await fetchWithRetry(`https://www.googleapis.com/drive/v3/files/${uploadedFile.id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${cleanToken}` }
              })
            } catch (cleanupErr) {
              console.warn('[Google Drive] Yetim .temin dosyası silinemedi:', cleanupErr)
            }
            return {
              success: false,
              partial: true,
              rolledBack: true,
              error:
                'Yedekleme kısmi başarısız oldu: JSON manifesti yüklenemediği için .temin dosyası geri alındı. Bütünlük garantisi için lütfen tekrar deneyin.'
            }
          }

          // Prune older backups of this project asynchronously: keep only last 7 versions
          pruneOldBackups(cleanToken, folderId, rawBase, 7).catch((err) =>
            console.warn('[Google Drive] Eski yedekleri temizleme uyarısı:', err)
          )

          // Track backup history in SQLite database
          try {
            if (workspaceManager.isOpen()) {
              const db = workspaceManager.getDb()
              db.exec(`
              CREATE TABLE IF NOT EXISTS LOG_YedekGecmisi (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                hedef TEXT NOT NULL,
                dosya_adi TEXT NOT NULL,
                gdrive_file_id TEXT,
                boyut_bytes INTEGER,
                surum_no TEXT,
                tarih TEXT NOT NULL,
                aciklama TEXT
              );
            `)
              db.prepare(
                `
              INSERT INTO LOG_YedekGecmisi (hedef, dosya_adi, gdrive_file_id, boyut_bytes, surum_no, tarih, aciklama)
              VALUES (?, ?, ?, ?, ?, datetime('now', 'localtime'), ?)
            `
              ).run(
                'gdrive',
                backupFileName,
                uploadedFile.id,
                currentData.length,
                currentAppVersion,
                `Google Drive Bulut Yedeği [Manifest: ${manifest.backupId.slice(0, 8)}]`
              )
              db.prepare(
                `INSERT OR REPLACE INTO settings (key, value) VALUES ('lastGdriveSync', ?)`
              ).run(new Date().toISOString())
              db.prepare(
                `INSERT OR REPLACE INTO settings (key, value) VALUES ('lastGdriveSyncDevice', ?)`
              ).run(devInfo.deviceLabel)
              db.prepare(
                `INSERT OR REPLACE INTO settings (key, value) VALUES ('lastBackupFileName', ?)`
              ).run(backupFileName)
              db.prepare(
                `INSERT OR REPLACE INTO settings (key, value) VALUES ('lastBackupFileId', ?)`
              ).run(uploadedFile.id)
              db.prepare(
                `INSERT OR REPLACE INTO settings (key, value) VALUES ('lastBackupId', ?)`
              ).run(manifest.backupId)
              db.prepare(
                `INSERT OR REPLACE INTO settings (key, value) VALUES ('dbVersion', ?)`
              ).run(currentAppVersion)

              if (activeMeta) {
                activeMeta.last_backup_id = manifest.backupId
              }
              workspaceManager.save(true)
            }
          } catch (dbErr) {
            console.error('Failed to log backup history in DB:', dbErr)
          }

          workspaceManager.markSynced('gdrive')

          try {
            const syncMeta = workspaceManager.getMeta()
            const syncProjectKey = buildProjectKey(syncMeta?.project_id, filePath)
            const nowIso = new Date().toISOString()
            const contentHash = computeFileSha256(filePath)
            gdriveSyncStore.deleteConfig('disconnected_at')
            gdriveSyncStore.upsertProjectState({
              projectKey: syncProjectKey,
              filePath,
              lastSyncAt: nowIso,
              lastSyncDevice: devInfo.deviceLabel,
              lastSyncRevision: syncMeta?.data_revision ?? 1,
              contentHash,
              lastSyncHash: contentHash,
              lastBackupFileId: uploadedFile.id,
              lastBackupFileName: backupFileName,
              lastBackupId: manifest.backupId
            })
            gdriveSyncStore.recordBackupEvent({
              projectKey: syncProjectKey,
              fileName: backupFileName,
              gdriveFileId: uploadedFile.id,
              backupId: manifest.backupId,
              sizeBytes: currentData.length,
              sha256: manifest.sha256,
              appVersion: currentAppVersion,
              status: 'uploaded'
            })
          } catch (syncDbErr) {
            console.warn('[Google Drive] Harici gdrive-sync.sqlite güncellenemedi:', syncDbErr)
          }

          const successMsg = `${backupFileName} ve manifesti başarıyla Google Drive 'TEMIN_360_YEDEKLER' klasörüne yüklendi.`
          console.log(`[Google Drive] ${successMsg}`)

          broadcastGdriveStatus({
            status: 'synced',
            message: successMsg,
            fileId: uploadedFile.id,
            fileName: backupFileName
          })

          return {
            success: true,
            message: successMsg,
            fileId: uploadedFile.id,
            backupFileName,
            manifest
          }
        }

        // Fallback response if token not configured yet
        await new Promise((resolve) => setTimeout(resolve, 1000))
        return {
          success: true,
          message: `${fileName} dosyanız Google Drive yedeği için hazırlandı. (Ayarlar > Google Drive alanından Access Token girdiğinizde doğrudan bulut senkronizasyonu aktif olacaktır.)`
        }
      } catch (error: any) {
        console.error('Google Drive backup error:', error)
        const errMsg = error?.message || String(error)
        broadcastGdriveStatus({
          status: 'error',
          error: errMsg
        })
        return { success: false, error: errMsg }
      }
    }
  )

  ipcMain.handle('network:is-online', () => {
    return { online: isNetworkOnline() }
  })

  ipcMain.handle('workspace:list-gdrive-files', async (_, args?: { token?: string }) => {
    try {
      if (!isNetworkOnline()) {
        return {
          success: false,
          offline: true,
          error: 'İnternet bağlantısı yok (çevrimdışı mod).',
          files: []
        }
      }
      const db = workspaceManager.getDb()
      let token = args?.token
      if (!token) {
        token = readGdriveSecret(db, 'gdriveAccessToken') || undefined
        if (!token) {
          token = (await tryRefreshToken(db)) || undefined
        }
      }

      if (!token) {
        return {
          success: false,
          error:
            'Google Drive API Access Token bulunamadı. Lütfen Ayarlar > Google Drive alanından token tanımlayın.'
        }
      }

      let cleanToken = String(token)
        .trim()
        .replace(/^["']|["']$/g, '')
        .replace(/^Bearer\s+/i, '')
        .replace(/[\r\n\s]+/g, '')
      let folderId: string
      try {
        folderId = await getOrCreateAppFolder(cleanToken)
      } catch (err: any) {
        if (err.message?.includes('GDRIVE_TOKEN_EXPIRED') || err.message?.includes('401')) {
          console.log('[Google Drive list] Token expire, refresh deneniyor...')
          const newToken = await tryRefreshToken(db)
          if (newToken) {
            cleanToken = newToken
            folderId = await getOrCreateAppFolder(cleanToken)
          } else {
            return {
              success: false,
              error:
                'Google Drive erişim jetonunun süresi dolmuş veya geçersiz. Lütfen yeni Access Token girin ya da Refresh Token ve API ayarlarınızı kontrol edin.'
            }
          }
        } else {
          throw err
        }
      }

      const query = encodeURIComponent(`'${folderId}' in parents and trashed = false`)
      const fetchedFiles: any[] = []
      let pageToken: string | undefined = undefined
      let pageCount = 0

      do {
        pageCount++
        const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
        const listUrl = `https://www.googleapis.com/drive/v3/files?q=${query}&pageSize=100&fields=nextPageToken,files(id,name,size,mimeType,modifiedTime,createdTime,description,appProperties)&orderBy=modifiedTime%20desc${pageParam}`
        let res = await fetchWithRetry(listUrl, {
          headers: {
            Authorization: `Bearer ${cleanToken}`
          }
        })

        if (res.status === 401) {
          const newToken = await tryRefreshToken(db)
          if (newToken) {
            cleanToken = newToken
            res = await fetchWithRetry(listUrl, {
              headers: {
                Authorization: `Bearer ${cleanToken}`
              }
            })
          }
        }

        if (!res.ok) {
          const errText = await res.text()
          throw new Error(`Google Drive Dosyaları Listelenemedi (${res.status}): ${errText}`)
        }

        const data = (await res.json()) as { nextPageToken?: string; files?: any[] }
        if (data.files && Array.isArray(data.files)) {
          fetchedFiles.push(...data.files)
        }
        pageToken = data.nextPageToken
      } while (pageToken && pageCount < 100)

      if (pageToken) {
        console.warn(
          '[Google Drive] Dosya listeleme 100 sayfa (10.000 dosya) sınırına ulaştı, daha fazla dosya olabilir.'
        )
      }

      // Split into .temin backups and companion .json manifests
      const teminFiles = fetchedFiles.filter(
        (f: any) =>
          allExtensions.some((ext) => f.name?.toLowerCase().endsWith('.' + ext)) &&
          f.mimeType !== 'application/vnd.google-apps.folder'
      )
      const jsonFiles = fetchedFiles.filter(
        (f: any) =>
          f.name?.toLowerCase().endsWith('.json') &&
          f.mimeType !== 'application/vnd.google-apps.folder'
      )

      // Manifest eşleştirme haritası oluştur (targetFileId veya dosya adı bazında)
      const manifestByTargetId = new Map<string, any>()
      const manifestByBaseName = new Map<string, any>()

      for (const jf of jsonFiles) {
        const targetId = jf.appProperties?.targetFileId
        if (targetId) {
          manifestByTargetId.set(targetId, jf)
        }
        const baseName = jf.name?.replace(/\.json$/i, '').toLowerCase()
        if (baseName) {
          manifestByBaseName.set(baseName, jf)
        }
      }

      // Her .temin dosyasına eşleşen manifestini ve doğrulama durumunu bağla
      const validFiles = teminFiles.map((tf: any) => {
        const baseName = tf.name?.replace(/\.temin$/i, '').toLowerCase()
        const matchingJson =
          manifestByTargetId.get(tf.id) || (baseName ? manifestByBaseName.get(baseName) : undefined)

        let manifest: BackupManifest | null = null
        let isVerified = false

        if (matchingJson?.appProperties?.sha256) {
          const props = matchingJson.appProperties
          manifest = {
            manifestVersion: 1,
            backupId: props.backupId || '',
            projectId: props.projectId || '',
            fileName: tf.name,
            driveFileId: tf.id,
            sha256: props.sha256,
            fileSize: Number(tf.size) || 0,
            createdAt: tf.createdTime || matchingJson.createdTime || '',
            dataRevision: parseInt(props.dataRevision, 10) || 1,
            parentBackupId: props.parentBackupId || null,
            appVersion: props.appVersion || '',
            deviceId: props.deviceId || ''
          }
          isVerified = isBackupManifest(manifest)
        } else if (tf.appProperties?.sha256 && tf.appProperties?.projectId) {
          const props = tf.appProperties
          manifest = {
            manifestVersion: 1,
            backupId: props.backupId || '',
            projectId: props.projectId || '',
            fileName: tf.name,
            driveFileId: tf.id,
            sha256: props.sha256,
            fileSize: Number(tf.size) || 0,
            createdAt: tf.createdTime || '',
            dataRevision: parseInt(props.dataRevision, 10) || 1,
            parentBackupId: props.parentBackupId || null,
            appVersion: props.appVersion || '',
            deviceId: props.deviceId || ''
          }
          isVerified = isBackupManifest(manifest)
        }

        return {
          ...tf,
          manifest: isVerified ? manifest : null,
          manifestFileId: matchingJson?.id || null,
          manifestVerified: isVerified,
          isVerified
        }
      })

      return {
        success: true,
        files: validFiles,
        hasMore: Boolean(pageToken),
        dismissedFileIds: (() => {
          try {
            const meta = workspaceManager.getMeta()
            const pk = buildProjectKey(meta?.project_id, workspaceManager.getCurrentFilePath())
            return gdriveSyncStore.getDismissedFileIds(pk)
          } catch {
            return []
          }
        })()
      }
    } catch (error: any) {
      if (isOfflineError(error)) {
        console.warn('[Google Drive] Çevrimdışı olduğu için dosya listeleme atlandı.')
        return {
          success: false,
          offline: true,
          error: 'İnternet bağlantısı yok (çevrimdışı mod).',
          files: []
        }
      }
      console.error('Google Drive list error:', error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle(
    'workspace:download-gdrive-file',
    async (
      _,
      args: {
        fileId: string
        fileName: string
        token?: string
        overwriteActive?: boolean
        manifest?: BackupManifest
        manifestFileId?: string
      }
    ) => {
      try {
        let token = args.token
        const db = workspaceManager.getDb()
        if (!token) {
          token = readGdriveSecret(db, 'gdriveAccessToken') || undefined
          if (!token) {
            token = (await tryRefreshToken(db)) || undefined
          }
        }

        if (!token) {
          return {
            success: false,
            error:
              'Google Drive Access Token bulunamadı. Lütfen Ayarlar > Google Drive alanından token tanımlayın.'
          }
        }

        let cleanToken = String(token)
          .trim()
          .replace(/^["']|["']$/g, '')
          .replace(/^Bearer\s+/i, '')
          .replace(/[\r\n\s]+/g, '')

        // Security check: Only permit supported backup files
        if (!allExtensions.some((ext) => args.fileName.toLowerCase().endsWith('.' + ext))) {
          throw new Error(
            'Güvenlik Koruması: Sadece geçerli TEMİN 360 çalışma alanı yedekleri indirilebilir.'
          )
        }

        // Verify file belongs strictly to TEMIN_360_YEDEKLER folder
        let folderId: string
        try {
          folderId = await getOrCreateAppFolder(cleanToken)
        } catch (err: any) {
          if (err.message?.includes('GDRIVE_TOKEN_EXPIRED') || err.message?.includes('401')) {
            const newToken = await tryRefreshToken(db)
            if (newToken) {
              cleanToken = newToken
              folderId = await getOrCreateAppFolder(cleanToken)
            } else {
              throw err
            }
          } else {
            throw err
          }
        }

        let metaRes = await fetchWithRetry(
          `https://www.googleapis.com/drive/v3/files/${args.fileId}?fields=id,name,parents,mimeType,appProperties,size`,
          {
            headers: {
              Authorization: `Bearer ${cleanToken}`
            }
          }
        )

        if (metaRes.status === 401) {
          const newToken = await tryRefreshToken(db)
          if (newToken) {
            cleanToken = newToken
            metaRes = await fetchWithRetry(
              `https://www.googleapis.com/drive/v3/files/${args.fileId}?fields=id,name,parents,mimeType,appProperties,size`,
              {
                headers: {
                  Authorization: `Bearer ${cleanToken}`
                }
              }
            )
          }
        }

        let driveFileMeta: any = null
        if (metaRes.ok) {
          driveFileMeta = (await metaRes.json()) as {
            parents?: string[]
            mimeType?: string
            appProperties?: Record<string, string>
            size?: string
          }
          if (driveFileMeta.mimeType === 'application/vnd.google-apps.folder') {
            throw new Error('Güvenlik Koruması: Klasörler doğrudan indirilemez.')
          }
          if (driveFileMeta.parents && !driveFileMeta.parents.includes(folderId)) {
            throw new Error('Güvenlik Koruması: Bu dosya TEMIN_360_YEDEKLER klasörüne ait değil.')
          }
        }

        let res = await fetchWithRetry(
          `https://www.googleapis.com/drive/v3/files/${args.fileId}?alt=media`,
          {
            headers: {
              Authorization: `Bearer ${cleanToken}`
            }
          }
        )

        if (res.status === 401) {
          const newToken = await tryRefreshToken(db)
          if (newToken) {
            cleanToken = newToken
            res = await fetchWithRetry(
              `https://www.googleapis.com/drive/v3/files/${args.fileId}?alt=media`,
              {
                headers: {
                  Authorization: `Bearer ${cleanToken}`
                }
              }
            )
          }
        }

        if (!res.ok) {
          const errText = await res.text()
          throw new Error(`Google Drive İndirme Hatası (${res.status}): ${errText}`)
        }

        const arrayBuffer = await res.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)

        // 1. Temel ZIP başlık doğrulaması
        if (!buffer || buffer.length < 512 || buffer.subarray(0, 2).toString() !== 'PK') {
          throw new Error(
            'Güvenlik Hatası: İndirilen dosya geçerli bir TEMİN 360 arşivi değil veya bozuk (0 byte / geçersiz başlık).'
          )
        }

        // 2. Bütünlük ve Manifest Doğrulaması (SHA-256 + Boyut)
        let targetManifest: BackupManifest | null = args.manifest || null

        // Manifest parametresi gelmemişse eşleşen JSON dosyasını veya appProperties kontrol et
        if (!targetManifest && args.manifestFileId) {
          try {
            const mRes = await fetchWithRetry(
              `https://www.googleapis.com/drive/v3/files/${args.manifestFileId}?alt=media`,
              {
                headers: { Authorization: `Bearer ${cleanToken}` }
              }
            )
            if (mRes.ok) {
              const rawM = (await mRes.json()) as unknown
              if (isBackupManifest(rawM)) {
                targetManifest = rawM
              } else {
                throw new Error(
                  'İndirilen manifest dosyası geçerli bir BackupManifest şemasına uymuyor.'
                )
              }
            } else {
              throw new Error(`Manifest dosyası indirilemedi (HTTP ${mRes.status}).`)
            }
          } catch (mErr: any) {
            throw new Error(`Manifest yükleme/doğrulama hatası: ${mErr.message}`)
          }
        }

        // Eğer dosyanın kendi appProperties'inde sha256 varsa fallback olarak kullan
        if (!targetManifest && driveFileMeta?.appProperties?.sha256) {
          const p = driveFileMeta.appProperties
          targetManifest = {
            manifestVersion: 1,
            backupId: p.backupId || '',
            projectId: p.projectId || '',
            fileName: args.fileName,
            driveFileId: args.fileId,
            sha256: p.sha256,
            fileSize: Number(driveFileMeta.size) || buffer.length,
            createdAt: new Date().toISOString(),
            dataRevision: parseInt(p.dataRevision, 10) || 1,
            parentBackupId: p.parentBackupId || null,
            appVersion: p.appVersion || '',
            deviceId: p.deviceId || ''
          }
        }

        // 2. Doğrulama ve Güvenli Geri Yükleme (verifyAndRestoreBackupBuffer)
        const restoreResult = verifyAndRestoreBackupBuffer(buffer, {
          fileName: args.fileName,
          targetManifest,
          overwriteActive: args.overwriteActive,
          currentPath: workspaceManager.getCurrentFilePath(),
          destinationPath: join(
            homedir(),
            'Desktop',
            stripBackupTimestampFromFileName(args.fileName)
          )
        })

        const targetPath = restoreResult.targetPath

        // Open downloaded file as active workspace
        closeAllSecondaryWindows()
        const meta = workspaceManager.open(targetPath, true)

        try {
          const currentPath = workspaceManager.getCurrentFilePath()
          const activeMeta = workspaceManager.getMeta()
          const projectKey = buildProjectKey(activeMeta?.project_id, currentPath)
          const nowIso = new Date().toISOString()

          gdriveSyncStore.upsertProjectState({
            projectKey,
            filePath: currentPath,
            lastSyncAt: nowIso,
            lastSyncRevision: activeMeta?.data_revision ?? 1,
            contentHash: currentPath ? computeFileSha256(currentPath) : null,
            lastBackupFileId: args.fileId,
            lastBackupFileName: args.fileName,
            lastBackupId: targetManifest?.backupId || null
          })
          gdriveSyncStore.recordBackupEvent({
            projectKey,
            fileName: args.fileName,
            gdriveFileId: args.fileId,
            backupId: targetManifest?.backupId || null,
            sha256: targetManifest?.sha256 || null,
            appVersion: targetManifest?.appVersion || (app?.getVersion ? app.getVersion() : null),
            status: 'downloaded'
          })

          const newDb = workspaceManager.getDb()
          newDb
            .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('lastBackupFileId', ?)`)
            .run(args.fileId)
          newDb
            .prepare(
              `INSERT OR REPLACE INTO settings (key, value) VALUES ('lastBackupFileName', ?)`
            )
            .run(args.fileName)
          if (targetManifest?.backupId) {
            newDb
              .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('lastBackupId', ?)`)
              .run(targetManifest.backupId)
          }
          newDb
            .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('lastGdriveSync', ?)`)
            .run(nowIso)

          if (activeMeta && targetManifest?.backupId) {
            activeMeta.last_backup_id = targetManifest.backupId
          }
          workspaceManager.markSynced('gdrive')
          workspaceManager.save(true)
        } catch (dbErr) {
          console.warn('Could not update last backup file info in downloaded DB:', dbErr)
        }

        return {
          success: true,
          message: args.overwriteActive
            ? `${args.fileName} buluttan indirildi ve mevcut aktif çalışma dosyanız güncellendi.`
            : `${args.fileName} Google Drive'dan başarıyla indirildi ve çalışma alanı olarak açıldı.`,
          meta,
          filePath: targetPath,
          verifiedSha256: Boolean(targetManifest?.sha256),
          verifiedSize: Boolean(targetManifest?.fileSize),
          contentVerified: Boolean(targetManifest?.sha256)
        }
      } catch (error: any) {
        console.error('Google Drive download error:', error)
        return { success: false, error: error.message }
      }
    }
  )

  ipcMain.handle(
    'workspace:delete-gdrive-file',
    async (_, args: { fileId: string; fileName?: string; token?: string }) => {
      try {
        let token = args.token
        const db = workspaceManager.getDb()
        if (!token) {
          token = readGdriveSecret(db, 'gdriveAccessToken') || undefined
          if (!token) {
            token = (await tryRefreshToken(db)) || undefined
          }
        }

        if (!token) {
          return { success: false, error: 'Google Drive token bulunamadı.' }
        }

        const cleanToken = String(token)
          .trim()
          .replace(/^["']|["']$/g, '')
          .replace(/^Bearer\s+/i, '')
          .replace(/[\r\n\s]+/g, '')
        const folderId = await getOrCreateAppFolder(cleanToken)

        // Verify file is strictly in TEMIN_360_YEDEKLER folder
        let deletedFileName = args.fileName || null
        const metaRes = await fetchWithRetry(
          `https://www.googleapis.com/drive/v3/files/${args.fileId}?fields=id,name,parents`,
          { headers: { Authorization: `Bearer ${cleanToken}` } }
        )
        if (metaRes.ok) {
          const meta = (await metaRes.json()) as { name?: string; parents?: string[] }
          if (meta.parents && !meta.parents.includes(folderId)) {
            throw new Error(
              'Güvenlik Koruması: Yalnızca TEMIN_360_YEDEKLER klasöründeki yedekler silinebilir.'
            )
          }
          if (!deletedFileName && meta.name) {
            deletedFileName = meta.name
          }
        }

        const res = await fetchWithRetry(
          `https://www.googleapis.com/drive/v3/files/${args.fileId}`,
          {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${cleanToken}` }
          }
        )

        if (!res.ok && res.status !== 204 && res.status !== 404) {
          const errText = await res.text()
          throw new Error(`Silme hatası (${res.status}): ${errText}`)
        }

        // Eşleşen .json manifest dosyasını da temizle (hayalet manifest kalmasın)
        if (deletedFileName && deletedFileName.toLowerCase().endsWith('.temin')) {
          try {
            const manifestName = deletedFileName.replace(/\.temin$/i, '.json')
            const mq = encodeURIComponent(
              `'${folderId}' in parents and name = '${manifestName.replace(/'/g, "\\'")}' and trashed = false`
            )
            const mListRes = await fetchWithRetry(
              `https://www.googleapis.com/drive/v3/files?q=${mq}&fields=files(id,name)`,
              { headers: { Authorization: `Bearer ${cleanToken}` } }
            )
            if (mListRes.ok) {
              const mData = (await mListRes.json()) as { files?: Array<{ id: string }> }
              for (const mf of mData.files || []) {
                await fetchWithRetry(`https://www.googleapis.com/drive/v3/files/${mf.id}`, {
                  method: 'DELETE',
                  headers: { Authorization: `Bearer ${cleanToken}` }
                }).catch(() => {})
              }
            }
          } catch {
            // Manifest cleanup best-effort
          }
        }

        // Harici gdrive-sync.sqlite'a silindiğini kaydet ve eski referansı temizle
        try {
          const activeMeta = workspaceManager.getMeta()
          const projectKey = buildProjectKey(
            activeMeta?.project_id,
            workspaceManager.getCurrentFilePath()
          )
          gdriveSyncStore.markFileDismissed({
            gdriveFileId: args.fileId,
            fileName: deletedFileName,
            projectKey,
            reason: 'deleted'
          })
          gdriveSyncStore.clearDeletedFileFromProjectState(args.fileId)
          gdriveSyncStore.recordBackupEvent({
            projectKey,
            fileName: deletedFileName || args.fileId,
            gdriveFileId: args.fileId,
            status: 'deleted'
          })
        } catch (syncErr) {
          console.warn('[Google Drive] Silinen dosya harici DB kaydı güncellenemedi:', syncErr)
        }

        // Çalışma dosyası settings tablosundaki eski lastBackup referansını temizle
        try {
          const lastIdRow = db
            .prepare("SELECT value FROM settings WHERE key = 'lastBackupFileId'")
            .get() as { value?: string } | undefined
          if (lastIdRow?.value === args.fileId) {
            db.prepare(
              "DELETE FROM settings WHERE key IN ('lastBackupFileId', 'lastBackupFileName', 'lastBackupId')"
            ).run()
            workspaceManager.save(true)
          }
        } catch {
          // Non-fatal
        }

        return {
          success: true,
          deletedFileId: args.fileId,
          message: 'Yedek dosyası Google Drive üzerinden başarıyla silindi.'
        }
      } catch (err: any) {
        return { success: false, error: err.message }
      }
    }
  )

  // Harici gdrive-sync.sqlite durumunu sorgula
  ipcMain.handle('workspace:get-gdrive-state', async () => {
    try {
      const currentPath = workspaceManager.getCurrentFilePath()
      const activeMeta = workspaceManager.getMeta()
      const projectKey = buildProjectKey(activeMeta?.project_id, currentPath)
      const state = gdriveSyncStore.getProjectState(projectKey)
      const dismissedFileIds = gdriveSyncStore.getDismissedFileIds(projectKey)
      const knownBackupFileIds = gdriveSyncStore.getKnownBackupFileIds(projectKey)
      const disconnectedAt = gdriveSyncStore.getConfig('disconnected_at')
      const hasUnpushedChanges = currentPath
        ? gdriveSyncStore.hasUnpushedChanges({
            projectKey,
            filePath: currentPath,
            dataRevision: activeMeta?.data_revision ?? null
          })
        : false

      return {
        success: true,
        projectKey,
        state,
        dismissedFileIds,
        knownBackupFileIds,
        disconnectedAt,
        hasUnpushedChanges
      }
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || String(err),
        dismissedFileIds: [],
        knownBackupFileIds: [],
        hasUnpushedChanges: false
      }
    }
  })

  // Uzaktaki bir yedek için "bir daha güncel sürüm var diye gösterme"
  ipcMain.handle(
    'workspace:dismiss-gdrive-file',
    async (_, args: { fileId: string; fileName?: string; reason?: 'deleted' | 'dismissed' }) => {
      try {
        if (!args?.fileId) {
          return { success: false, error: 'Dosya kimliği (fileId) gerekli.' }
        }
        const activeMeta = workspaceManager.getMeta()
        const projectKey = buildProjectKey(
          activeMeta?.project_id,
          workspaceManager.getCurrentFilePath()
        )
        gdriveSyncStore.markFileDismissed({
          gdriveFileId: args.fileId,
          fileName: args.fileName || null,
          projectKey,
          reason: args.reason || 'dismissed'
        })
        return { success: true }
      } catch (err: any) {
        return { success: false, error: err?.message || String(err) }
      }
    }
  )

  // Google Drive bağlantısını ve ayarlarını tamamen kaldır/temizle
  ipcMain.handle('workspace:disconnect-gdrive', async () => {
    try {
      cachedAppFolderId = null

      const keysToClear = [
        'gdriveAccessToken',
        'gdriveRefreshToken',
        'gdriveClientId',
        'gdriveClientSecret',
        'lastGdriveSync',
        'lastGdriveSyncDevice',
        'lastGdriveSyncRevision',
        'lastGdriveSyncHash',
        'lastBackupFileId',
        'lastBackupFileName',
        'lastBackupId'
      ]

      for (const key of [
        'gdriveAccessToken',
        'gdriveRefreshToken',
        'gdriveClientId',
        'gdriveClientSecret'
      ]) {
        try {
          localSecretVault.deleteSecret(key)
        } catch {
          // ignore
        }
      }

      try {
        const db = workspaceManager.getDb()
        const placeholders = keysToClear.map(() => '?').join(', ')
        db.prepare(`DELETE FROM settings WHERE key IN (${placeholders})`).run(...keysToClear)
        workspaceManager.save(true)
      } catch {
        // Workspace kapalı olabilir
      }

      gdriveSyncStore.resetAllStateOnDisconnect()
      broadcastGdriveStatus({ status: 'skipped', message: 'Google Drive bağlantısı kaldırıldı.' })
      return { success: true, message: 'Google Drive bağlantısı ve senkronizasyon kayıtları temizlendi.' }
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) }
    }
  })
}
