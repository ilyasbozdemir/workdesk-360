import AdmZip from 'adm-zip'
import Database from 'better-sqlite3'
import { app, BrowserWindow } from 'electron'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { initializeDatabase } from '../index'
import {
  runMigrations,
  getAppSchemaMax,
  getPendingMigrations,
  schema,
  AuditChainService,
  AuditIntegrityVerifier,
  isEncryptedAttachmentBuffer,
  encryptAttachmentBuffer,
  encryptExistingDatabaseRecords,
  isEncryptedPackageBuffer,
  parseEncryptedPackageHeader,
  encryptPackageBuffer,
  decryptPackageBuffer,
  isLegacyInsecureAppVersion,
  MIN_SECURE_APP_VERSION,
  type DerivedWorkspaceKeys
} from '@dt/database'
import { workspaceKeyring } from '../../security/workspaceKeyring'
import tasinirKodlariSeed from '../seed/tasinir_kodlari.json'
import { allExtensions, defaultFormat } from '../../config/fileFormats'
import {
  WorkspaceMeta,
  WorkspacePackageFormat,
  MutationSummaryItem,
  calculateIntegrityHash,
  calculateSecuritySignature,
  normalizeMeta,
  extractDbInfo,
  TABLE_FRIENDLY_NAMES
} from './types'
import { ensureSchemaIntegrity } from './schemaIntegrity'
import { seedTemplates } from './templateSeeder'
import { registerSqliteTextFunctions } from '@temin360/direct-procurement-core'

/**
 * Atomically replaces destPath with sourcePath with Windows retry and safety backup.
 * 1. Creates a safety backup of destPath if it exists.
 * 2. Renames sourcePath to destPath with retry on Windows EPERM/EBUSY.
 * 3. If replace fails, restores destPath from the safety backup.
 * 4. On success, removes the temporary safety backup.
 */
export function atomicReplaceWorkspaceFile(
  sourcePath: string,
  destPath: string,
  maxRetries: number = 10,
  postReplaceValidate?: (targetPath: string) => void
): void {
  const destDir = path.dirname(destPath)
  const destExists = fs.existsSync(destPath)
  const backupPath = path.join(
    destDir,
    `.${path.basename(destPath)}.bak.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`
  )
  let backupCreated = false

  if (destExists) {
    try {
      fs.copyFileSync(destPath, backupPath)
      if (!fs.existsSync(backupPath) || fs.statSync(backupPath).size === 0) {
        throw new Error('Güvenlik yedeği kopyası oluşturulamadı veya boş.')
      }
      backupCreated = true
    } catch (bakErr: unknown) {
      const msg = bakErr instanceof Error ? bakErr.message : String(bakErr)
      throw new Error(`Hedef dosya için güvenlik yedeği alınamadı: ${msg}. Kaydetme iptal edildi.`)
    }
  }

  let replaced = false
  let lastError: Error | null = null

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      fs.renameSync(sourcePath, destPath)
      replaced = true
      break
    } catch (err: unknown) {
      const errObj = err as NodeJS.ErrnoException
      lastError = err instanceof Error ? err : new Error(String(err))
      if (errObj.code === 'EPERM' || errObj.code === 'EBUSY' || errObj.code === 'EACCES') {
        if (attempt < maxRetries) {
          const delay = Math.min(25 * Math.pow(1.5, attempt - 1), 400)
          try {
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delay)
          } catch {
            const s = Date.now()
            while (Date.now() - s < delay) {
              /* wait */
            }
          }
          continue
        }
      }
      break
    }
  }

  if (!replaced) {
    const destOldTmp = `${destPath}.old.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`
    try {
      if (fs.existsSync(destPath)) {
        fs.renameSync(destPath, destOldTmp)
      }
      fs.renameSync(sourcePath, destPath)
      if (fs.existsSync(destOldTmp)) {
        try {
          fs.unlinkSync(destOldTmp)
        } catch {
          /* ignore old tmp cleanup */
        }
      }
      replaced = true
    } catch (fallbackErr: unknown) {
      // 1. Try restoring from destOldTmp if it exists and destPath is missing/empty
      if (
        fs.existsSync(destOldTmp) &&
        fs.statSync(destOldTmp).size > 0 &&
        (!fs.existsSync(destPath) || fs.statSync(destPath).size === 0)
      ) {
        try {
          fs.copyFileSync(destOldTmp, destPath)
        } catch {
          /* fallback to backupPath */
        }
      }

      // 2. Restore destPath from backupPath if target was removed or damaged
      if (
        backupCreated &&
        fs.existsSync(backupPath) &&
        (!fs.existsSync(destPath) || fs.statSync(destPath).size === 0)
      ) {
        try {
          fs.copyFileSync(backupPath, destPath)
        } catch {
          /* ignore restore error */
        }
      }

      const primaryErr =
        lastError || (fallbackErr instanceof Error ? fallbackErr : new Error(String(fallbackErr)))
      const backupInfo =
        backupCreated && fs.existsSync(backupPath) ? ` Güvenlik yedeği korundu: ${backupPath}.` : ''
      const err = new Error(
        `Dosya atomik olarak değiştirilemedi: ${primaryErr.message}.${backupInfo}`
      )
      Object.assign(err, {
        code: (primaryErr as NodeJS.ErrnoException).code,
        originalError: primaryErr,
        backupPath: backupCreated ? backupPath : undefined
      })
      throw err
    }
  }

  // Post-replacement validation before safety backup cleanup:
  // If validation fails, restore original destPath from backupPath so original file remains intact!
  if (postReplaceValidate) {
    try {
      postReplaceValidate(destPath)
    } catch (valErr: unknown) {
      const msg = valErr instanceof Error ? valErr.message : String(valErr)
      if (backupCreated && fs.existsSync(backupPath)) {
        try {
          fs.copyFileSync(backupPath, destPath)
          try {
            fs.unlinkSync(backupPath)
          } catch {
            /* ignore backup cleanup error */
          }
          throw new Error(
            `Hedef dosya doğrulanamadı ve orijinal dosya güvenlik yedeğinden geri yüklendi: ${msg}`
          )
        } catch (restoreErr: unknown) {
          if (
            restoreErr instanceof Error &&
            restoreErr.message.includes('güvenlik yedeğinden geri yüklendi')
          ) {
            throw restoreErr
          }
          const restoreMsg = restoreErr instanceof Error ? restoreErr.message : String(restoreErr)
          throw new Error(
            `KRİTİK HATA: Hedef dosya doğrulanamadı ve güvenlik yedeğinden geri yüklenirken hata oluştu: ${restoreMsg}. Orijinal veriniz şu yedek dosyasında korundu: ${backupPath}. Doğrulama hatası: ${msg}`
          )
        }
      }
      throw new Error(`Hedef dosya doğrulanamadı: ${msg}`)
    }
  }

  // Clean up backup file ONLY upon successful replacement AND successful validation
  if (backupCreated && fs.existsSync(backupPath)) {
    try {
      fs.unlinkSync(backupPath)
    } catch {
      /* ignore backup cleanup */
    }
  }
}

export interface StaleArtifactCleanupResult {
  removedTempFiles: string[]
  recoveryBackups: string[]
}

/**
 * Cleans up stale `.tmp.*` / `.old.*` artifacts left behind by an unexpected crash or power loss
 * next to a `.temin` workspace file. Recovery `.bak.*` files are never deleted automatically;
 * they are returned so the caller/UI can surface them if recovery is needed.
 */
