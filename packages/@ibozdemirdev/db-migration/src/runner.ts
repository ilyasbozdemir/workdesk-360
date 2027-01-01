import type {
  MigrationDatabaseAdapter,
  PendingMigrationInfo,
  RunMigrationsOptions,
  SchemaChange,
  SchemaManifest
} from './types'

export function getMaxSchemaVersion(manifests: SchemaManifest[]): number {
  if (!manifests || manifests.length === 0) return 1
  return Math.max(...manifests.map((m) => m.schema_max || 0), 1)
}

export function resolveMigrationChanges(
  manifests: SchemaManifest[],
  fromVersion: number,
  targetSchemaMax?: number
): { maxSchema: number; pendingChanges: SchemaChange[] } {
  const maxSchema = targetSchemaMax ?? getMaxSchemaVersion(manifests)
  const changeMap = new Map<number, SchemaChange>()

  for (const manifest of manifests) {
    for (const change of manifest.changes || []) {
      changeMap.set(change.schema, change)
    }
  }

  const pendingChanges = Array.from(changeMap.values())
    .sort((a, b) => a.schema - b.schema)
    .filter((c) => c.schema > fromVersion && c.schema <= maxSchema)

  return { maxSchema, pendingChanges }
}

export function getPendingMigrations(
  manifests: SchemaManifest[],
  fromVersion: number,
  targetSchemaMax?: number
): PendingMigrationInfo[] {
  const { pendingChanges } = resolveMigrationChanges(manifests, fromVersion, targetSchemaMax)
  return pendingChanges.map((c) => ({
    schema: c.schema,
    description: c.description
  }))
}

export function formatSqlDefault(defaultVal: unknown): string {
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

/**
 * Executes pending manifest-driven migrations inside a single transaction.
 */
export function runMigrations(
  db: MigrationDatabaseAdapter,
  manifests: SchemaManifest[],
  fromVersion: number,
  options: RunMigrationsOptions = {}
): { applied: number[]; maxSchema: number } {
  const { maxSchema, pendingChanges } = resolveMigrationChanges(
    manifests,
    fromVersion,
    options.targetSchemaMax
  )
  const logger = options.logger ?? console
  const label = options.label ? ` [${options.label}]` : ''

  if (fromVersion >= maxSchema || pendingChanges.length === 0) {
    return { applied: [], maxSchema }
  }

  db.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);')
  db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);'
  )

  const applied: number[] = []

  db.transaction(() => {
    for (const change of pendingChanges) {
      logger.log(`[Migration v${change.schema}]${label} ${change.description}`)

      const customHandler = db.customHandlers?.[change.schema]
      if (customHandler) {
        customHandler(db)
      } else {
        if (change.tables_added?.length && options.resolveTableDdl) {
          for (const tableName of change.tables_added) {
            const ddl = options.resolveTableDdl(tableName)
            if (ddl) db.exec(ddl)
          }
        }

        if (change.columns_added?.length) {
          for (const col of change.columns_added) {
            let colDef = col.sqlType
            if (!colDef && options.resolveColumnDdl) {
              colDef = options.resolveColumnDdl(col.table, col.column) ?? undefined
            }
            if (!colDef) continue
            const defaultClause =
              col.defaultValue !== undefined ? ` DEFAULT ${formatSqlDefault(col.defaultValue)}` : ''
            db.exec(`ALTER TABLE "${col.table}" ADD COLUMN "${col.column}" ${colDef}${defaultClause};`)
          }
        }

        if (change.raw_sql?.length) {
          for (const sql of change.raw_sql) {
            db.exec(sql)
          }
        }
      }

      db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('dbSchemaVersion', ?);", [
        String(change.schema)
      ])
      db.run(
        "INSERT OR REPLACE INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'));",
        [change.schema]
      )
      applied.push(change.schema)
    }
  })

  return { applied, maxSchema }
}
