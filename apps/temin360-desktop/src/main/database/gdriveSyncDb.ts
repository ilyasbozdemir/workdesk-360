import crypto from 'crypto'
import fs from 'fs'
import os from 'os'
import path from 'path'
import Database from 'better-sqlite3'
import * as electron from 'electron'

export interface GdriveProjectState {
  project_key: string
  file_path: string | null
  last_sync_at: string | null
  last_sync_device: string | null
  last_sync_revision: number | null
  last_sync_hash: string | null
  content_hash: string | null
  last_backup_file_id: string | null
  last_backup_file_name: string | null
  last_backup_id: string | null
  updated_at: string
}

export interface GdriveBackupHistoryRow {
  id: number
  project_key: string
  file_name: string
  gdrive_file_id: string | null
  backup_id: string | null
  size_bytes: number | null
  sha256: string | null
  app_version: string | null
  status: string
  created_at: string
}

export interface GdriveDismissedFileRow {
  gdrive_file_id: string
  file_name: string | null
  project_key: string | null
  reason: 'deleted' | 'dismissed'
  dismissed_at: string
}

function resolveUserDataDir(dirOverride?: string): string {
  if (dirOverride) return dirOverride
  try {
    const appObj = electron?.app
    if (appObj && typeof appObj.getPath === 'function') {
      const p = appObj.getPath('userData')
      if (p) return p
    }
  } catch {
    // Headless Vitest / Node test runner ortamında electron.app olmayabilir
  }
  return path.join(os.tmpdir(), 'temin360-test-userdata')
}

export function getGdriveSyncDbPath(dirOverride?: string): string {
  const baseDir = resolveUserDataDir(dirOverride)
  return path.join(baseDir, 'gdrive-sync.sqlite')
}

export function buildProjectKey(projectId?: string | null, filePath?: string | null): string {
  const cleanId = String(projectId || '').trim()
  if (cleanId) return `proj:${cleanId}`
  const cleanPath = String(filePath || '')
    .trim()
    .toLowerCase()
  if (cleanPath) {
    const digest = crypto.createHash('sha1').update(cleanPath).digest('hex').slice(0, 16)
    return `path:${digest}`
  }
  return 'default'
}

export function computeFileSha256(filePath: string): string | null {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null
    const data = fs.readFileSync(filePath)
    return crypto.createHash('sha256').update(data).digest('hex')
  } catch {
    return null
  }
}

/**
 * Google Drive senkronizasyon durumunu ana `.temin` çalışma dosyasından tamamen
 * bağımsız, cihaza özel harici `gdrive-sync.sqlite` dosyasında saklar.
 *
 * Amaç:
 * - Çalışma dosyası cihazlar arasında gezdiğinde Drive senkronizasyon geçmişi/durumu karışmasın.
 * - Uygulama kapanışında veya açılışında içerik değişmediği halde tekrar tekrar push yapılmasın.
 * - Ayarlardan silinen veya yoksayılan yedekler için "Drive'da daha güncel sürüm var!" diye diretilmesin.
 */
export class GdriveSyncStore {
  private db: Database.Database | null = null
  private currentPath: string | null = null

  constructor(private readonly dirOverride?: string) {}

