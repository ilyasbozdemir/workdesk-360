/* eslint-disable */
import Database from 'better-sqlite3'
import { manifests, appManifests } from './schema-manifest/index'
import { runV53FirmaExpansionMigration } from './migrations/schema-v53-firma-expansion'
import { runV54DocumentInstanceMigration } from './migrations/schema-v54-document-instance'
import { runV55SablonDogrulamaMigration } from './migrations/schema-v55-sablon-dogrulama'
import { runV57FieldEncryptionMigration } from './migrations/schema-v57-field-encryption'

export interface SchemaChange {
  schema: number
  type: string
  description: string
  tables_added?: string[]
  columns_added?: { table: string; column: string }[]
  raw_sql?: string[]
}

export interface DesktopAppVersionMap {
  'temin360-desktop'?: string
  'ihale360-desktop'?: string
  'devlet-ihale-2886-desktop'?: string
  [key: string]: string | undefined
}

export interface AppVersionManifest {
  app: string
  target?: string
  target_scope?: string
  version?: string
  suite?: string
  apps?: DesktopAppVersionMap
  schema_min: number
  schema_max: number
  release_date: string
  changes: SchemaChange[]
  inheritsHistoricalSuiteManifests?: boolean
  shared_schema_scope?: string
}

/**
 * Desteklenen tüm masaüstü uygulamalarının aktif sürümlerini döndürür
 */
export function getDesktopAppVersions(): DesktopAppVersionMap {
  const current = getCurrentAppManifest()
  return (
    current.apps || {
      'temin360-desktop': '1.0.0-rc.7',
      'ihale360-desktop': '1.0.0-beta.1',
      'devlet-ihale-2886-desktop': '1.0.0-beta.1'
    }
  )
}

/**
 * Belirli bir masaüstü uygulaması için şema manifestindeki sürümü döndürür
 */
export function getDesktopAppVersion(appName: string): string | undefined {
  const versions = getDesktopAppVersions()
  return versions[appName]
}

/**
 * Belirli bir uygulama için özel şema manifestini döndürür.
 * (temin360-desktop, ihale360-desktop, devlet-ihale-2886-desktop)
 */
export function getAppManifest(appName: string): AppVersionManifest {
  if (appManifests && appManifests[appName]) {
    return appManifests[appName]
  }
  if (appName.includes('temin') && appManifests['temin360-desktop']) {
    return appManifests['temin360-desktop']
  }
  if (appName.includes('ihale360') && appManifests['ihale360-desktop']) {
    return appManifests['ihale360-desktop']
  }
  if (appName.includes('2886') && appManifests['devlet-ihale-2886-desktop']) {
    return appManifests['devlet-ihale-2886-desktop']
  }
  return getCurrentAppManifest()
}

/**
 * Belirli bir uygulama için geçerli azami şema sürümünü döndürür
 */
export function getAppSchemaMax(appName: string): number {
  const manifest = getAppManifest(appName)
  return manifest?.schema_max || getMaxSchemaVersion()
}

export function getMaxSchemaVersion(): number {
  if (!manifests || manifests.length === 0) return 1
  return Math.max(...manifests.map((m) => m.schema_max || 0), 1)
}

export function getCurrentAppManifest(): AppVersionManifest {
  if (!manifests || manifests.length === 0) {
    return {
      app: '1.0.0',
      schema_min: 1,
      schema_max: 1,
      release_date: new Date().toISOString().split('T')[0],
      changes: []
    }
  }
  return manifests[manifests.length - 1]
}

export const CURRENT_SCHEMA_MAX = getMaxSchemaVersion()
export const CURRENT_SCHEMA_VERSION = CURRENT_SCHEMA_MAX

export interface PendingMigrationInfo {
  schema: number
  description: string
}

export interface MigrationOptions {
  appId?: string
  targetSchemaMax?: number
  /** Göç edilen `.temin` dosyasının yolu — log'larda hangi dosyada ne değiştiğini gösterir. */
  filePath?: string
}