export function cleanupStaleWorkspaceArtifacts(
  targetPath: string,
  maxAgeMs: number = 10 * 60 * 1000
): StaleArtifactCleanupResult {
  const result: StaleArtifactCleanupResult = { removedTempFiles: [], recoveryBackups: [] }
  const dir = path.dirname(targetPath)
  const baseName = path.basename(targetPath)
  if (!fs.existsSync(dir)) return result

  const now = Date.now()
  let entries: string[]
  try {
    entries = fs.readdirSync(dir)
  } catch {
    return result
  }

  for (const name of entries) {
    const isWorkspaceTemp =
      name.startsWith(`.${baseName}.tmp.`) || name.startsWith(`${baseName}.old.`)
    const isWorkspaceBak = name.startsWith(`.${baseName}.bak.`)
    if (!isWorkspaceTemp && !isWorkspaceBak) continue

    const fullPath = path.join(dir, name)
    let stat: fs.Stats
    try {
      stat = fs.statSync(fullPath)
    } catch {
      continue
    }
    if (!stat.isFile()) continue

    if (isWorkspaceBak) {
      if (now - stat.mtimeMs >= maxAgeMs) {
        result.recoveryBackups.push(fullPath)
      }
      continue
    }

    if (now - stat.mtimeMs >= maxAgeMs) {
      try {
        fs.unlinkSync(fullPath)
        result.removedTempFiles.push(fullPath)
      } catch {
        /* best-effort cleanup */
      }
    }
  }

  return result
}

const SQLITE_MAGIC_HEADER = Buffer.from('SQLite format 3\0', 'ascii')

function hasSqliteMagicHeader(filePath: string): boolean {
  let fd: number | null = null
  try {
    fd = fs.openSync(filePath, 'r')
    const header = Buffer.alloc(16)
    const bytesRead = fs.readSync(fd, header, 0, 16, 0)
    return bytesRead === 16 && header.equals(SQLITE_MAGIC_HEADER)
  } catch {
    return false
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd)
      } catch {
        /* ignore */
      }
    }
  }
}

export class DtmWorkspace {
  private tempDir: string
  private previewCacheDir: string | null = null
  private db: Database.Database | null = null
  private currentFilePath: string | null = null
  private meta: WorkspaceMeta | null = null
  private initialHash: string = ''
  private initialDataVersion: number = 0
  private lastSyncedGdriveRevision: number | null = null
  private lastSyncedGdriveHash: string | null = null
  private lastSyncedEmailRevision: number | null = null
  private lastSyncedEmailHash: string | null = null
  private sessionMutationCount: number = 0
  private userMutationCount: number = 0
  private isDirty: boolean = false
  private mutationMap: Map<string, MutationSummaryItem> = new Map()
  private lastMutationTime: string | null = null
  private isReadOnly: boolean = false
  private isTampered: boolean = false
  private tamperReason: string | null = null