  private ensureDb(): Database.Database {
    const targetPath = getGdriveSyncDbPath(this.dirOverride)
    if (this.db && this.currentPath === targetPath) {
      return this.db
    }
    this.close()
    const dir = path.dirname(targetPath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    const db = new Database(targetPath)
    db.pragma('journal_mode = WAL')
    db.pragma('synchronous = NORMAL')
    db.exec(`
      CREATE TABLE IF NOT EXISTS gdrive_project_state (
        project_key TEXT PRIMARY KEY,
        file_path TEXT,
        last_sync_at TEXT,
        last_sync_device TEXT,
        last_sync_revision INTEGER,
        last_sync_hash TEXT,
        content_hash TEXT,
        last_backup_file_id TEXT,
        last_backup_file_name TEXT,
        last_backup_id TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS gdrive_backup_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_key TEXT NOT NULL,
        file_name TEXT NOT NULL,
        gdrive_file_id TEXT,
        backup_id TEXT,
        size_bytes INTEGER,
        sha256 TEXT,
        app_version TEXT,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS gdrive_dismissed_files (
        gdrive_file_id TEXT PRIMARY KEY,
        file_name TEXT,
        project_key TEXT,
        reason TEXT NOT NULL,
        dismissed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS gdrive_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_gdrive_history_project
        ON gdrive_backup_history (project_key, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_gdrive_dismissed_project
        ON gdrive_dismissed_files (project_key);
    `)
    this.db = db
    this.currentPath = targetPath
    return db
  }

  close(): void {
    if (this.db) {
      try {
        this.db.close()
      } catch {
        // ignore close error
      }
      this.db = null
      this.currentPath = null
    }
  }

  getConfig(key: string): string | null {
    const db = this.ensureDb()
    const row = db.prepare('SELECT value FROM gdrive_config WHERE key = ?').get(key) as
      | { value?: string }
      | undefined
    return row?.value ?? null
  }

  setConfig(key: string, value: string): void {
    const db = this.ensureDb()
    db.prepare(
      `INSERT INTO gdrive_config (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    ).run(key, value, new Date().toISOString())
  }

  deleteConfig(key: string): void {
    const db = this.ensureDb()
    db.prepare('DELETE FROM gdrive_config WHERE key = ?').run(key)
  }

  getProjectState(projectKey: string): GdriveProjectState | null {
    const db = this.ensureDb()
    const row = db
      .prepare('SELECT * FROM gdrive_project_state WHERE project_key = ?')
      .get(projectKey) as GdriveProjectState | undefined
    return row ?? null
  }

  upsertProjectState(input: {
    projectKey: string
    filePath?: string | null
    lastSyncAt?: string | null
    lastSyncDevice?: string | null
    lastSyncRevision?: number | null
    lastSyncHash?: string | null
    contentHash?: string | null
    lastBackupFileId?: string | null
    lastBackupFileName?: string | null
    lastBackupId?: string | null
  }): void {
    const db = this.ensureDb()
    const existing = this.getProjectState(input.projectKey)
    const now = new Date().toISOString()
    db.prepare(
      `INSERT INTO gdrive_project_state (
        project_key, file_path, last_sync_at, last_sync_device,
        last_sync_revision, last_sync_hash, content_hash,
        last_backup_file_id, last_backup_file_name, last_backup_id, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(project_key) DO UPDATE SET
        file_path = excluded.file_path,
        last_sync_at = excluded.last_sync_at,
        last_sync_device = excluded.last_sync_device,
        last_sync_revision = excluded.last_sync_revision,
        last_sync_hash = excluded.last_sync_hash,
        content_hash = excluded.content_hash,
        last_backup_file_id = excluded.last_backup_file_id,
        last_backup_file_name = excluded.last_backup_file_name,
        last_backup_id = excluded.last_backup_id,
        updated_at = excluded.updated_at`
    ).run(
      input.projectKey,
      input.filePath !== undefined ? input.filePath : existing?.file_path ?? null,
      input.lastSyncAt !== undefined ? input.lastSyncAt : existing?.last_sync_at ?? null,
      input.lastSyncDevice !== undefined ? input.lastSyncDevice : existing?.last_sync_device ?? null,
      input.lastSyncRevision !== undefined
        ? input.lastSyncRevision
        : existing?.last_sync_revision ?? null,
      input.lastSyncHash !== undefined ? input.lastSyncHash : existing?.last_sync_hash ?? null,
      input.contentHash !== undefined ? input.contentHash : existing?.content_hash ?? null,
      input.lastBackupFileId !== undefined
        ? input.lastBackupFileId
        : existing?.last_backup_file_id ?? null,
      input.lastBackupFileName !== undefined
        ? input.lastBackupFileName
        : existing?.last_backup_file_name ?? null,
      input.lastBackupId !== undefined ? input.lastBackupId : existing?.last_backup_id ?? null,
      now
    )
  }

  /**
   * Harici SQLite kaydına göre bu `.temin` dosyasının son yüklenen sürümle
   * içerik olarak farklı olup olmadığını kontrol eder.
   * Eşleşen içerik hash'i varsa tekrar push edilmesini engeller.
   */
  hasUnpushedChanges(input: {
    projectKey: string
    filePath: string
    dataRevision?: number | null
  }): boolean {
    const state = this.getProjectState(input.projectKey)
    const currentHash = computeFileSha256(input.filePath)
    if (!state) {
      return true
    }
    if (currentHash && state.content_hash) {
      return currentHash !== state.content_hash
    }
    if (
      typeof input.dataRevision === 'number' &&
      typeof state.last_sync_revision === 'number'
    ) {
      return input.dataRevision !== state.last_sync_revision
    }
    return !state.last_sync_at
  }

  recordBackupEvent(input: {
    projectKey: string
    fileName: string
    gdriveFileId?: string | null
    backupId?: string | null
    sizeBytes?: number | null
    sha256?: string | null
    appVersion?: string | null
    status: 'uploaded' | 'downloaded' | 'deleted'
  }): void {
    const db = this.ensureDb()
    db.prepare(
      `INSERT INTO gdrive_backup_history (
        project_key, file_name, gdrive_file_id, backup_id,
        size_bytes, sha256, app_version, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      input.projectKey,
      input.fileName,
      input.gdriveFileId ?? null,
      input.backupId ?? null,
      input.sizeBytes ?? null,
      input.sha256 ?? null,
      input.appVersion ?? null,
      input.status,
      new Date().toISOString()
    )
  }

  getKnownBackupFileIds(projectKey?: string): string[] {
    const db = this.ensureDb()
    const rows = projectKey
      ? (db
          .prepare(
            `SELECT DISTINCT gdrive_file_id FROM gdrive_backup_history
             WHERE project_key = ? AND gdrive_file_id IS NOT NULL AND gdrive_file_id != ''`
          )
          .all(projectKey) as Array<{ gdrive_file_id: string }>)
      : (db
          .prepare(
            `SELECT DISTINCT gdrive_file_id FROM gdrive_backup_history
             WHERE gdrive_file_id IS NOT NULL AND gdrive_file_id != ''`
          )
          .all() as Array<{ gdrive_file_id: string }>)
    return rows.map((r) => r.gdrive_file_id)
  }

  markFileDismissed(input: {
    gdriveFileId: string
    fileName?: string | null
    projectKey?: string | null
    reason: 'deleted' | 'dismissed'
  }): void {
    const db = this.ensureDb()
    db.prepare(
      `INSERT INTO gdrive_dismissed_files (gdrive_file_id, file_name, project_key, reason, dismissed_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(gdrive_file_id) DO UPDATE SET
         file_name = excluded.file_name,
         project_key = excluded.project_key,
         reason = excluded.reason,
         dismissed_at = excluded.dismissed_at`
    ).run(
      input.gdriveFileId,
      input.fileName ?? null,
      input.projectKey ?? null,
      input.reason,
      new Date().toISOString()
    )
  }

  getDismissedFileIds(projectKey?: string): string[] {
    const db = this.ensureDb()
    const rows = projectKey
      ? (db
          .prepare(
            'SELECT gdrive_file_id FROM gdrive_dismissed_files WHERE project_key = ? OR project_key IS NULL'
          )
          .all(projectKey) as Array<{ gdrive_file_id: string }>)
      : (db
          .prepare('SELECT gdrive_file_id FROM gdrive_dismissed_files')
          .all() as Array<{ gdrive_file_id: string }>)
    return rows.map((r) => r.gdrive_file_id)
  }

  isFileDismissed(gdriveFileId: string): boolean {
    const db = this.ensureDb()
    const row = db
      .prepare('SELECT 1 FROM gdrive_dismissed_files WHERE gdrive_file_id = ?')
      .get(gdriveFileId)
    return Boolean(row)
  }

  clearDeletedFileFromProjectState(gdriveFileId: string): void {
    const db = this.ensureDb()
    db.prepare(
      `UPDATE gdrive_project_state
       SET last_backup_file_id = NULL, last_backup_file_name = NULL, updated_at = ?
       WHERE last_backup_file_id = ?`
    ).run(new Date().toISOString(), gdriveFileId)
  }

  /**
   * Kullanıcı ayarlardan Google Drive bağlantısını kaldırdığında/sildiğinde:
   * harici senkronizasyon durumunu sıfırlar ve koparıldığını işaretler.
   */
  resetAllStateOnDisconnect(): void {
    const db = this.ensureDb()
    db.transaction(() => {
      db.prepare('DELETE FROM gdrive_project_state').run()
      db.prepare('DELETE FROM gdrive_backup_history').run()
      db.prepare('DELETE FROM gdrive_dismissed_files').run()
      db.prepare(
        `INSERT INTO gdrive_config (key, value, updated_at)
         VALUES ('disconnected_at', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).run(new Date().toISOString(), new Date().toISOString())
      db.prepare("DELETE FROM gdrive_config WHERE key = 'auto_sync_enabled'").run()
    })()
  }

  getHistory(projectKey: string, limit = 20): GdriveBackupHistoryRow[] {
    const db = this.ensureDb()
    return db
      .prepare(
        `SELECT * FROM gdrive_backup_history
         WHERE project_key = ?
         ORDER BY id DESC
         LIMIT ?`
      )
      .all(projectKey, limit) as GdriveBackupHistoryRow[]
  }
}

export const gdriveSyncStore = new GdriveSyncStore()