/** Migration log'larında kullanılacak kısa dosya etiketi. */
function migrationFileLabel(options?: MigrationOptions | string): string {
  const filePath = typeof options === 'object' ? options?.filePath : undefined
  if (!filePath) return ''
  try {
    // Node tarafında path.basename kullanmadan platform bağımsız ayırma
    const normalized = String(filePath).replace(/\\/g, '/')
    const base = normalized.split('/').pop() || filePath
    return ` [dosya: ${base}]`
  } catch {
    return ''
  }
}

/**
 * Belirli bir uygulama ve sürüm aralığı için şema değişikliklerini çözer.
 * Hem ortak suite manifestolarını (tarihsel v1..v45) hem de uygulamaya özel
 * manifest değişikliklerini (v46+) birleştirir.
 */
export function resolveMigrationChanges(
  fromVersion: number,
  options?: MigrationOptions | string
): { maxSchema: number; pendingChanges: SchemaChange[]; appManifest?: AppVersionManifest } {
  const appId = typeof options === 'string' ? options : options?.appId
  const explicitMax = typeof options === 'object' ? options?.targetSchemaMax : undefined

  let appManifest: AppVersionManifest | undefined = undefined
  let maxSchema = explicitMax || getMaxSchemaVersion()

  if (appId) {
    appManifest = getAppManifest(appId)
    if (!explicitMax && appManifest?.schema_max) {
      maxSchema = appManifest.schema_max
    }
  }

  const changeMap = new Map<number, SchemaChange>()

  // 1. Ortak / Doğrudan Temin Tarihsel Suite Manifestoları
  // Yalnızca manifestosunda inheritsHistoricalSuiteManifests true olan veya varsayılan Temin 360 için dahil edilir.
  const shouldInheritSuite = appManifest
    ? Boolean(appManifest.inheritsHistoricalSuiteManifests)
    : !appId || appId === 'temin360-desktop'

  if (shouldInheritSuite) {
    for (const v of manifests) {
      if (v.changes) {
        for (const change of v.changes) {
          changeMap.set(change.schema, change)
        }
      }
    }
  }

  // 2. Uygulama Bazlı Manifest Değişiklikleri
  if (appManifest?.changes) {
    for (const change of appManifest.changes) {
      changeMap.set(change.schema, change)
    }
  }

  const allChanges = Array.from(changeMap.values()).sort((a, b) => a.schema - b.schema)
  const pendingChanges = allChanges.filter((c) => c.schema > fromVersion && c.schema <= maxSchema)

  return { maxSchema, pendingChanges, appManifest }
}

export function getPendingMigrations(
  fromVersion: number,
  options?: MigrationOptions | string
): PendingMigrationInfo[] {
  const { pendingChanges } = resolveMigrationChanges(fromVersion, options)
  return pendingChanges.map((c) => ({
    schema: c.schema,
    description: c.description
  }))
}

function formatSqlDefault(defaultVal: any): string {
  if (typeof defaultVal === 'string') {
    const trimmed = defaultVal.trim()
    const upper = trimmed.toUpperCase()
    const isSqlKeywordOrExpr =
      upper === 'CURRENT_TIMESTAMP' ||
      upper === 'NULL' ||
      upper === 'CURRENT_DATE' ||
      upper === 'CURRENT_TIME' ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
      !isNaN(Number(trimmed))
    if (!isSqlKeywordOrExpr) {
      return `'${trimmed.replace(/'/g, "''")}'`
    }
    return trimmed
  }
  return String(defaultVal)
}

