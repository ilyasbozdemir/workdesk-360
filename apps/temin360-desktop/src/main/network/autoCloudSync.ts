import fs from 'fs'
import { basename } from 'path'
import crypto from 'crypto'
import { app } from 'electron'
import nodemailer from 'nodemailer'
import { workspaceManager } from '../database/workspace'
import {
  buildProjectKey,
  computeFileSha256,
  gdriveSyncStore
} from '../database/gdriveSyncDb'
import { getSetting, getSmtpProfileConfig } from '../utils/settingsHelper'
import { getDeviceInfo } from '../utils/deviceInfo'
import { getAnonymousDeviceId } from '../utils/anonymousDevice'
import type { BackupManifest } from '../../shared/types/backupManifest'
import { evaluateUploadConflict, summarizeRemoteBackups, type RemoteBackupFile } from '../ipc/workspace/gdriveConflict'
import { markDevicePresenceOffline } from '../ipc/workspace/devicePresenceService'

export async function performAutoCloudSync(): Promise<void> {
  try {
    const db = workspaceManager.getDb()
    if (!db) return
    const urlRow = db.prepare("SELECT value FROM settings WHERE key = 'sync_server_url'").get() as
      | { value: string }
      | undefined

    const syncUrl = urlRow?.value
    const syncToken = getSetting('sync_server_token')

    let dosyalar: unknown[] = []
    const dCheck = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='dosyalar'")
      .get()
    if (dCheck) {
      dosyalar = db.prepare('SELECT * FROM dosyalar LIMIT 100').all()
    }

    // 1. Bulut API Eşitlemesi (Yalnızca hem URL hem geçerli yetki jetonu tanımlanmışsa çalışır)
    if (syncUrl && syncToken) {
      const cleanUrl = String(syncUrl).trim().replace(/\/+$/, '')
      const fullUrl = `${cleanUrl}/api/sync`

      await fetch(fullUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${syncToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'auto-sync-on-close',
          dosyalar,
          syncedAt: new Date().toISOString()
        })
      }).catch(() => {})
    }

    // 2. Otomatik E-Posta Yedeklemesi (Dosyada güncelleme varsa SMTP üzerinden yollar)
    try {
      if (!workspaceManager.hasChanges('email')) {
        console.log(
          '[AutoCloudSync] Dosyada değişiklik bulunmadığı için otomatik e-posta gönderimi atlandı.'
        )
      } else {
        const smtp = getSmtpProfileConfig('backup')

        if (smtp.host && smtp.user && smtp.pass) {
          const transporter = nodemailer.createTransport({
            host: smtp.host,
            port: smtp.port,
            secure: smtp.secure,
            auth: {
              user: smtp.user,
              pass: smtp.pass
            }
          })

          const curFile = workspaceManager.getCurrentFilePath()
          const attachments =
            curFile && fs.existsSync(curFile)
              ? [{ filename: basename(curFile), path: curFile }]
              : []

          await transporter.sendMail({
            from: `"TEMİN 360 Otomatik Kapanış Yedeği" <${smtp.user}>`,
            to: smtp.receiver || smtp.user,
            subject: `TEMİN 360 Otomatik Veritabanı Yedeği - ${new Date().toLocaleDateString('tr-TR')}`,
            text: `Uygulama kapatılırken otomatik veritabanı yedeğiniz alınmıştır.\nAktarılan dosya sayısı: ${dosyalar.length}\nTarih: ${new Date().toLocaleString('tr-TR')}`,
            attachments
          })
          workspaceManager.markSynced('email')
        }
      }
    } catch (mailErr) {
      // Non-blocking mail fail-safe
      console.warn(
        '[AutoCloudSync] Kapanış e-posta yedeği gönderilemedi:',
        mailErr instanceof Error ? mailErr.message : 'SMTP_ERROR'
      )
    }

    // 3. Otomatik Google Drive Bulut Yedeklemesi (Dosyada güncelleme varsa son 7 sürümü saklar ve eskileri temizler)
    try {
      const curFileForCheck = workspaceManager.getCurrentFilePath()
      const metaForCheck = workspaceManager.getMeta()
      const projectKeyForSync = buildProjectKey(metaForCheck?.project_id, curFileForCheck)
      const isDisconnected = Boolean(gdriveSyncStore.getConfig('disconnected_at'))
      const hasExternalChanges =
        curFileForCheck && fs.existsSync(curFileForCheck)
          ? gdriveSyncStore.hasUnpushedChanges({
              projectKey: projectKeyForSync,
              filePath: curFileForCheck,
              dataRevision: metaForCheck?.data_revision ?? null
            })
          : false

      if (isDisconnected) {
        console.log(
          '[AutoCloudSync] Google Drive bağlantısı kaldırıldığı için otomatik yükleme atlandı.'
        )
      } else if (!hasExternalChanges && !workspaceManager.hasChanges('gdrive')) {
        console.log(
          '[AutoCloudSync] Harici gdrive-sync.sqlite kaydına göre değişiklik yok; Google Drive yüklemesi atlandı.'
        )
      } else {
        let token = getSetting('gdriveAccessToken') || undefined
        if (!token) {
          try {
            const refreshVal = getSetting('gdriveRefreshToken')
            const clientIdVal = getSetting('gdriveClientId')
            const clientSecretVal = getSetting('gdriveClientSecret')
            if (refreshVal && clientIdVal && clientSecretVal) {
              const res = await fetch('https://oauth2.googleapis.com/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                  client_id: clientIdVal.trim(),
                  client_secret: clientSecretVal.trim(),
                  refresh_token: refreshVal.trim(),
                  grant_type: 'refresh_token'
                }).toString()
              })
              if (res.ok) {
                const data = (await res.json()) as { access_token?: string }
                if (data.access_token) {
                  token = data.access_token
                  const { localSecretVault } = await import('../security/localSecretVault')
                  localSecretVault.setSecret('gdriveAccessToken', token)
                }
              }
            }
          } catch (tErr) {
            console.warn('[AutoCloudSync] Token refresh error:', tErr)
          }
        }
        const curFile = workspaceManager.getCurrentFilePath()
        if (token && curFile && fs.existsSync(curFile)) {
          const cleanToken = String(token)
            .trim()
            .replace(/^["']|["']$/g, '')
            .replace(/^Bearer\s+/i, '')
            .replace(/[\r\n\s]+/g, '')

          // Find or create TEMIN_360_YEDEKLER folder (eski Türkçe isimli klasörü de tanı)
          const folderName = 'TEMIN_360_YEDEKLER'
          const folderQuery = encodeURIComponent(
            `mimeType = 'application/vnd.google-apps.folder' and (name = 'TEMIN_360_YEDEKLER' or name = 'TEMIN_360_YEDEKLERİ') and trashed = false`
          )
          let folderId = ''
          const searchRes = await fetch(
            `https://www.googleapis.com/drive/v3/files?q=${folderQuery}&fields=files(id,name)`,
            {
              headers: { Authorization: `Bearer ${cleanToken}` }
            }
          )
          if (searchRes.ok) {
            const sData = (await searchRes.json()) as { files?: Array<{ id: string }> }
            if (sData.files && sData.files.length > 0) folderId = sData.files[0].id
          }
          if (!folderId) {
            const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${cleanToken}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                name: folderName,
                mimeType: 'application/vnd.google-apps.folder',
                description: 'TEMİN 360 Otomatik Kapanış Bulut Yedekleri'
              })
            })
            if (createRes.ok) {
              const cData = (await createRes.json()) as { id: string }
              folderId = cData.id
            }
          }

          if (folderId) {
            const fileName = basename(curFile)
            const fileData = fs.readFileSync(curFile)
            const now = new Date()
            const pad = (n: number): string => String(n).padStart(2, '0')
            const dateStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
            const timeStr = `${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`
            const rawBase = fileName
              .replace(/\.temin$/i, '')
              .replace(/_\d{4}[-_.]\d{2}[-_.]\d{2}(?:[-_.T]\d{2}[-_.]\d{2}(?:[-_.]\d{2})?)?$/, '')
            const backupFileName = `${rawBase}_${dateStr}_${timeStr}.temin`

            const currentAppVersion = app?.getVersion ? app.getVersion() : '1.0.0'
            const activeMeta = workspaceManager.getMeta()
            const devInfo = getDeviceInfo()
            const anonymousDeviceId = getAnonymousDeviceId()
            const sha256 = crypto.createHash('sha256').update(fileData).digest('hex')

            // 0. Kapanış öncesi #114 çakışma koruması: Eski cihazın kapanması yeni verinin üzerine yazamaz!
            const projectIdForCheck = activeMeta?.project_id || ''
            if (projectIdForCheck) {
              try {
                const listQ = encodeURIComponent(
                  `'${folderId}' in parents and trashed = false`
                )
                const listRes = await fetch(
                  `https://www.googleapis.com/drive/v3/files?q=${listQ}&fields=nextPageToken,files(id,name,createdTime,modifiedTime,appProperties)&pageSize=200&orderBy=createdTime desc`,
                  { headers: { Authorization: `Bearer ${cleanToken}` } }
                )
                if (listRes.ok) {
                  const listData = (await listRes.json()) as {
                    nextPageToken?: string
                    files?: RemoteBackupFile[]
                  }
                  const remoteSummary = summarizeRemoteBackups(
                    listData.files || [],
                    projectIdForCheck,
                    { requireExistingTarget: !listData.nextPageToken }
                  )
                  const conflictEval = evaluateUploadConflict({
                    localRevision: activeMeta?.data_revision || 1,
                    localLastBackupId: activeMeta?.last_backup_id || null,
                    localDeviceId: anonymousDeviceId,
                    remote: remoteSummary
                  })
                  if (conflictEval.conflict) {
                    console.warn(
                      `[AutoCloudSync] Kapanış GDrive yüklemesi çakışma korumasıyla durduruldu (reason=${conflictEval.reason}).`
                    )
                    await markDevicePresenceOffline()
                    return
                  }
                } else {
                  // Fail-closed: bulut durumu doğrulanamıyorsa üzerine yazma
                  console.warn('[AutoCloudSync] Bulut durumu doğrulanamadı; kapanış yüklemesi güvenli biçimde atlandı.')
                  await markDevicePresenceOffline()
                  return
                }
              } catch {
                console.warn('[AutoCloudSync] Bulut ön kontrolü başarısız; kapanış yüklemesi güvenli biçimde atlandı.')
                await markDevicePresenceOffline()
                return
              }
            }

            // 1. Anonim Manifest Oluştur (Teknik metadata, kişisel/kurumsal veri içermez)
            const manifest: BackupManifest = {
              manifestVersion: 1,
              backupId: crypto.randomUUID(),
              projectId: activeMeta?.project_id || crypto.randomUUID(),
              fileName: backupFileName,
              sha256,
              fileSize: fileData.length,
              createdAt: new Date().toISOString(),
              dataRevision: activeMeta?.data_revision || 1,
              parentBackupId: activeMeta?.last_backup_id || null,
              appVersion: currentAppVersion,
              deviceId: anonymousDeviceId
            }

            // 2. Önce asıl .temin yedeğini Google Drive'a yükle
            const boundary = '--------------------------' + Date.now().toString(16)
            const teminMetadata = JSON.stringify({
              name: backupFileName,
              description: `TEMİN 360 Kapanış Otomatik Yedeği (${dateStr} ${timeStr.replace('-', ':')})`,
              parents: [folderId],
              appProperties: {
                backupId: manifest.backupId,
                projectId: manifest.projectId,
                sha256: manifest.sha256,
                dataRevision: String(manifest.dataRevision),
                appVersion: currentAppVersion,
                deviceId: anonymousDeviceId,
                projectRoot: rawBase
              }
            })

            const metadataBuffer = Buffer.from(
              `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${teminMetadata}\r\n`,
              'utf-8'
            )
            const fileHeaderBuffer = Buffer.from(
              `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`,
              'utf-8'
            )
            const closingBuffer = Buffer.from(`\r\n--${boundary}--`, 'utf-8')
            const multipartBody = Buffer.concat([
              metadataBuffer,
              fileHeaderBuffer,
              fileData,
              closingBuffer
            ])

            const uploadRes = await fetch(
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

            if (uploadRes.ok) {
              const uploadedFile = (await uploadRes.json()) as { id?: string }
              if (uploadedFile?.id) {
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
                    deviceId: anonymousDeviceId
                  }
                })
                const manifestContent = Buffer.from(JSON.stringify(manifest, null, 2), 'utf-8')
                const manifestMultipart = Buffer.concat([
                  Buffer.from(
                    `--${manifestBoundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${manifestMetaJson}\r\n`,
                    'utf-8'
                  ),
                  Buffer.from(
                    `--${manifestBoundary}\r\nContent-Type: application/json\r\n\r\n`,
                    'utf-8'
                  ),
                  manifestContent,
                  Buffer.from(`\r\n--${manifestBoundary}--`, 'utf-8')
                ])

                let manifestRes: Response | null = null
                try {
                  manifestRes = await fetch(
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
                } catch (manifestErr) {
                  console.warn(
                    '[AutoCloudSync] Manifest yükleme isteği başarısız:',
                    manifestErr instanceof Error ? manifestErr.message : String(manifestErr)
                  )
                }

                // 4. Her iki dosya da başarıyla yüklendiğinde yedeklemeyi başarılı say; aksi halde yetim .temin'i geri sil
                if (manifestRes?.ok && db) {
                  try {
                    db.prepare(
                      `INSERT INTO LOG_YedekGecmisi (hedef, dosya_adi, gdrive_file_id, boyut_bytes, surum_no, tarih, aciklama)
                       VALUES (?, ?, ?, ?, ?, datetime('now', 'localtime'), ?)`
                    ).run(
                      'gdrive',
                      backupFileName,
                      uploadedFile.id,
                      fileData.length,
                      currentAppVersion,
                      `Google Drive Kapanış Otomatik Yedeği [Manifest: ${manifest.backupId.slice(0, 8)}]`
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

                    if (activeMeta) {
                      activeMeta.last_backup_id = manifest.backupId
                    }
                    workspaceManager.save(true)
                    workspaceManager.markSynced('gdrive')

                    gdriveSyncStore.upsertProjectState({
                      projectKey: projectKeyForSync,
                      filePath: curFile,
                      lastSyncAt: new Date().toISOString(),
                      lastSyncDevice: devInfo.deviceLabel,
                      lastSyncRevision: activeMeta?.data_revision ?? 1,
                      contentHash: computeFileSha256(curFile),
                      lastSyncHash: sha256,
                      lastBackupFileId: uploadedFile.id,
                      lastBackupFileName: backupFileName,
                      lastBackupId: manifest.backupId
                    })
                    gdriveSyncStore.recordBackupEvent({
                      projectKey: projectKeyForSync,
                      fileName: backupFileName,
                      gdriveFileId: uploadedFile.id,
                      backupId: manifest.backupId,
                      sizeBytes: fileData.length,
                      sha256,
                      appVersion: currentAppVersion,
                      status: 'uploaded'
                    })
                  } catch (dbErr) {
                    console.warn('[AutoCloudSync] Could not save backup settings:', dbErr)
                  }
                } else {
                  console.warn(
                    '[AutoCloudSync] Kısmi Başarısızlık: .temin yüklendi ancak manifest yüklenemedi; yetim .temin temizleniyor.'
                  )
                  await fetch(
                    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploadedFile.id)}`,
                    {
                      method: 'DELETE',
                      headers: { Authorization: `Bearer ${cleanToken}` }
                    }
                  ).catch(() => {})
                }
              }
            }

            // Prune: keep last 7 versions of THIS project (.temin ve .json eşlerini temizle)
            const qList = encodeURIComponent(`'${folderId}' in parents and trashed = false`)
            const allFiles: Array<{
              id: string
              name?: string
              appProperties?: Record<string, string>
            }> = []
            let pageToken: string | undefined = undefined
            let page = 0
            let listOk = true
            do {
              page++
              const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
              const listRes = await fetch(
                `https://www.googleapis.com/drive/v3/files?q=${qList}&pageSize=200&fields=nextPageToken,files(id,name,modifiedTime,createdTime,appProperties)&orderBy=modifiedTime%20desc${pageParam}`,
                {
                  headers: { Authorization: `Bearer ${cleanToken}` }
                }
              )
              if (!listRes.ok) {
                listOk = false
                break
              }
              const lData = (await listRes.json()) as {
                nextPageToken?: string
                files?: Array<{
                  id: string
                  name?: string
                  appProperties?: Record<string, string>
                }>
              }
              if (Array.isArray(lData.files)) {
                allFiles.push(...lData.files)
              }
              pageToken = lData.nextPageToken
            } while (pageToken && page < 5)

            if (listOk) {
              const cleanRoot = rawBase.trim().toLowerCase()
              const escaped = cleanRoot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
              const teminPattern = new RegExp(
                `^${escaped}(?:[-_.]\\d{4}[-_.]\\d{2}[-_.]\\d{2}(?:[-_.T]\\d{2}[-_.]\\d{2}(?:[-_.]\\d{2})?)?|_surum\\s*#?\\d+)?\\.temin$`,
                'i'
              )

              const liveTeminIds = new Set(
                allFiles
                  .filter((f) => f.name?.toLowerCase().endsWith('.temin'))
                  .map((f) => f.id)
              )
              const projectTeminFiles = allFiles.filter((f) =>
                f.name ? teminPattern.test(f.name.trim().toLowerCase()) : false
              )

              const deletedTeminIds = new Set<string>()
              if (projectTeminFiles.length > 7) {
                const toDelTemin = projectTeminFiles.slice(7)
                for (const f of toDelTemin) {
                  // .temin dosyasını sil
                  const delRes = await fetch(
                    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(f.id)}`,
                    {
                      method: 'DELETE',
                      headers: { Authorization: `Bearer ${cleanToken}` }
                    }
                  ).catch(() => null)
                  if (delRes && (delRes.ok || delRes.status === 404)) {
                    deletedTeminIds.add(f.id)
                  }

                  // Eşleşen .json manifest dosyalarını hem targetFileId hem dosya adına göre sil
                  const matchingJsonName = (f.name || '')
                    .replace(/\.temin$/i, '.json')
                    .toLowerCase()
                  const matchingJsons = allFiles.filter((jf) => {
                    if (!jf.name?.toLowerCase().endsWith('.json')) return false
                    return (
                      jf.appProperties?.targetFileId === f.id ||
                      jf.name.trim().toLowerCase() === matchingJsonName
                    )
                  })
                  for (const matchingJson of matchingJsons) {
                    await fetch(
                      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(matchingJson.id)}`,
                      {
                        method: 'DELETE',
                        headers: { Authorization: `Bearer ${cleanToken}` }
                      }
                    ).catch(() => {})
                  }
                }
              }

              // Liste eksiksizse hedef .temin dosyası artık bulunmayan yetim .json manifestleri temizle
              if (!pageToken) {
                const remainingLiveIds = new Set(
                  Array.from(liveTeminIds).filter((id) => !deletedTeminIds.has(id))
                )
                const orphanJsons = allFiles.filter((jf) => {
                  if (!jf.name?.toLowerCase().endsWith('.json')) return false
                  const targetId = jf.appProperties?.targetFileId
                  if (!targetId || remainingLiveIds.has(targetId)) return false
                  return jf.name.trim().toLowerCase().startsWith(cleanRoot)
                })
                for (const orphan of orphanJsons) {
                  await fetch(
                    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(orphan.id)}`,
                    {
                      method: 'DELETE',
                      headers: { Authorization: `Bearer ${cleanToken}` }
                    }
                  ).catch(() => {})
                }
              }
            }
          }
        }
      }
    } catch (gdriveErr) {
      // Non-blocking gdrive fail-safe
      console.warn(
        '[AutoCloudSync] Kapanış Google Drive yedeklemesi sırasında hata:',
        gdriveErr instanceof Error ? gdriveErr.message : String(gdriveErr)
      )
    }

    // Kapanışta bu cihazın aktiflik kaydını zarifçe çevrimdışı işaretle
    await markDevicePresenceOffline()
  } catch {
    // Non-blocking fail-safe
  }
}
