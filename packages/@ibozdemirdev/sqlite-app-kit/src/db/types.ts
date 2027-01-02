export interface TableColumn {
  name: string
  type: string
  primaryKey?: boolean
  autoIncrement?: boolean
  unique?: boolean
  notNull?: boolean
  default?: string | number | boolean | null
}

export interface TableSchema {
  name: string
  columns: TableColumn[]
  constraints?: string[]
  indexes?: string[]
  initialData?: Record<string, unknown>[]
}

export interface DatabaseSchemaDef {
  tables: TableSchema[]
}

export interface ColumnAddition {
  table: string
  column: string
}

export interface SchemaChange {
  schema: number
  type: 'create' | 'update' | 'delete' | string
  description: string
  tables_added?: string[]
  columns_added?: ColumnAddition[]
  raw_sql?: string[]
}

export interface SchemaManifest {
  app: string
  suite?: string
  version?: string
  schema_min: number
  schema_max: number
  release_date: string
  changes: SchemaChange[]
  inheritsHistoricalSuiteManifests?: boolean
}

export interface SqliteLikeStatement {
  get(...params: unknown[]): unknown
  all(...params: unknown[]): unknown[]
  run(...params: unknown[]): unknown
}

export interface SqliteLikeDatabase {
  exec(sql: string): unknown
  prepare(sql: string): SqliteLikeStatement
  transaction<T extends (...args: never[]) => unknown>(fn: T): T
  pragma?(statement: string): unknown
  close?(): void
}

export interface ColumnDiff {
  table: string
  column: string
  type: string
}

export interface SchemaSyncResult {
  tablesCreated: string[]
  columnsAdded: ColumnDiff[]
  warnings: string[]
}

export type ProceduralMigrationFn = (db: SqliteLikeDatabase, context: { fileLabel: string }) => void
