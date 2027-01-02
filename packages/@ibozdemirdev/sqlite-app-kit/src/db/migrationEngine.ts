import { buildColumnSql, formatSqlDefault } from './schemaSync.js'
import type {
  DatabaseSchemaDef,
  ProceduralMigrationFn,
  SchemaChange,
  SchemaManifest,
  SqliteLikeDatabase
} from './types.js'

export interface ResolveMigrationsOptions {
  manifests: SchemaManifest[]
  appManifest?: SchemaManifest
  targetSchemaMax?: number
}

export interface RunMigrationsOptions extends ResolveMigrationsOptions {
  dbSchemaDef?: DatabaseSchemaDef
  /** Tablo yeniden inşası gibi karmaşık göçler için schema_version -> fonksiyon haritası */
  proceduralMigrations?: Record<number, ProceduralMigrationFn>
  /** Transaction dışında PRAGMA foreign_keys = OFF gerektiren şema numaraları */
  foreignKeysOffSchemas?: number[]
  filePath?: string
}

export function ensureMetaTables(db: SqliteLikeDatabase): void {
  db.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);')
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);')
}

export function getDbSchemaVersion(db: SqliteLikeDatabase): number {
  ensureMetaTables(db)
  const row = db.prepare("SELECT value FROM settings WHERE key = 'dbSchemaVersion'").get() as
    | { value?: string }
    | undefined
  return row?.value ? Number.parseInt(row.value, 10) || 0 : 0
}

export function getAppliedMigrationVersions(db: SqliteLikeDatabase): number[] {
  ensureMetaTables(db)
  const rows = db.prepare('SELECT version FROM schema_migrations ORDER BY version ASC').all() as {
    version: number
  }[]
  return rows.map((r) => r.version)
}

export function getMaxSchemaVersion(manifests: SchemaManifest[], appManifest?: SchemaManifest): number {
  if (appManifest?.schema_max) return appManifest.schema_max
  if (!manifests.length) return 1
  return Math.max(...manifests.map((m) => m.schema_max || 0), 1)
}

export function resolveMigrationChanges(
  fromVersion: number,
  options: ResolveMigrationsOptions
): { maxSchema: number; pendingChanges: SchemaChange[] } {
  const maxSchema = options.targetSchemaMax ?? getMaxSchemaVersion(options.manifests, options.appManifest)
  const changeMap = new Map<number, SchemaChange>()

  const shouldInheritSuite = options.appManifest
    ? options.appManifest.inheritsHistoricalSuiteManifests !== false
    : true

  if (shouldInheritSuite) {
    for (const manifest of options.manifests) {
      for (const change of manifest.changes ?? []) {
        changeMap.set(change.schema, change)
      }
    }
  }

  for (const change of options.appManifest?.changes ?? []) {
    changeMap.set(change.schema, change)
  }

  const pendingChanges = Array.from(changeMap.values())
    .sort((a, b) => a.schema - b.schema)
    .filter((c) => c.schema > fromVersion && c.schema <= maxSchema)

  return { maxSchema, pendingChanges }
}

/**
 * Atomik, transaction-korumalı ve idempotent SQLite migration yürütücüsü.
 */
export function runMigrations(
  db: SqliteLikeDatabase,
  fromVersion: number,
  options: RunMigrationsOptions
): { fromVersion: number; toVersion: number; applied: number[] } {
  ensureMetaTables(db)
  const { maxSchema, pendingChanges } = resolveMigrationChanges(fromVersion, options)
  if (fromVersion >= maxSchema || pendingChanges.length === 0) {
    return { fromVersion, toVersion: fromVersion, applied: [] }
  }

  const fileLabel = options.filePath
    ? ` [dosya: ${options.filePath.replace(/\\/g, '/').split('/').pop()}]`
    : ''

  const fkOffSet = new Set(options.foreignKeysOffSchemas ?? [])
  const needsFkOff = pendingChanges.some((c) => fkOffSet.has(c.schema))
  let previousFkState: number | null = null

  if (needsFkOff) {
    const fkRow = db.prepare('PRAGMA foreign_keys;').get() as { foreign_keys?: number } | undefined
    previousFkState = fkRow?.foreign_keys ?? 1
    db.exec('PRAGMA foreign_keys = OFF;')
  }

  const applied: number[] = []

  const execute = db.transaction(() => {
    for (const change of pendingChanges) {
      const procedural = options.proceduralMigrations?.[change.schema]
      if (procedural) {
        procedural(db, { fileLabel })
      } else {
        if (change.tables_added?.length && options.dbSchemaDef) {
          for (const tableName of change.tables_added) {
            const tableDef = options.dbSchemaDef.tables.find((t) => t.name === tableName)
            if (!tableDef) continue
            const columnsSql = tableDef.columns.map((c) => buildColumnSql(c, false)).join(', ')
            const constraintsSql = tableDef.constraints?.length ? `, ${tableDef.constraints.join(', ')}` : ''
            db.exec(`CREATE TABLE IF NOT EXISTS "${tableName}" (${columnsSql}${constraintsSql});`)
            for (const row of tableDef.initialData ?? []) {
              const keys = Object.keys(row)
              const values = Object.values(row).map((v) => formatSqlDefault(v))
              db.exec(
                `INSERT OR IGNORE INTO "${tableName}" (${keys.map((k) => `"${k}"`).join(', ')}) VALUES (${values.join(', ')});`
              )
            }
          }
        }

        if (change.columns_added?.length && options.dbSchemaDef) {
          for (const colAdd of change.columns_added) {
            const tableDef = options.dbSchemaDef.tables.find((t) => t.name === colAdd.table)
            const colDef = tableDef?.columns.find((c) => c.name === colAdd.column)
            if (!colDef) continue
            try {
              db.exec(`ALTER TABLE "${colAdd.table}" ADD COLUMN ${buildColumnSql(colDef, true)};`)
            } catch (err) {
              const msg = err instanceof Error ? err.message : String(err)
              if (!msg.includes('duplicate column') && !msg.includes('already exists')) throw err
            }
          }
        }

        for (const sql of change.raw_sql ?? []) {
          try {
            db.exec(sql)
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            if (!msg.includes('duplicate column') && !msg.includes('already exists')) throw err
          }
        }
      }

      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('dbSchemaVersion', ?);").run(
        String(change.schema)
      )
      db.prepare(
        "INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'));"
      ).run(change.schema)
      applied.push(change.schema)
    }

    if (options.appManifest?.app) {
      db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('appId', ?);").run(
        options.appManifest.app
      )
    }
  })

  try {
    execute()
  } finally {
    if (needsFkOff && previousFkState !== null) {
      db.exec(`PRAGMA foreign_keys = ${previousFkState ? 'ON' : 'OFF'};`)
    }
  }

  return {
    fromVersion,
    toVersion: applied.length ? applied[applied.length - 1] : fromVersion,
    applied
  }
}
