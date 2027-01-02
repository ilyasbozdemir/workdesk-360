import fs from 'node:fs'
import path from 'node:path'
import {
  ensureMetaTables,
  getDbSchemaVersion,
  getMaxSchemaVersion,
  runMigrations
} from './migrationEngine.js'
import { syncDatabaseSchema } from './schemaSync.js'
import type {
  DatabaseSchemaDef,
  ProceduralMigrationFn,
  SchemaManifest,
  SchemaSyncResult,
  SqliteLikeDatabase
} from './types.js'
import type { FileFormatRegistry } from '../file/fileFormats.js'
import type { RecentFilesStore } from '../file/recentFiles.js'

export interface ProjectMeta {
  appId: string | null
  appVersion: string | null
  schemaVersion: number
  filePath: string
}

export interface ProjectFileManagerOptions {
  appId: string
  appVersion: string
  /** better-sqlite3 constructor veya uyumlu factory */
  openSqlite: (filePath: string) => SqliteLikeDatabase
  fileFormats: FileFormatRegistry
  recentFiles?: RecentFilesStore
  schemaDef: DatabaseSchemaDef
  manifests?: SchemaManifest[]
  appManifest?: SchemaManifest
  proceduralMigrations?: Record<number, ProceduralMigrationFn>
  foreignKeysOffSchemas?: number[]
  /** Dosya açılışında otomatik yedekleme dizini (verilirse migration öncesi kopyalar) */
  backupDir?: string
}

export interface OpenProjectResult {
  db: SqliteLikeDatabase
  meta: ProjectMeta
  migrated: { fromVersion: number; toVersion: number; applied: number[] }
  synced: SchemaSyncResult
  backupPath?: string
}

/**
 * Tek bir SQLite proje dosyası için Create / Open / Close / Backup / Meta yaşam döngüsü yöneticisi.
 */
export class ProjectFileManager {
  private activeDb: SqliteLikeDatabase | null = null
  private activePath: string | null = null

  constructor(private readonly options: ProjectFileManagerOptions) {}

  getActive(): { db: SqliteLikeDatabase; filePath: string } | null {
    if (!this.activeDb || !this.activePath) return null
    return { db: this.activeDb, filePath: this.activePath }
  }

  readMeta(db: SqliteLikeDatabase, filePath: string): ProjectMeta {
    ensureMetaTables(db)
    const getSetting = (key: string): string | null => {
      const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
        | { value?: string }
        | undefined
      return row?.value ?? null
    }
    return {
      appId: getSetting('appId'),
      appVersion: getSetting('appVersion'),
      schemaVersion: getDbSchemaVersion(db),
      filePath
    }
  }

  createProjectFile(targetPath: string, displayName?: string): OpenProjectResult {
    const resolved = path.resolve(this.options.fileFormats.ensureExtension(targetPath))
    fs.mkdirSync(path.dirname(resolved), { recursive: true })
    if (fs.existsSync(resolved)) {
      throw new Error(`Proje dosyası zaten mevcut: ${resolved}`)
    }

    this.closeActive()
    const db = this.options.openSqlite(resolved)
    ensureMetaTables(db)

    // Performans ve bütünlük için önerilen SQLite pragma'ları
    db.exec('PRAGMA journal_mode = WAL;')
    db.exec('PRAGMA foreign_keys = ON;')

    const synced = syncDatabaseSchema(db, this.options.schemaDef)
    const targetSchema = getMaxSchemaVersion(this.options.manifests ?? [], this.options.appManifest)

    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('appId', ?);").run(
      this.options.appId
    )
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('appVersion', ?);").run(
      this.options.appVersion
    )
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('dbSchemaVersion', ?);").run(
      String(targetSchema)
    )
    db.prepare(
      "INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'));"
    ).run(targetSchema)

    this.activeDb = db
    this.activePath = resolved

    const meta = this.readMeta(db, resolved)
    this.options.recentFiles?.addRecentFile(
      resolved,
      displayName ?? this.options.fileFormats.stripExtension(path.basename(resolved)),
      { schemaVersion: meta.schemaVersion, appVersion: meta.appVersion ?? undefined }
    )

    return {
      db,
      meta,
      migrated: { fromVersion: targetSchema, toVersion: targetSchema, applied: [] },
      synced
    }
  }

  openProjectFile(filePath: string, displayName?: string): OpenProjectResult {
    const resolved = path.resolve(filePath)
    if (!this.options.fileFormats.isSupportedFile(resolved)) {
      throw new Error(`Desteklenmeyen dosya formatı: ${resolved}`)
    }
    if (!fs.existsSync(resolved)) {
      throw new Error(`Dosya bulunamadı: ${resolved}`)
    }

    this.closeActive()
    const db = this.options.openSqlite(resolved)
    ensureMetaTables(db)

    db.exec('PRAGMA journal_mode = WAL;')
    db.exec('PRAGMA foreign_keys = ON;')

    const currentSchema = getDbSchemaVersion(db)
    const targetSchema = getMaxSchemaVersion(this.options.manifests ?? [], this.options.appManifest)

    let backupPath: string | undefined
    if (currentSchema < targetSchema && this.options.backupDir) {
      backupPath = this.backupFile(resolved, this.options.backupDir, `pre-v${targetSchema}`)
    }

    const migrated = runMigrations(db, currentSchema, {
      manifests: this.options.manifests ?? [],
      appManifest: this.options.appManifest,
      dbSchemaDef: this.options.schemaDef,
      proceduralMigrations: this.options.proceduralMigrations,
      foreignKeysOffSchemas: this.options.foreignKeysOffSchemas,
      filePath: resolved
    })

    const synced = syncDatabaseSchema(db, this.options.schemaDef)

    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('appVersion', ?);").run(
      this.options.appVersion
    )

    this.activeDb = db
    this.activePath = resolved

    const meta = this.readMeta(db, resolved)
    this.options.recentFiles?.addRecentFile(
      resolved,
      displayName ?? this.options.fileFormats.stripExtension(path.basename(resolved)),
      { schemaVersion: meta.schemaVersion, appVersion: meta.appVersion ?? undefined }
    )

    return { db, meta, migrated, synced, backupPath }
  }

  backupFile(sourcePath: string, backupDir: string, reason = 'manual'): string {
    const resolved = path.resolve(sourcePath)
    fs.mkdirSync(backupDir, { recursive: true })
    const ext = path.extname(resolved)
    const base = path.basename(resolved, ext)
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    const dest = path.join(backupDir, `${base}.${reason}.${stamp}${ext}`)
    fs.copyFileSync(resolved, dest)
    return dest
  }

  closeActive(): void {
    if (this.activeDb?.close) {
      this.activeDb.close()
    }
    this.activeDb = null
    this.activePath = null
  }
}