export function runMigrations(
  db: Database.Database,
  fromVersion: number,
  dbSchemaDef: any,
  options?: MigrationOptions | string
): void {
  const { maxSchema, pendingChanges, appManifest } = resolveMigrationChanges(fromVersion, options)
  if (fromVersion >= maxSchema || pendingChanges.length === 0) return

  const appLabel = appManifest?.app ? ` [${appManifest.app}]` : ''
  const fileLabel = migrationFileLabel(options)
  console.log(`v${fromVersion} sürümünden v${maxSchema}${appLabel}${fileLabel} sürümüne veritabanı göçü başlatılıyor...`)

  db.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);')
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);')

  // v53/v54/v57 tablo yeniden inşası içerdiği için PRAGMA foreign_keys = OFF transaction dışından ayarlanmalıdır (SQLite kuralı).
  const needsFkOff = pendingChanges.some((c) => c.schema === 53 || c.schema === 54 || c.schema === 57)
  let previousFkState: number | null = null
  if (needsFkOff) {
    try {
      const fkRow = db.prepare('PRAGMA foreign_keys;').get() as { foreign_keys?: number } | undefined
      previousFkState = fkRow?.foreign_keys ?? 1
      db.exec('PRAGMA foreign_keys = OFF;')
    } catch {}
  }

  const executeMigrationsTransaction = db.transaction(() => {
    for (const change of pendingChanges) {
      console.log(`[Migration v${change.schema}]${fileLabel} ${change.description} çalıştırılıyor...`)
      try {
        if (change.schema === 53) {
          runV53FirmaExpansionMigration(db, fileLabel)
          db.prepare(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('dbSchemaVersion', ?);"
          ).run(change.schema.toString())
          try {
            db.prepare(
              "INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'));"
            ).run(change.schema)
          } catch {}
          continue
        }
        if (change.schema === 54) {
          runV54DocumentInstanceMigration(db, fileLabel)
          db.prepare(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('dbSchemaVersion', ?);"
          ).run(change.schema.toString())
          try {
            db.prepare(
              "INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'));"
            ).run(change.schema)
          } catch {}
          continue
        }
        if (change.schema === 55) {
          runV55SablonDogrulamaMigration(db, fileLabel)
          db.prepare(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('dbSchemaVersion', ?);"
          ).run(change.schema.toString())
          try {
            db.prepare(
              "INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'));"
            ).run(change.schema)
          } catch {}
          continue
        }
        if (change.schema === 57) {
          runV57FieldEncryptionMigration(db, fileLabel)
          db.prepare(
            "INSERT OR REPLACE INTO settings (key, value) VALUES ('dbSchemaVersion', ?);"
          ).run(change.schema.toString())
          try {
            db.prepare(
              "INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'));"
            ).run(change.schema)
          } catch {}
          continue
        }
        if (change.tables_added && change.tables_added.length > 0) {
          for (const tableName of change.tables_added) {
            const tableDef = dbSchemaDef?.tables?.find((t: any) => t.name === tableName)
            if (!tableDef) {
              if (!change.raw_sql || change.raw_sql.length === 0) {
                console.warn(`Tablo tanımı bulunamadı: ${tableName}`)
              }
              continue
            }

            const columnsSql = tableDef.columns
              .map((col: any) => {
                let colDef = '"' + col.name + '" ' + col.type
                if (col.primaryKey) colDef += ' PRIMARY KEY'
                if (col.autoIncrement) colDef += ' AUTOINCREMENT'
                if (col.unique) colDef += ' UNIQUE'
                if (col.notNull) colDef += ' NOT NULL'
                if (col.default !== undefined) {
                  colDef += ' DEFAULT ' + formatSqlDefault(col.default)
                }
                return colDef
              })
              .join(', ')

            const constraintsSql = (tableDef as any).constraints
              ? ', ' + (tableDef as any).constraints.join(', ')
              : ''
            db.exec(`CREATE TABLE IF NOT EXISTS ${tableName} (${columnsSql}${constraintsSql});`)

            if (tableDef.initialData && tableDef.initialData.length > 0) {
              tableDef.initialData.forEach((row: any) => {
                const keys = Object.keys(row)
                const values = Object.values(row).map((v) =>
                  typeof v === 'string' ? "'" + v.replace(/'/g, "''") + "'" : v
                )
                db.exec(
                  `INSERT OR IGNORE INTO ${tableName} (${keys.join(', ')}) VALUES (${values.join(
                    ', '
                  )});`
                )
              })
            }
          }
        }

        if (change.columns_added && change.columns_added.length > 0) {
          for (const colAdd of change.columns_added) {
            const tableDef = dbSchemaDef?.tables?.find((t: any) => t.name === colAdd.table)
            if (!tableDef) {
              if (!change.raw_sql || change.raw_sql.length === 0) {
                console.warn(`Tablo tanımı bulunamadı: ${colAdd.table}`)
              }
              continue
            }
            const colDef = tableDef.columns?.find((c: any) => c.name === colAdd.column)
            if (!colDef) {
              if (!change.raw_sql || change.raw_sql.length === 0) {
                console.warn(`Kolon tanımı bulunamadı: ${colAdd.table}.${colAdd.column}`)
              }
              continue
            }

            let sqlDef = '"' + colDef.name + '" ' + colDef.type
            const d = (colDef as any).default
            if (d !== undefined) {
              if (typeof d === 'string') {
                const upper = d.trim().toUpperCase()
                if (
                  upper === 'CURRENT_TIMESTAMP' ||
                  upper === 'CURRENT_DATE' ||
                  upper === 'CURRENT_TIME'
                ) {
                  // SQLite ALTER TABLE ADD COLUMN does NOT allow non-constant defaults like CURRENT_TIMESTAMP
                } else {
                  sqlDef += ' DEFAULT ' + formatSqlDefault(d)
                }
              } else {
                sqlDef += ' DEFAULT ' + formatSqlDefault(d)
              }
            }

            try {
              db.exec(`ALTER TABLE ${colAdd.table} ADD COLUMN ${sqlDef};`)
            } catch (err: any) {
              if (
                err.message &&
                (err.message.includes('duplicate column') ||
                  err.message.includes('already exists'))
              ) {
                console.log(`Column ${colAdd.table}.${colAdd.column} already exists, skipping.`)
              } else {
                console.error(
                  `[Migration Error] ALTER TABLE ${colAdd.table} ADD COLUMN ${sqlDef} failed:`,
                  err.message
                )
                throw err
              }
            }
          }
        }

        if (change.raw_sql && change.raw_sql.length > 0) {
          for (const sql of change.raw_sql) {
            try {
              db.exec(sql)
            } catch (err: any) {
              const msg = String(err?.message || '')
              if (
                msg.includes('duplicate column') ||
                msg.includes('already exists')
              ) {
                continue
              }
              // v53 şeması üzerinde (taze DB) eski v1..v52 göçleri kaldırılan legacy kolonlara dokunursa atla
              if (
                change.schema < 53 &&
                msg.includes('no such column:') &&
                /kazandi_mi|kazanan_mi|teklif_verdi_mi|davet_edildi_mi|teklif_toplami|iletisim_notlari|dosya_id/.test(
                  msg
                )
              ) {
                continue
              }
              console.error(
                `[Migration Error] Raw SQL failed in migration v${change.schema}:`,
                err.message
              )
              throw err
            }
          }
        }

        db.prepare(
          "INSERT OR REPLACE INTO settings (key, value) VALUES ('dbSchemaVersion', ?);"
        ).run(change.schema.toString())

        try {
          db.prepare(
            "INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'));"
          ).run(change.schema)
        } catch {}
      } catch (error: any) {
        throw new Error(
          `[Sürüm ${change.schema} - ${change.description}] adımı sırasında hata oluştu: ${error.message}`
        )
      }
    }

    if (appManifest?.app) {
      try {
        db.prepare(
          "INSERT OR REPLACE INTO settings (key, value) VALUES ('appId', ?);"
        ).run(appManifest.app)
      } catch {}
    }
  })

  try {
    executeMigrationsTransaction()
  } catch (error: any) {
    throw error
  } finally {
    if (needsFkOff && previousFkState !== null) {
      try {
        db.exec(`PRAGMA foreign_keys = ${previousFkState ? 'ON' : 'OFF'};`)
      } catch {}
    }
  }
  console.log('Tüm veritabanı göç adımları başarıyla tamamlandı.')
}
