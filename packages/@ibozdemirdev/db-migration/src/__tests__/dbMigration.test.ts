import { describe, expect, it, vi } from 'vitest'
import {
  extractMissingColumn,
  extractMissingTable,
  formatSqlDefault,
  getMaxSchemaVersion,
  getPendingMigrations,
  isSchemaError,
  resolveMigrationChanges,
  runMigrations,
  withSchemaRetry,
  type MigrationDatabaseAdapter,
  type SchemaManifest
} from '../index'

const sampleManifests: SchemaManifest[] = [
  {
    app: 'example-app',
    schema_min: 1,
    schema_max: 2,
    release_date: '2026-01-01',
    changes: [
      {
        schema: 1,
        type: 'init',
        description: 'Initial users table',
        raw_sql: ['CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT);']
      },
      {
        schema: 2,
        type: 'alter',
        description: 'Add email column',
        columns_added: [{ table: 'users', column: 'email', sqlType: 'TEXT', defaultValue: 'n/a' }]
      }
    ]
  }
]

describe('@ibozdemirdev/db-migration', () => {
  it('computes max schema version and pending migrations', () => {
    expect(getMaxSchemaVersion(sampleManifests)).toBe(2)
    expect(getPendingMigrations(sampleManifests, 0)).toEqual([
      { schema: 1, description: 'Initial users table' },
      { schema: 2, description: 'Add email column' }
    ])
    expect(getPendingMigrations(sampleManifests, 1)).toEqual([
      { schema: 2, description: 'Add email column' }
    ])
    expect(resolveMigrationChanges(sampleManifests, 2).pendingChanges).toEqual([])
  })

  it('formats SQL default values safely', () => {
    expect(formatSqlDefault('CURRENT_TIMESTAMP')).toBe('CURRENT_TIMESTAMP')
    expect(formatSqlDefault(0)).toBe('0')
    expect(formatSqlDefault("it's")).toBe("'it''s'")
  })

  it('executes pending migrations and custom handlers inside a transaction', () => {
    const execCalls: string[] = []
    const runCalls: { sql: string; params?: unknown[] }[] = []
    const customHandler = vi.fn()

    const db: MigrationDatabaseAdapter = {
      exec: (sql) => {
        execCalls.push(sql)
      },
      run: (sql, params) => {
        runCalls.push({ sql, params })
      },
      transaction: (fn) => fn(),
      customHandlers: { 3: customHandler }
    }

    const manifests: SchemaManifest[] = [
      ...sampleManifests,
      {
        app: 'example-app',
        schema_min: 3,
        schema_max: 3,
        release_date: '2026-02-01',
        changes: [{ schema: 3, type: 'custom', description: 'Rebuild table' }]
      }
    ]

    const result = runMigrations(db, manifests, 0, {
      logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() }
    })

    expect(result).toEqual({ applied: [1, 2, 3], maxSchema: 3 })
    expect(customHandler).toHaveBeenCalledTimes(1)
    expect(execCalls.some((s) => s.includes('CREATE TABLE IF NOT EXISTS users'))).toBe(true)
    expect(execCalls.some((s) => s.includes('ALTER TABLE "users" ADD COLUMN "email" TEXT DEFAULT \'n/a\''))).toBe(true)
    expect(runCalls.length).toBe(6)
  })

  it('extracts missing table and column names from SQLite errors', () => {
    expect(isSchemaError(new Error('no such table: DATA_Test'))).toBe(true)
    expect(isSchemaError(new Error('syntax error'))).toBe(false)
    expect(extractMissingTable(new Error('no such table: main.DATA_Test'))).toBe('DATA_Test')
    expect(extractMissingColumn(new Error('no such column: d.aktif_mi'))).toBe('aktif_mi')
    expect(extractMissingColumn(new Error('table users has no column named email'))).toBe('email')
  })

  it('does not trigger auto-repair for ignored or unknown tables', async () => {
    const repairSchema = vi.fn().mockResolvedValue(undefined)
    const fn = vi.fn().mockRejectedValue(new Error('no such table: DATA_Ignored'))

    await expect(
      withSchemaRetry(fn, {
        repairSchema,
        ignoredTables: new Set(['data_ignored'])
      })
    ).rejects.toThrow('no such table: DATA_Ignored')

    expect(fn).toHaveBeenCalledTimes(1)
    expect(repairSchema).not.toHaveBeenCalled()
  })

  it('runs repairSchema once and retries for a known table', async () => {
    const repairSchema = vi.fn().mockResolvedValue(undefined)
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('no such table: DATA_Known'))
      .mockResolvedValueOnce([{ id: 1 }])

    const result = await withSchemaRetry(fn, {
      repairSchema,
      knownTables: new Set(['data_known']),
      logger: { error: vi.fn() }
    })

    expect(result).toEqual([{ id: 1 }])
    expect(repairSchema).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledTimes(2)
  })
})
