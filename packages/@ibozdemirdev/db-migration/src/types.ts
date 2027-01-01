/**
 * Generic schema change definition for manifest-driven migrations.
 */
export interface SchemaChange {
  schema: number
  type: string
  description: string
  tables_added?: string[]
  columns_added?: { table: string; column: string; sqlType?: string; defaultValue?: unknown }[]
  raw_sql?: string[]
}

/**
 * Version manifest describing a release's schema range and migration steps.
 */
export interface SchemaManifest {
  app: string
  version?: string
  schema_min: number
  schema_max: number
  release_date: string
  changes: SchemaChange[]
}

export interface PendingMigrationInfo {
  schema: number
  description: string
}

/**
 * Minimal database adapter interface so this package has no hard dependency
 * on `better-sqlite3`, `sql.js`, or any specific driver.
 */
export interface MigrationDatabaseAdapter {
  exec(sql: string): unknown
  run(sql: string, params?: unknown[]): unknown
  transaction<T>(fn: () => T): T
  /** Optional custom migration handler for complex table rebuilds. */
  customHandlers?: Record<number, (db: MigrationDatabaseAdapter) => void>
}

export interface RunMigrationsOptions {
  targetSchemaMax?: number
  label?: string
  logger?: Pick<Console, 'log' | 'warn' | 'error'>
  /** Optional DDL resolver when `tables_added` entries are not defined in `raw_sql`. */
  resolveTableDdl?: (tableName: string) => string | null
  /** Optional SQL column definition resolver when `columns_added` entries lack `sqlType`. */
  resolveColumnDdl?: (tableName: string, columnName: string) => string | null
}
