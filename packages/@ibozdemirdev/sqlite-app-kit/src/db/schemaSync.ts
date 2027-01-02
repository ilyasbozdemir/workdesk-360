import type { DatabaseSchemaDef, SchemaSyncResult, SqliteLikeDatabase, TableColumn, TableSchema } from './types.js'

export function formatSqlDefault(defaultVal: unknown): string {
  if (defaultVal === null || defaultVal === undefined) return 'NULL'
  if (typeof defaultVal === 'number') return String(defaultVal)
  if (typeof defaultVal === 'boolean') return defaultVal ? '1' : '0'

  const str = String(defaultVal).trim()
  const upper = str.toUpperCase()
  if (
    upper === 'CURRENT_TIMESTAMP' ||
    upper === 'CURRENT_DATE' ||
    upper === 'CURRENT_TIME' ||
    upper === 'NULL' ||
    (str.startsWith("'") && str.endsWith("'")) ||
    !Number.isNaN(Number(str))
  ) {
    return str
  }
  return `'${str.replace(/'/g, "''")}'`
}

export function getExistingTableNames(db: SqliteLikeDatabase): Set<string> {
  const rows = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all() as { name: string }[]
  return new Set(rows.map((r) => r.name))
}

export function getExistingTableColumns(
  db: SqliteLikeDatabase,
  tableName: string
): Map<string, { cid: number; name: string; type: string; notnull: number; dflt_value: unknown; pk: number }> {
  try {
    const rows = db.prepare(`PRAGMA table_info("${tableName}")`).all() as {
      cid: number
      name: string
      type: string
      notnull: number
      dflt_value: unknown
      pk: number
    }[]
    const map = new Map()
    for (const r of rows) {
      map.set(r.name.toLowerCase(), r)
    }
    return map
  } catch {
    return new Map()
  }
}

export function buildColumnSql(col: TableColumn, forAddColumn = false): string {
  let sql = `"${col.name}" ${col.type || 'TEXT'}`

  if (!forAddColumn) {
    if (col.primaryKey) sql += ' PRIMARY KEY'
    if (col.autoIncrement) sql += ' AUTOINCREMENT'
    if (col.unique) sql += ' UNIQUE'
    if (col.notNull) sql += ' NOT NULL'
  }

  if (col.default !== undefined) {
    const upper = String(col.default).trim().toUpperCase()
    if (forAddColumn && (upper === 'CURRENT_TIMESTAMP' || upper === 'CURRENT_DATE' || upper === 'CURRENT_TIME')) {
      // SQLite ALTER TABLE ADD COLUMN dinamik zaman ifadelerine varsayılan olarak izin vermez.
    } else {
      sql += ` DEFAULT ${formatSqlDefault(col.default)}`
    }
  }

  if (forAddColumn && col.notNull && col.default !== undefined) {
    sql += ' NOT NULL'
  }

  return sql
}

/**
 * Declarative Auto-Schema Synchronizer:
 * 1. Olmayan tabloları oluşturur (CREATE TABLE IF NOT EXISTS) + initialData seed eder.
 * 2. Mevcut tablolarda eksik kolonları güvenle ekler (ALTER TABLE ADD COLUMN).
 */
export function syncDatabaseSchema(db: SqliteLikeDatabase, schemaDef: DatabaseSchemaDef): SchemaSyncResult {
  const result: SchemaSyncResult = {
    tablesCreated: [],
    columnsAdded: [],
    warnings: []
  }

  if (!schemaDef || !Array.isArray(schemaDef.tables)) {
    return result
  }

  const existingTables = getExistingTableNames(db)

  for (const table of schemaDef.tables) {
    if (!table.name) continue

    if (!existingTables.has(table.name)) {
      const columnsSql = table.columns.map((col) => buildColumnSql(col, false)).join(', ')
      const constraintsSql = table.constraints?.length ? `, ${table.constraints.join(', ')}` : ''
      db.exec(`CREATE TABLE IF NOT EXISTS "${table.name}" (${columnsSql}${constraintsSql});`)
      existingTables.add(table.name)
      result.tablesCreated.push(table.name)

      if (table.initialData?.length) {
        for (const row of table.initialData) {
          const keys = Object.keys(row)
          const values = Object.values(row).map((v) => formatSqlDefault(v))
          db.exec(
            `INSERT OR IGNORE INTO "${table.name}" (${keys.map((k) => `"${k}"`).join(', ')}) VALUES (${values.join(', ')});`
          )
        }
      }
    } else {
      const existingColumns = getExistingTableColumns(db, table.name)
      for (const col of table.columns) {
        const key = col.name.toLowerCase()
        if (existingColumns.has(key)) continue

        const addColSql = buildColumnSql(col, true)
        try {
          db.exec(`ALTER TABLE "${table.name}" ADD COLUMN ${addColSql};`)
          existingColumns.set(key, {
            cid: existingColumns.size,
            name: col.name,
            type: col.type,
            notnull: col.notNull ? 1 : 0,
            dflt_value: col.default,
            pk: col.primaryKey ? 1 : 0
          })
          result.columnsAdded.push({ table: table.name, column: col.name, type: col.type })
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err)
          if (!msg.includes('duplicate column') && !msg.includes('already exists')) {
            result.warnings.push(`[SchemaSync] ${table.name}.${col.name}: ${msg}`)
          }
        }
      }
    }
  }

  return result
}

/**
 * SQLite güvenli tablo yeniden yapılandırma (veri kaybı olmadan tip/kısıt/kolon değişikliği).
 */
export function recreateTableSafely(
  db: SqliteLikeDatabase,
  tableName: string,
  newTableDef: TableSchema
): void {
  const existingColumns = getExistingTableColumns(db, tableName)
  if (existingColumns.size === 0) return

  const tempTableName = `${tableName}__migration_backup`
  db.exec('PRAGMA foreign_keys = OFF;')

  const run = db.transaction(() => {
    const columnsSql = newTableDef.columns.map((col) => buildColumnSql(col, false)).join(', ')
    const constraintsSql = newTableDef.constraints?.length ? `, ${newTableDef.constraints.join(', ')}` : ''
    db.exec(`CREATE TABLE "${tempTableName}" (${columnsSql}${constraintsSql});`)

    const newColNames = new Set(newTableDef.columns.map((c) => c.name.toLowerCase()))
    const commonCols: string[] = []
    for (const [colLower, colInfo] of existingColumns.entries()) {
      if (newColNames.has(colLower)) {
        commonCols.push(`"${colInfo.name}"`)
      }
    }

    if (commonCols.length > 0) {
      const cols = commonCols.join(', ')
      db.exec(`INSERT INTO "${tempTableName}" (${cols}) SELECT ${cols} FROM "${tableName}";`)
    }

    db.exec(`DROP TABLE "${tableName}";`)
    db.exec(`ALTER TABLE "${tempTableName}" RENAME TO "${tableName}";`)
  })

  try {
    run()
  } finally {
    db.exec('PRAGMA foreign_keys = ON;')
  }
}