  constructor() {
    this.tempDir = path.join(
      app.getPath('userData'),
      'dtm_temp',
      `${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    )
  }

  /**
   * Ölü süreçlerden (çökme / elektrik kesintisi) geride kalmış `userData/dtm_temp/<pid>_*`
   * geçici dizinlerini güvenli biçimde temizler.
   */
  private cleanupOrphanedTempDirs(): void {
    try {
      const rootDir = path.join(app.getPath('userData'), 'dtm_temp')
      if (!fs.existsSync(rootDir)) return
      const currentBase = path.basename(this.tempDir)
      for (const name of fs.readdirSync(rootDir)) {
        if (name === currentBase) continue
        const m = /^(\d+)_/.exec(name)
        if (!m) continue
        const pid = parseInt(m[1]!, 10)
        if (isNaN(pid) || pid === process.pid) continue
        let alive = false
        try {
          process.kill(pid, 0)
          alive = true
        } catch {
          alive = false
        }
        if (!alive) {
          try {
            fs.rmSync(path.join(rootDir, name), { recursive: true, force: true })
          } catch {
            /* best-effort cleanup */
          }
        }
      }
    } catch {
      /* ignore orphan temp scan errors */
    }
  }

  private hasConfiguredAdminPassword(db: Database.Database): boolean {
    try {
      const row = db
        .prepare(
          "SELECT value FROM settings WHERE key IN ('adminPassword', 'adminPassHash', 'admin_password_hash') AND TRIM(COALESCE(value, '')) != '' LIMIT 1"
        )
        .get() as { value?: string } | undefined
      return Boolean(row?.value)
    } catch {
      return false
    }
  }

  private encryptPlaintextAttachments(keys: DerivedWorkspaceKeys): number {
    const attachDir = path.join(this.tempDir, 'attachments')
    if (!fs.existsSync(attachDir)) return 0
    let encryptedCount = 0
    try {
      const stack: string[] = [attachDir]
      while (stack.length > 0) {
        const dir = stack.pop()!
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name)
          if (entry.isDirectory()) {
            stack.push(full)
            continue
          }
          if (!entry.isFile()) continue
          const raw = fs.readFileSync(full)
          if (isEncryptedAttachmentBuffer(raw)) {
            continue
          }
          const enc = encryptAttachmentBuffer(raw, keys)
          fs.writeFileSync(full, enc)
          encryptedCount++
        }
      }
    } catch (err) {
      console.warn('[DtmWorkspace] Ek dosya şifreleme uyarısı:', err)
    }
    return encryptedCount
  }

  public getOrCreatePreviewCacheDir(): string {
    if (!this.previewCacheDir) {
      this.previewCacheDir = path.join(this.tempDir, 'preview_cache')
    }
    if (!fs.existsSync(this.previewCacheDir)) {
      fs.mkdirSync(this.previewCacheDir, { recursive: true })
    }
    return this.previewCacheDir
  }

  public encryptWorkspaceNowIfUnlocked(): { encryptedFields: number; encryptedAttachments: number } {
    if (!this.db || this.isReadOnly || this.isTampered) {
      return { encryptedFields: 0, encryptedAttachments: 0 }
    }
    const keys = workspaceKeyring.getActiveKeys()
    if (!keys) return { encryptedFields: 0, encryptedAttachments: 0 }
    const fieldRes = encryptExistingDatabaseRecords(this.db, keys)
    const encryptedAttachments = this.encryptPlaintextAttachments(keys)
    return { encryptedFields: fieldRes.encryptedCells, encryptedAttachments }
  }

  public updateEncryptionMeta(encryptionMeta: WorkspaceMeta['encryption'], persist: boolean = true): void {
    if (!this.meta || !encryptionMeta) return
    this.meta.encryption = encryptionMeta
    const metaPath = path.join(this.tempDir, 'meta.json')
    if (fs.existsSync(metaPath)) {
      const diskMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as WorkspaceMeta
      diskMeta.encryption = encryptionMeta
      diskMeta.integrity_hash = calculateIntegrityHash(diskMeta)
      fs.writeFileSync(metaPath, JSON.stringify(diskMeta, null, 2))
      this.meta = diskMeta
    }
    if (persist && !this.isReadOnly && !this.isTampered && this.currentFilePath) {
      this.saveWorkspace(true)
    }
  }

  private acquireFileLock(filePath: string, maxAttempts: number = 3): void {
    const lockPath = filePath + '.lock'

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        // Atomic creation via O_CREAT | O_EXCL ('wx' flag): prevents TOCTOU lock race conditions
        fs.writeFileSync(lockPath, process.pid.toString(), { flag: 'wx', encoding: 'utf-8' })
        return
      } catch (err: unknown) {
        const errObj = err as NodeJS.ErrnoException
        if (errObj.code === 'EEXIST') {
          let existingPid: number | null = null
          try {
            const pidStr = fs.readFileSync(lockPath, 'utf-8').trim()
            const parsed = parseInt(pidStr, 10)
            if (!isNaN(parsed)) {
              existingPid = parsed
            }
          } catch {
            /* ignore read error if file was deleted in-flight */
          }

          if (existingPid !== null) {
            if (existingPid === process.pid) {
              // Lock is already owned by this exact process
              return
            }

            let isRunning = false
            try {
              process.kill(existingPid, 0)
              isRunning = true
            } catch {
              isRunning = false
            }

            if (isRunning) {
              throw new Error(
                'LOCKED|Bu dosya şu anda başka bir pencerede veya programda açık durumda. Çakışmayı önlemek için önce diğer taraftan kapatmalısınız.'
              )
            } else {
              // Stale lock from a terminated process: unlink and retry
              try {
                fs.unlinkSync(lockPath)
              } catch {
                /* ignore unlink error */
              }
              continue
            }
          }

          // Lock file was empty or corrupted: unlink and retry
          try {
            fs.unlinkSync(lockPath)
          } catch {
            /* ignore unlink error */
          }
          continue
        }

        const msg = err instanceof Error ? err.message : String(err)
        throw new Error(`Kilit dosyası oluşturulamadı: ${msg}`)
      }
    }

    throw new Error('Kilit dosyası oluşturulamadı: Eşzamanlı kilit yarışması çözülemedi.')
  }

  private releaseFileLock(filePath: string): void {
    const lockPath = filePath + '.lock'
    if (fs.existsSync(lockPath)) {
      try {
        fs.unlinkSync(lockPath)
      } catch {
        /* ignore lock unlink error */
      }
    }
  }

  public openWorkspace(
    filePath: string,
    allowMigration: boolean = false,
    unlockOptions?: { passphrase?: string; recoveryKey?: string }
  ): WorkspaceMeta {
    filePath = filePath.replace(/^"+|"+$/g, '').trim()
    if (!fs.existsSync(filePath)) {
      throw new Error(`Dosya bulunamadı: ${filePath}`)
    }

    this.acquireFileLock(filePath)
    this.cleanupOrphanedTempDirs()

    try {
      const cleanup = cleanupStaleWorkspaceArtifacts(filePath)
      if (cleanup.removedTempFiles.length > 0) {
        console.log(
          `[DtmWorkspace] ${cleanup.removedTempFiles.length} yarım kalan geçici dosya (.tmp/.old) temizlendi.`
        )
      }
      if (cleanup.recoveryBackups.length > 0) {
        console.warn(
          `[DtmWorkspace] Önceki beklenmedik kapanıştan kalan ${cleanup.recoveryBackups.length} kurtarma yedeği (.bak) bulundu:`,
          cleanup.recoveryBackups
        )
      }
    } catch {
      /* best-effort startup cleanup */
    }

    try {
      this.currentFilePath = filePath
      this.ensureTempDir()

      const zipBuffer = fs.readFileSync(filePath)
      if (zipBuffer.length === 0) {
        this.releaseFileLock(filePath)
        return this.createWorkspace(filePath, 'Yeni Kurum')
      }

      const metaPath = path.join(this.tempDir, 'meta.json')
      let rawMeta: any = {}
      const openedFromEncryptedPackage = isEncryptedPackageBuffer(zipBuffer)
      let effectiveZipBuffer: Buffer | null = null

      if (openedFromEncryptedPackage) {
        const { header } = parseEncryptedPackageHeader(zipBuffer)
        const outcome = workspaceKeyring.activateForWorkspace({
          projectId: header.projectId,
          encryptionMeta: header.encryption,
          hasAdminPassword: Boolean(header.encryption.slots.passphrase),
          passphrase: unlockOptions?.passphrase,
          recoveryKey: unlockOptions?.recoveryKey
        })
        if (outcome.status === 'LOCKED_PENDING_AUTH') {
          const lockPayload = JSON.stringify({
            requiresUnlock: true,
            projectId: header.projectId,
            keyId: header.encryption.keyId,
            hasPassphrase: Boolean(header.encryption.slots.passphrase),
            hasRecovery: Boolean(header.encryption.slots.recovery)
          })
          throw new Error(`ENCRYPTION_LOCKED|${lockPayload}`)
        }
        const activeKeys = workspaceKeyring.getActiveKeys()
        if (!activeKeys) {
          throw new Error('Şifreli çalışma alanı anahtarı açılamadı.')
        }
        effectiveZipBuffer = decryptPackageBuffer(zipBuffer, activeKeys)
      }

      const headerPrefix = effectiveZipBuffer
        ? ''
        : zipBuffer.subarray(0, Math.min(zipBuffer.length, 512)).toString('latin1')
      const isRawSqlite = !openedFromEncryptedPackage && headerPrefix.includes('SQLite format 3')

      if (isRawSqlite) {
        const targetDb = path.join(this.tempDir, 'database.sqlite')
        fs.copyFileSync(filePath, targetDb)
        const dbInfo = extractDbInfo(targetDb, path.basename(filePath, path.extname(filePath)))
        rawMeta = {
          dtal_version: '1.0',
          schema_version: dbInfo.schemaVersion,
          institution_name: dbInfo.institutionName,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          active_db_file: 'database.sqlite'
        }
        fs.writeFileSync(metaPath, JSON.stringify(rawMeta, null, 2))
      } else {
        try {
          const zip = effectiveZipBuffer ? new AdmZip(effectiveZipBuffer) : new AdmZip(filePath)
          const resolvedTemp = path.resolve(this.tempDir)
          for (const entry of zip.getEntries()) {
            const entryTarget = path.resolve(resolvedTemp, entry.entryName)
            if (!entryTarget.startsWith(resolvedTemp + path.sep) && entryTarget !== resolvedTemp) {
              throw new Error(`Güvensiz arşiv içeriği tespit edildi (Zip Slip): ${entry.entryName}`)
            }
          }
          zip.extractAllTo(this.tempDir, true)
        } catch (zipErr: any) {
          if (zipErr?.message?.includes('Zip Slip') || openedFromEncryptedPackage) {
            throw zipErr
          }
          if (!hasSqliteMagicHeader(filePath)) {
            throw new Error(
              'Geçersiz veya bozuk çalışma alanı dosyası. Dosya ne geçerli bir .temin arşivi ne de SQLite veritabanı formatında.'
            )
          }
          const targetDb = path.join(this.tempDir, 'database.sqlite')
          fs.copyFileSync(filePath, targetDb)
          const dbInfo = extractDbInfo(targetDb, path.basename(filePath, path.extname(filePath)))
          rawMeta = {
            dtal_version: '1.0',
            schema_version: dbInfo.schemaVersion,
            institution_name: dbInfo.institutionName,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            active_db_file: 'database.sqlite'
          }
          fs.writeFileSync(metaPath, JSON.stringify(rawMeta, null, 2))
        }

        if (fs.existsSync(metaPath)) {
          rawMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'))
        }
      }

      const attachmentsDir = path.join(this.tempDir, 'attachments')
      if (!fs.existsSync(attachmentsDir)) {
        fs.mkdirSync(attachmentsDir, { recursive: true })
      }

      const hadExplicitProjectId = Boolean(rawMeta && (rawMeta.project_id || rawMeta.projectId))
      const activeDbFile = rawMeta?.active_db_file || 'database.sqlite'
      const targetDbPath = path.join(this.tempDir, activeDbFile)
      if (fs.existsSync(targetDbPath) && !hasSqliteMagicHeader(targetDbPath)) {
        throw new Error(
          `Çalışma alanı içindeki veritabanı dosyası (${activeDbFile}) geçerli bir SQLite veritabanı değil veya bozulmuş.`
        )
      }
      let projectDifferentiator: string | undefined = undefined
      if (fs.existsSync(targetDbPath)) {
        try {
          const info = extractDbInfo(targetDbPath)
          if (info.projectDifferentiator) {
            projectDifferentiator = info.projectDifferentiator
          }
        } catch {
          /* ignore */
        }
      }
      const meta = normalizeMeta(rawMeta, projectDifferentiator)
      const actualPackageFormat: WorkspacePackageFormat = openedFromEncryptedPackage
        ? 'TM36PKG1'
        : isRawSqlite
          ? 'raw-sqlite'
          : 'legacy-zip'
      const claimedPackageFormat = meta.package_format
      const claimedSecuritySignature = meta.security_signature
      meta.package_format = actualPackageFormat
      const fromVersion = meta.schema_version || 1
      const targetSchemaMax = getAppSchemaMax('temin360-desktop')

      if (fromVersion < targetSchemaMax) {
        if (!allowMigration) {
          const pendingUpdates = getPendingMigrations(fromVersion, { appId: 'temin360-desktop' })
          if (pendingUpdates.length > 0) {
            const payload = JSON.stringify({
              requiresMigration: true,
              pendingUpdates,
              last_user_mutation_at: meta.last_user_mutation_at
            })
            throw new Error(`MIGRATION_REQUIRED|${payload}`)
          }
        }
        const dbFileName = meta.active_db_file || 'database.sqlite'
        const dbPath = path.join(this.tempDir, dbFileName)
        this.db = new Database(dbPath)
        this.db.pragma('secure_delete = ON')
        registerSqliteTextFunctions(this.db)
        const previousUserMutationAt = meta.last_user_mutation_at
        const previousUpdatedAt = meta.updated_at
        runMigrations(this.db, fromVersion, schema, { appId: 'temin360-desktop', filePath: this.currentFilePath || filePath })
        ensureSchemaIntegrity(this.db)
        meta.schema_version = targetSchemaMax
        // Schema migration does NOT alter user mutation or user updated_at timestamp!
        meta.updated_at = previousUpdatedAt || new Date().toISOString()
        meta.last_user_mutation_at = previousUserMutationAt
        meta.integrity_hash = calculateIntegrityHash(meta)
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2))
        this.saveWorkspace(true)
      } else {
        const dbFileName = meta.active_db_file || 'database.sqlite'
        const dbPath = path.join(this.tempDir, dbFileName)
        this.db = new Database(dbPath)
        this.db.pragma('secure_delete = ON')
        registerSqliteTextFunctions(this.db)

        // Eski projelerde projectId kalıcılığı (migration):
        // Dosyada önceden açıkça project_id yoksa, deterministik türetilen kimliği
        // diskteki .temin dosyasına kalıcı olarak kaydet.
        if (!hadExplicitProjectId) {
          meta.integrity_hash = calculateIntegrityHash(meta)
          fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2))
          this.saveWorkspace(true)
        }
      }

      if (this.db) {
        ensureSchemaIntegrity(this.db)
        seedTemplates(this.db)

        // Adli Bilişim & Blokzincir Denetim İzi (Chained Hashing) Doğrulama Kalkanı:
        try {
          const chainVerification = AuditIntegrityVerifier.verifyChain(this.db)
          if (!chainVerification.isValid) {
            // Eğer yalnızca kuyrukta henüz mühürlenmemiş kayıtlar varsa (beklenmedik kapanma / crash sonrası kurtarma):
            if (chainVerification.status === 'PENDING_UNSEALED') {
              console.warn(
                `[SECURITY NOTICE] Çalışma alanında ${chainVerification.unhashedRecords} adet mühürsüz kayıt tespit edildi. Güvenli mühürleme ve doğrulama devreye alınıyor...`
              )
              if (!meta.warnings) {
                meta.warnings = []
              }
              meta.warnings.push(
                `BİLGİ: Dosyada son oturumdan kalan ${chainVerification.unhashedRecords} adet henüz mühürlenmemiş denetim kaydı güvenli şekilde zincire bağlandı.`
              )

              // Kuyruktaki mühürsüz kayıtları blokzincirine bağla
              AuditChainService.secureAllPendingLogs(this.db)

              // Mühürleme sonrası zinciri sıfırdan %100 strict modda tekrar doğrula
              const reVerification = AuditIntegrityVerifier.verifyChain(this.db)
              if (!reVerification.isValid) {
                throw new Error(
                  reVerification.error ||
                    `Mühürleme sonrası denetim izi doğrulanamadı (Kayıt #${reVerification.brokenRecordId})`
                )
              }

              this.isReadOnly = false
              this.isTampered = false
              this.tamperReason = null
              meta.is_read_only = false
              meta.is_tampered = false
            } else {
              // 🚨 GERÇEK TAHRİFAT, ZİNCİR KOPMASI VEYA ARAYA KAYIT SIZDIRMA (INTERLEAVED_HOLE / BROKEN_CHAIN / TAMPERED_CONTENT)
              console.error(
                `[SECURITY ALARM] Blokzincir audit log bütünlük hatası tespit edildi! Kayıt #${chainVerification.brokenRecordId}: ${chainVerification.error}`
              )
              if (!meta.warnings) {
                meta.warnings = []
              }
              meta.warnings.push(
                `GÜVENLİK ALARMI: Dosya denetim izinde tahrifat şüphesi tespit edildi (Kayıt #${chainVerification.brokenRecordId}). Bütünlük mührü kırılmış!`
              )
              meta.is_read_only = true
              meta.is_tampered = true
              meta.tamper_reason = chainVerification.error

              // Veritabanını kapatıp fiziksel olarak SALT-OKUNUR (Read-Only) modda yeniden açıyoruz
              const dbFileName = meta.active_db_file || 'database.sqlite'
              const dbPath = path.join(this.tempDir, dbFileName)
              try {
                this.db.close()
              } catch {}
              this.db = new Database(dbPath, { readonly: true })
              this.isReadOnly = true
              this.isTampered = true
              this.tamperReason = chainVerification.error || 'Bütünlük mührü kırılmış'
            }
          } else {
            // Zincir %100 sağlam ve tam mühürlü
            this.isReadOnly = false
            this.isTampered = false
            this.tamperReason = null
            meta.is_read_only = false
            meta.is_tampered = false
          }
        } catch (chainErr) {
          const errMsg = `Denetim izi doğrulama hatası (bütünlük doğrulanamadı): ${chainErr instanceof Error ? chainErr.message : String(chainErr)}`
          console.error(`[SECURITY ALARM] ${errMsg}`)
          if (!meta.warnings) {
            meta.warnings = []
          }
          meta.warnings.push(`GÜVENLİK ALARMI: ${errMsg}`)
          meta.is_read_only = true
          meta.is_tampered = true
          meta.tamper_reason = errMsg

          // 🚨 DOĞRULAMA TAMAMLANAMADI: Fail-Safe gereği dosya güvenli kabul edilmez ve fiziksel SALT-OKUNUR moda alınır
          const dbFileName = meta.active_db_file || 'database.sqlite'
          const dbPath = path.join(this.tempDir, dbFileName)
          try {
            this.db.close()
          } catch {}
          this.db = new Database(dbPath, { readonly: true })
          this.isReadOnly = true
          this.isTampered = true
          this.tamperReason = errMsg
        }

        // Paket format imzası (meta.json package_format & security_signature) doğrulaması
        if (claimedPackageFormat === 'TM36PKG1' && actualPackageFormat !== 'TM36PKG1') {
          const fmtTamperMsg = `Paket format imzası uyuşmuyor: meta.json '${claimedPackageFormat}' belirtiyor ancak dosya diskte '${actualPackageFormat}' formatında.`
          if (!meta.warnings) meta.warnings = []
          meta.warnings.push(`GÜVENLİK ALARMI: ${fmtTamperMsg}`)
          meta.is_tampered = true
          meta.tamper_reason = fmtTamperMsg
          this.isTampered = true
          this.tamperReason = fmtTamperMsg
        } else if (
          claimedPackageFormat === 'TM36PKG1' &&
          claimedSecuritySignature &&
          claimedSecuritySignature !== calculateSecuritySignature(meta)
        ) {
          if (!meta.warnings) meta.warnings = []
          meta.warnings.push(
            'GÜVENLİK UYARISI: Çalışma alanı meta.json güvenlik imzası doğrulanamadı; dosya harici olarak değiştirilmiş olabilir.'
          )
        }

        // Eski (<= rc.122) düz ZIP çalışma dosyaları için güvenlik yükseltme bildirimi
        if (!openedFromEncryptedPackage || isLegacyInsecureAppVersion(rawMeta?.app_version)) {
          if (!meta.warnings) meta.warnings = []
          meta.warnings.push(
            `GÜVENLİK UYARISI: Bu çalışma dosyası eski/şifresiz bir sürümle (${rawMeta?.app_version || 'bilinmiyor'}) oluşturulmuş olabilir. Güvenlik için en son sürüme (>= ${MIN_SECURE_APP_VERSION}) güncelleyip dosyayı yeniden kaydedin.`
          )
        }

        // Alan düzeyinde AES-256-GCM şifreleme anahtarı aktivasyonu (v57)
        try {
          if (meta.project_id) {
            const keyringOutcome =
              openedFromEncryptedPackage && workspaceKeyring.getStatus() === 'UNLOCKED'
                ? {
                    status: 'UNLOCKED' as const,
                    encryptionMeta: workspaceKeyring.getActiveEncryptionMeta() || meta.encryption!,
                    metaChanged: false
                  }
                : workspaceKeyring.activateForWorkspace({
                    projectId: meta.project_id,
                    encryptionMeta: meta.encryption ?? null,
                    hasAdminPassword: this.hasConfiguredAdminPassword(this.db),
                    passphrase: unlockOptions?.passphrase,
                    recoveryKey: unlockOptions?.recoveryKey
                  })
            meta.encryption = keyringOutcome.encryptionMeta
            if (keyringOutcome.encryptionMeta?.slots?.unprotectedBootstrap) {
              if (!meta.warnings) meta.warnings = []
              meta.warnings.push(
                'GÜVENLİK ÖNERİSİ: Çalışma dosyası henüz yönetici parolası ile korunmuyor. Tam gizlilik (özellikle Google Drive yedekleri) için güçlü bir yönetici parolası belirleyin.'
              )
            }
            let shouldPersistMetaOrEnc = keyringOutcome.metaChanged || !openedFromEncryptedPackage
            if (keyringOutcome.status === 'UNLOCKED' && !this.isReadOnly && !this.isTampered) {
              const keys = workspaceKeyring.getActiveKeys()
              if (keys) {
                const encRes = encryptExistingDatabaseRecords(this.db, keys)
                const attRes = this.encryptPlaintextAttachments(keys)
                if (encRes.encryptedCells > 0 || attRes > 0) {
                  shouldPersistMetaOrEnc = true
                }
              }
            }
            if (shouldPersistMetaOrEnc && !this.isReadOnly && !this.isTampered) {
              meta.integrity_hash = calculateIntegrityHash(meta)
              fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2))
              this.meta = meta
              this.saveWorkspace(true)
            }
          }
        } catch (cryptoErr) {
          console.warn('[DtmWorkspace] Şifreleme anahtarı aktivasyon uyarısı:', cryptoErr)
        }
      }

      this.meta = meta
      this.initialHash = this.calculateCurrentHash()
      this.initialDataVersion = this.getDataVersion()
      this.userMutationCount = 0
      this.sessionMutationCount = 0
      this.mutationMap.clear()
      this.lastMutationTime = null
      this.isDirty = false
      this.notifyDirtyChange(false)

      try {
        if (this.db) {
          const gRev = this.db
            .prepare("SELECT value FROM settings WHERE key = 'lastGdriveSyncRevision'")
            .get() as { value?: string } | undefined
          this.lastSyncedGdriveRevision = gRev?.value
            ? parseInt(gRev.value, 10)
            : (meta?.data_revision ?? null)
          const gHash = this.db
            .prepare("SELECT value FROM settings WHERE key = 'lastGdriveSyncHash'")
            .get() as { value?: string } | undefined
          this.lastSyncedGdriveHash = gHash?.value || null

          const eRev = this.db
            .prepare("SELECT value FROM settings WHERE key = 'lastEmailSyncRevision'")
            .get() as { value?: string } | undefined
          this.lastSyncedEmailRevision = eRev?.value
            ? parseInt(eRev.value, 10)
            : (meta?.data_revision ?? null)
          const eHash = this.db
            .prepare("SELECT value FROM settings WHERE key = 'lastEmailSyncHash'")
            .get() as { value?: string } | undefined
          this.lastSyncedEmailHash = eHash?.value || null

          // Farklı bilgisayardan taşınan veya mevcut dosyaların sıfır kurulum sanılmasını engelle:
          if (!this.isReadOnly) {
            const newWsRow = this.db.prepare("SELECT value FROM settings WHERE key = 'is_new_workspace'").get() as { value?: string } | undefined
            if (!newWsRow) {
              const checkData = this.db.prepare(`
                SELECT 
                  (SELECT COUNT(*) FROM DATA_TeminDosyasi) as dosyaCount,
                  (SELECT COUNT(*) FROM TANIM_Birim) as birimCount,
                  (SELECT COUNT(*) FROM TANIM_Personel) as personelCount,
                  (SELECT kurum_adi FROM TANIM_Kurum LIMIT 1) as kurumAdi
              `).get() as any

              const hasExistingData = (checkData?.dosyaCount > 0) || (checkData?.birimCount > 0) || (checkData?.personelCount > 0) || (checkData?.kurumAdi && checkData.kurumAdi !== 'Yeni Kurum')
              if (hasExistingData) {
                this.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('is_new_workspace', 'false')").run()
                this.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('is_initial_setup_completed', 'true')").run()
                this.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('setup_dismissed', 'true')").run()
              }
            }
          }
        }
      } catch {}
      return meta
    } catch (openErr: any) {
      this.releaseFileLock(filePath)
      if (this.db) {
        try {
          this.db.close()
        } catch {}
        this.db = null
      }
      this.currentFilePath = null
      if (this.tempDir && fs.existsSync(this.tempDir)) {
        try {
          fs.rmSync(this.tempDir, { recursive: true, force: true })
        } catch {}
      }
      throw openErr
    }
  }

  public createWorkspace(
    filePath: string,
    institutionName: string,
    adminUsername?: string,
    options?: { seedTasinirKodlari?: boolean }
  ): WorkspaceMeta {
    const ext = path.extname(filePath).toLowerCase().replace(/^\./, '')
    if (!ext || !allExtensions.includes(ext)) {
      const base = ext ? filePath.substring(0, filePath.length - (ext.length + 1)) : filePath
      filePath = `${base}.${defaultFormat.ext}`
    }
    filePath = path.resolve(filePath)
    this.acquireFileLock(filePath)
    this.cleanupOrphanedTempDirs()

    try {
      const cleanup = cleanupStaleWorkspaceArtifacts(filePath)
      if (cleanup.removedTempFiles.length > 0) {
        console.log(
          `[DtmWorkspace] ${cleanup.removedTempFiles.length} yarım kalan geçici dosya (.tmp/.old) temizlendi.`
        )
      }
      if (cleanup.recoveryBackups.length > 0) {
        console.warn(
          `[DtmWorkspace] Önceki beklenmedik kapanıştan kalan ${cleanup.recoveryBackups.length} kurtarma yedeği (.bak) bulundu:`,
          cleanup.recoveryBackups
        )
      }
    } catch {
      /* best-effort startup cleanup */
    }

    try {
      this.currentFilePath = filePath
      this.ensureTempDir()
      const dbPath = path.join(this.tempDir, 'database.sqlite')
      this.db = new Database(dbPath)
      this.db.pragma('secure_delete = ON')
      registerSqliteTextFunctions(this.db)
      initializeDatabase(this.db, institutionName, app.getVersion(), 'temin360-desktop')
      ensureSchemaIntegrity(this.db)

      if (adminUsername && adminUsername.trim()) {
        try {
          this.db
            .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('adminUsername', ?)")
            .run(adminUsername.trim())
        } catch {
          /* ignore */
        }
      }

      if (options?.seedTasinirKodlari === true) {
        try {
          const insertStmt = this.db.prepare(`
            INSERT OR IGNORE INTO TANIM_TasinirKod (tam_kod, hesap_kodu, duzey_1, duzey_2, duzey_3, duzey_4, duzey_5, aciklama)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `)
          const seedTx = this.db.transaction((rows: any[]) => {
            for (const row of rows) {
              insertStmt.run(
                row.tam_kod,
                row.hesap_kodu,
                row.duzey_1,
                row.duzey_2,
                row.duzey_3,
                row.duzey_4,
                row.duzey_5,
                row.aciklama
              )
            }
          })
          seedTx(tasinirKodlariSeed)
        } catch {
          /* ignore seed error */
        }
      }

      const meta: WorkspaceMeta = {
        dtal_version: '1.0',
        app_version: app.getVersion(),
        created_at: new Date().toISOString().split('T')[0],
        institution: institutionName,
        schema_version: getAppSchemaMax('temin360-desktop'),
        platform: process.platform,
        file_version: 1,
        active_db_file: 'database.sqlite',
        updated_at: new Date().toISOString(),
        project_id: crypto.randomUUID(),
        warnings: []
      }
      meta.integrity_hash = calculateIntegrityHash(meta)
      const metaPath = path.join(this.tempDir, 'meta.json')
      fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2))
      fs.mkdirSync(path.join(this.tempDir, 'attachments'))
      seedTemplates(this.db)

      try {
        const keyringOutcome = workspaceKeyring.activateForWorkspace({
          projectId: meta.project_id!,
          encryptionMeta: null,
          hasAdminPassword: false
        })
        meta.encryption = keyringOutcome.encryptionMeta
        meta.integrity_hash = calculateIntegrityHash(meta)
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2))
      } catch (cryptoErr) {
        console.warn('[DtmWorkspace] Yeni çalışma alanı şifreleme kurulum uyarısı:', cryptoErr)
      }

      // Sıfırdan oluşturulan yeni veritabanı için kurulum takibi başlat
      try {
        this.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('is_new_workspace', 'true')").run()
        this.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('is_initial_setup_completed', 'false')").run()
        this.db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('setup_dismissed', 'false')").run()

        const insertStep = this.db.prepare(`
          INSERT OR REPLACE INTO SYS_KurulumTakip (adim_kodu, adim_adi, tablo_adi, kayit_sayisi, durum, ozet_bilgi, detay_json, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        `)
        const isBareInst = !institutionName || institutionName === 'Yeni Kurum'
        insertStep.run(
          'kurum',
          'Kurum & Antet',
          'TANIM_Kurum',
          isBareInst ? 0 : 1,
          isBareInst ? 'bekliyor' : 'tamamlandi',
          isBareInst ? 'Kurum bilgisi tanımlanmadı' : institutionName,
          null
        )
        insertStep.run('birimler', 'Birimler', 'TANIM_Birim', 0, 'bekliyor', 'Henüz birim eklenmedi', null)
        insertStep.run('personeller', 'Personel Kadrosu', 'TANIM_Personel', 0, 'bekliyor', 'Henüz personel eklenmedi', null)
        insertStep.run('rota', 'Onay Rotası', 'TANIM_RotaDefaults', 0, 'bekliyor', 'Onay rotası yapılandırılmadı', null)
        insertStep.run('tamamlandi', 'Yapılandırma Onayı', 'settings', 0, 'bekliyor', 'Kurulum aşamasında', null)
      } catch (trackErr) {
        console.warn('[DtmWorkspace] KurulumTakip başlatılamadı:', trackErr)
      }

      this.saveWorkspace(true)
      this.meta = meta
      this.initialHash = this.calculateCurrentHash()
      this.initialDataVersion = this.getDataVersion()
      this.resetDirty()
      return meta
    } catch (createErr) {
      this.releaseFileLock(filePath)
      this.currentFilePath = null
      throw createErr
    }
  }

  private writeWorkspaceArchive(targetPath: string, isUserSave: boolean = false): void {
    if (!this.db || !this.tempDir) {
      throw new Error('Hiçbir veri dosyası veya geçici dizin açık değil.')
    }
    if (this.isReadOnly || this.isTampered) {
      throw new Error(
        'Dosya adli tahrifat nedeniyle salt-okunur (teftiş) modundadır. Arşiv yazma engellendi.'
      )
    }

    try {
      AuditChainService.secureAllPendingLogs(this.db)
    } catch (chainErr) {
      console.warn('[DtmWorkspace] Kaydetme öncesi audit log mühürleme uyarısı:', chainErr)
    }

    try {
      this.db.pragma('wal_checkpoint(TRUNCATE)')
    } catch {
      /* ignore checkpoint error */
    }

    const keyringProjectId = workspaceKeyring.getActiveProjectId()
    const metaProjectId = this.meta?.project_id
    const projectId = metaProjectId || keyringProjectId
    const keyringMatchesProject = Boolean(projectId && keyringProjectId === projectId)
    const activeKeys = keyringMatchesProject ? workspaceKeyring.getActiveKeys() : null
    const encMeta = keyringMatchesProject
      ? this.meta?.encryption || workspaceKeyring.getActiveEncryptionMeta()
      : undefined
    const shouldWrapPackage = Boolean(activeKeys && encMeta && projectId)
    const savedPackageFormat: WorkspacePackageFormat = shouldWrapPackage ? 'TM36PKG1' : 'legacy-zip'

    const metaPath = path.join(this.tempDir, 'meta.json')
    if (fs.existsSync(metaPath)) {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as WorkspaceMeta
      // ONLY update updated_at and increment data_revision if user has actually mutated data or is explicit user save
      if (this.userMutationCount > 0 || this.isDirtyState() || isUserSave || !meta.updated_at) {
        meta.updated_at = new Date().toISOString()
        if (this.userMutationCount > 0 || this.isDirtyState()) {
          meta.data_revision = (meta.data_revision || 1) + 1
        }
      }
      if (!meta.project_id) {
        meta.project_id = crypto.randomUUID()
      }
      if (meta.data_revision === undefined) {
        meta.data_revision = 1
      }
      if (this.meta?.last_backup_id && meta.last_backup_id !== this.meta.last_backup_id) {
        meta.last_backup_id = this.meta.last_backup_id
      }
      meta.app_version = app.getVersion()
      meta.platform = process.platform
      meta.package_format = savedPackageFormat
      meta.integrity_hash = calculateIntegrityHash(meta)
      meta.security_signature = calculateSecuritySignature(meta)
      fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2))
      this.meta = meta
    }

    const targetDir = path.dirname(targetPath)
    if (!fs.existsSync(targetDir)) {
      try {
        fs.mkdirSync(targetDir, { recursive: true })
      } catch (dirErr: any) {
        throw new Error(
          `Hedef dizin bulunamadı ve oluşturulamadı: ${targetDir} (${dirErr?.message || String(dirErr)})`
        )
      }
    }

    const zip = new AdmZip()
    zip.addLocalFolder(this.tempDir, undefined, (entryPath) => {
      const normalized = entryPath.replace(/\\/g, '/')
      return !normalized.startsWith('preview_cache/') && normalized !== 'preview_cache'
    })

    // Atomik ve güvenli kaydetme: Önce aynı dizinde geçici bir dosyaya yaz,
    // arşivi bütünlük kontrolünden geçir, ardından atomik değiştirme yap.
    const tempFile = path.join(
      targetDir,
      `.${path.basename(targetPath)}.tmp.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`
    )

    try {
      const rawZipBuffer = zip.toBuffer()
      if (!rawZipBuffer || rawZipBuffer.length === 0) {
        throw new Error('Geçici arşiv dosyası oluşturulamadı veya boş.')
      }

      // Arşiv bütünlüğü doğrulaması (bellek içinde)
      try {
        const testZip = new AdmZip(rawZipBuffer)
        const entries = testZip.getEntries()
        if (!entries || entries.length === 0) {
          throw new Error('Arşiv içeriği boş.')
        }
        const hasMeta = entries.some((e) => e.entryName === 'meta.json')
        const hasDb = entries.some((e) => e.entryName.endsWith('.sqlite'))
        if (!hasMeta || !hasDb) {
          throw new Error('Zorunlu dosyalar (meta.json veya database.sqlite) eksik.')
        }
      } catch (valErr: unknown) {
        const msg = valErr instanceof Error ? valErr.message : String(valErr)
        throw new Error(`Oluşturulan geçici arşiv doğrulanamadı: ${msg}`)
      }

      const finalPayload = shouldWrapPackage
        ? encryptPackageBuffer(rawZipBuffer, activeKeys!, projectId!, encMeta!)
        : rawZipBuffer

      fs.writeFileSync(tempFile, finalPayload)
      if (!fs.existsSync(tempFile) || fs.statSync(tempFile).size === 0) {
        throw new Error('Geçici arşiv dosyası diske yazılamadı.')
      }

      atomicReplaceWorkspaceFile(tempFile, targetPath, 10, (verifiedPath: string) => {
        if (!fs.existsSync(verifiedPath) || fs.statSync(verifiedPath).size === 0) {
          throw new Error('Hedef arşiv dosyası oluşturulamadı veya boş.')
        }
        if (shouldWrapPackage) {
          const verifiedBuf = fs.readFileSync(verifiedPath)
          parseEncryptedPackageHeader(verifiedBuf)
          return
        }
        const verifiedZip = new AdmZip(verifiedPath)
        const verifiedEntries = verifiedZip.getEntries()
        if (
          !verifiedEntries.some((e) => e.entryName === 'meta.json') ||
          !verifiedEntries.some((e) => e.entryName.endsWith('.sqlite'))
        ) {
          throw new Error('Oluşturulan hedef arşiv dosyasında zorunlu dosyalar bulunamadı.')
        }
      })
    } catch (saveErr) {
      if (fs.existsSync(tempFile)) {
        try {
          fs.unlinkSync(tempFile)
        } catch {
          /* ignore temp cleanup error */
        }
      }
      throw saveErr
    }
  }

  public saveWorkspace(force: boolean = false): void {
    if (!this.currentFilePath || !this.db) throw new Error('Hiçbir veri dosyası açık değil.')
    if (this.isReadOnly || this.isTampered) {
      throw new Error(
        'Dosya adli tahrifat nedeniyle salt-okunur (teftiş) moduna alınmıştır. Değişiklik kaydedilemez.'
      )
    }
    if (!force && !this.isDirtyState()) return

    this.writeWorkspaceArchive(this.currentFilePath, force)
    this.initialHash = this.calculateCurrentHash()
    this.resetDirty()
  }

  public saveAs(targetFilePath: string): { success: boolean; newPath?: string; error?: string } {
    if (!this.currentFilePath || !this.db) {
      return { success: false, error: 'Açık bir çalışma alanı yok.' }
    }
    if (this.isReadOnly || this.isTampered) {
      return {
        success: false,
        error: 'Dosya adli tahrifat nedeniyle salt-okunur (teftiş) modundadır. Farklı kaydedilemez.'
      }
    }
    if (!targetFilePath || typeof targetFilePath !== 'string' || !targetFilePath.trim()) {
      return { success: false, error: 'Geçersiz hedef dosya yolu.' }
    }

    targetFilePath = targetFilePath.replace(/^"+|"+$/g, '').trim()
    const ext = path.extname(targetFilePath).toLowerCase().replace(/^\./, '')
    let newPath = targetFilePath
    if (!ext || !allExtensions.includes(ext)) {
      const base = ext
        ? targetFilePath.substring(0, targetFilePath.length - (ext.length + 1))
        : targetFilePath
      newPath = `${base}.${defaultFormat.ext}`
    }
    newPath = path.resolve(newPath)

    const oldPath = this.currentFilePath
    const isSameFile = path.resolve(oldPath).toLowerCase() === newPath.toLowerCase()

    if (isSameFile) {
      try {
        this.saveWorkspace(true)
        return { success: true, newPath }
      } catch (err: any) {
        return { success: false, error: err.message }
      }
    }

    const targetDir = path.dirname(newPath)
    if (!fs.existsSync(targetDir)) {
      return { success: false, error: `Hedef dizin bulunamadı: ${targetDir}` }
    }

    // 1. Hedef dosya kilidini edin (çakışma kontrolü dahil)
    let newLockAcquired = false
    try {
      this.acquireFileLock(newPath)
      newLockAcquired = true
    } catch (lockErr: any) {
      return {
        success: false,
        error: `Yeni hedef dosya kilitlenemedi: ${lockErr.message}`
      }
    }

    // 2. Yeni dosyaya arşiv yaz ve doğrula (force: true - temiz dosyada dahi yazılır)
    // NOT: currentFilePath değeri ancak yazma ve doğrulama TAMAMEN başarılı olduğunda güncellenir!
    try {
      this.writeWorkspaceArchive(newPath, true)
    } catch (saveErr: any) {
      // Yazma veya doğrulama başarısız olursa: Yeni kilidi temizle, eski yol ve kilit KORUNUR
      if (newLockAcquired) {
        this.releaseFileLock(newPath)
      }
      return {
        success: false,
        error: `Farklı kaydetme işlemi başarısız oldu: ${saveErr.message}`
      }
    }

    // 3. Yazma ve doğrulama başarılı!
    // Eski dosya kilidini serbest bırak
    this.releaseFileLock(oldPath)
    // Aktif çalışma alanı yolunu yeni konuma güncelle
    this.currentFilePath = newPath
    this.initialHash = this.calculateCurrentHash()
    this.resetDirty()

    return { success: true, newPath }
  }

  public closeWorkspace(): void {
    workspaceKeyring.clearActiveKeys()
    if (this.db) {
      this.db.close()
      this.db = null
    }
    if (this.currentFilePath) {
      this.releaseFileLock(this.currentFilePath)
    }
    this.currentFilePath = null
    this.meta = null
    this.previewCacheDir = null
    if (fs.existsSync(this.tempDir)) fs.rmSync(this.tempDir, { recursive: true, force: true })
  }

  public replaceDatabase(sourceSqlitePath: string): void {
    if (!this.currentFilePath || !this.db || !this.meta)
      throw new Error('Açık bir çalışma alanı yok.')
    this.db.close()
    const newDbName = `database_${Date.now()}.sqlite`
    const dbPath = path.join(this.tempDir, newDbName)
    fs.copyFileSync(sourceSqlitePath, dbPath)
    this.meta.active_db_file = newDbName
    this.db = new Database(dbPath)
    this.db.pragma('secure_delete = ON')
    registerSqliteTextFunctions(this.db)
    this.db.pragma('journal_mode = WAL')
    this.db.pragma('foreign_keys = ON')
    ensureSchemaIntegrity(this.db)
    this.saveWorkspace()
  }

  public getDb(): Database.Database {
    if (!this.db) throw new Error('Veritabanı bağlı değil.')
    return this.db
  }
  public getDbPath(): string {
    if (!this.tempDir) throw new Error('Geçici dizin yok.')
    return path.join(this.tempDir, this.meta?.active_db_file || 'database.sqlite')
  }
  public getMeta(): WorkspaceMeta | null {
    return this.meta
  }
  public getCurrentFilePath(): string | null {
    return this.currentFilePath
  }

  public calculateCurrentHash(): string {
    if (!this.db || !this.tempDir) return ''
    try {
      try {
        this.db.pragma('wal_checkpoint(TRUNCATE)')
      } catch {}
      const dbPath = path.join(this.tempDir, this.meta?.active_db_file || 'database.sqlite')
      if (!fs.existsSync(dbPath)) return ''
      const content = fs.readFileSync(dbPath)
      const hash = crypto.createHash('sha256').update(content)
      const attachDir = path.join(this.tempDir, 'attachments')
      if (fs.existsSync(attachDir)) {
        for (const f of fs.readdirSync(attachDir).sort()) {
          try {
            const stat = fs.statSync(path.join(attachDir, f))
            hash.update(`${f}:${stat.size}:${stat.mtimeMs}`)
          } catch {}
        }
      }
      return hash.digest('hex')
    } catch {
      return ''
    }
  }

  public getDataVersion(): number {
    if (!this.db) return 0
    try {
      const row = this.db.prepare('PRAGMA data_version').get() as { data_version?: number }
      return row?.data_version ?? 0
    } catch {
      return 0
    }
  }

  public recordMutation(tableName?: string, action?: string, count: number = 1): void {
    if (count <= 0) return
    if (this.isReadOnly || this.isTampered) {
      console.warn('[DtmWorkspace] Dosya salt-okunur modunda; mutasyon kaydedilmedi.')
      return
    }
    const table = tableName || 'Veritabanı'
    const tableUpper = table.toUpperCase()
    if (
      [
        'LOG_SYSTEMLOG',
        'SETTINGS',
        'SCHEMA_MIGRATIONS',
        'SQLITE_SEQUENCE',
        'TANIM_SABLON',
        'TANIM_DETSISCACHE',
        'TANIM_TASINIRKOD',
        'TANIM_KIKLIMITLERI'
      ].includes(tableUpper) ||
      tableUpper.startsWith('SYS_') ||
      tableUpper.startsWith('TEMP_')
    ) {
      return
    }
    this.userMutationCount += count
    this.sessionMutationCount += count
    this.isDirty = true
    const nowIso = new Date().toISOString()
    if (this.meta) {
      this.meta.last_user_mutation_at = nowIso
    }
    this.lastMutationTime = new Date().toLocaleTimeString('tr-TR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    })
    const act = (action as 'insert' | 'update' | 'delete' | 'other') || 'other'
    const key = `${table}_${act}`
    const existing = this.mutationMap.get(key)
    if (existing) {
      existing.count += count
      existing.lastTime = this.lastMutationTime
    } else {
      this.mutationMap.set(key, {
        tableName: table,
        title: TABLE_FRIENDLY_NAMES[table] || table,
        action: act,
        actionLabel:
          act === 'insert'
            ? 'Yeni Kayıt Eklendi'
            : act === 'update'
              ? 'Bilgiler Güncellendi'
              : act === 'delete'
                ? 'Kayıt Silindi'
                : 'Veri Düzenlendi',
        count,
        lastTime: this.lastMutationTime
      })
    }
    this.notifyDirtyChange(true)
  }

  public isReadOnlyState(): boolean {
    return this.isReadOnly
  }

  public isTamperedState(): boolean {
    return this.isTampered
  }

  public getSessionStatus(): { isReadOnly: boolean; isTampered: boolean; tamperReason?: string } {
    return {
      isReadOnly: this.isReadOnly,
      isTampered: this.isTampered,
      tamperReason: this.tamperReason || undefined
    }
  }

  public isDirtyState(): boolean {
    return !!(this.db && this.currentFilePath && this.isDirty && this.userMutationCount > 0)
  }

  public resetDirty(): void {
    this.isDirty = false
    this.userMutationCount = 0
    this.mutationMap.clear()
    this.lastMutationTime = null
    this.initialDataVersion = this.getDataVersion()
    this.initialHash = this.calculateCurrentHash()
    this.notifyDirtyChange(false)
  }

  public getDirtySummary() {
    const isDirty = this.isDirtyState()
    const items = Array.from(this.mutationMap.values())
    if (isDirty && items.length === 0) {
      items.push({
        tableName: 'Veritabanı',
        title: 'Çalışma Dosyası Değişiklikleri',
        action: 'other',
        actionLabel: 'Düzenlendi',
        count: Math.max(this.userMutationCount, 1),
        lastTime: this.lastMutationTime || 'Az önce'
      })
    }
    return {
      isDirty,
      totalChanges: isDirty
        ? Math.max(
            this.userMutationCount,
            items.reduce((acc, it) => acc + (it.count || 1), 0),
            1
          )
        : 0,
      lastModifiedAt: this.lastMutationTime,
      items: isDirty ? items : []
    }
  }

  public notifyDirtyChange(dirty: boolean): void {
    try {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) {
          win.webContents.send('workspace:dirty-changed', dirty)
          if (this.currentFilePath) {
            win.setTitle(`${dirty ? '● ' : ''}${path.basename(this.currentFilePath)} - TEMİN 360`)
          }
        }
      }
    } catch {}
  }

  public hasChanges(target: 'gdrive' | 'email' | 'any' = 'any'): boolean {
    if (!this.db || !this.currentFilePath) return false

    // 1. Henüz diske kaydedilmemiş bellek içi kullanıcı mutasyonları varsa değişiklik var
    if (this.isDirtyState() || this.userMutationCount > 0) {
      return true
    }

    if (target === 'gdrive' || target === 'email') {
      const isGdrive = target === 'gdrive'
      const syncedRev = isGdrive ? this.lastSyncedGdriveRevision : this.lastSyncedEmailRevision
      const currentRev = this.meta?.data_revision

      // Kullanıcı veritabanında düzenleme yapıp diske kaydettiyse data_revision artmıştır
      if (typeof currentRev === 'number' && typeof syncedRev === 'number') {
        if (currentRev !== syncedRev) {
          return true
        }
      }

      // Bu oturumda kullanıcı mutasyonu gerçekleşmişse buluta aktarılacak değişiklik vardır
      if (this.sessionMutationCount > 0) {
        return true
      }

      // SQLite settings tablosunda kayıtlı son senkronize revizyonu kontrol et
      try {
        const revKey = isGdrive ? 'lastGdriveSyncRevision' : 'lastEmailSyncRevision'
        const row = this.db.prepare(`SELECT value FROM settings WHERE key = ?`).get(revKey) as {
          value?: string
        }
        if (row?.value && typeof currentRev === 'number') {
          const parsed = parseInt(row.value, 10)
          if (!isNaN(parsed) && parsed !== currentRev) {
            return true
          }
        }
      } catch {}

      // Hash bazlı kontrol
      const current = this.calculateCurrentHash()
      if (!current) return false

      const syncedHash = isGdrive ? this.lastSyncedGdriveHash : this.lastSyncedEmailHash
      if (syncedHash && syncedHash !== current) {
        return true
      }

      try {
        const hashKey = isGdrive ? 'lastGdriveSyncHash' : 'lastEmailSyncHash'
        const row = this.db.prepare(`SELECT value FROM settings WHERE key = ?`).get(hashKey) as {
          value?: string
        }
        if (row?.value) {
          return row.value !== current
        }
      } catch {}

      // Dosya hiç senkronize edilmemişse ve bu oturumda işlem yapıldıysa
      if (syncedRev === null && !syncedHash && this.sessionMutationCount > 0) {
        return true
      }

      return false
    }

    // target === 'any'
    const current = this.calculateCurrentHash()
    if (!current) return false
    return current !== this.initialHash
  }

  public markSynced(target: 'gdrive' | 'email'): void {
    if (!this.db) return
    try {
      const isGdrive = target === 'gdrive'
      const currentRev = this.meta?.data_revision ?? 1
      if (isGdrive) {
        this.lastSyncedGdriveRevision = currentRev
      } else {
        this.lastSyncedEmailRevision = currentRev
      }

      const revKey = isGdrive ? 'lastGdriveSyncRevision' : 'lastEmailSyncRevision'
      this.db
        .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`)
        .run(revKey, String(currentRev))

      const currentHash = this.calculateCurrentHash()
      if (currentHash) {
        if (isGdrive) {
          this.lastSyncedGdriveHash = currentHash
        } else {
          this.lastSyncedEmailHash = currentHash
        }
        const hashKey = isGdrive ? 'lastGdriveSyncHash' : 'lastEmailSyncHash'
        this.db
          .prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`)
          .run(hashKey, currentHash)
      }

      this.sessionMutationCount = 0
    } catch (err) {
      console.warn(`[DtmWorkspace] markSynced(${target}) uyarısı:`, err)
    }
  }

  public isOpen(): boolean {
    return !!this.db
  }

  private ensureTempDir() {
    if (fs.existsSync(this.tempDir)) fs.rmSync(this.tempDir, { recursive: true, force: true })
    fs.mkdirSync(this.tempDir, { recursive: true })
  }
}
