import { describe, expect, it, afterEach } from 'vitest'
import BetterSqlite3 from 'better-sqlite3'
import { SearchRepository } from '../SearchRepository'
import { readFileSync } from 'fs'
import { resolve } from 'path'

/** better-sqlite3 native binding yoksa node:sqlite adaptörüne düşer (#105 mevcut desen). */
function openMemorySqlite(): BetterSqlite3.Database {
  try {
    return new BetterSqlite3(':memory:')
  } catch (err: any) {
    if (!String(err?.message || '').includes('NODE_MODULE_VERSION')) {
      // Binding bulunamadıysa da adaptöre düş
    }
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DatabaseSync } = require('node:sqlite')
    const syncDb = new DatabaseSync(':memory:')
    const adapter: any = {
      exec: (sql: string) => { syncDb.exec(sql); return adapter },
      prepare: (sql: string) => {
        const stmt = syncDb.prepare(sql)
        return {
          all: (...p: any[]) => stmt.all(...p),
          get: (...p: any[]) => stmt.get(...p),
          run: (...p: any[]) => stmt.run(...p)
        }
      },
      close: () => { syncDb.close(); return adapter }
    }
    return adapter as BetterSqlite3.Database
  }
}

/** Gerçek manifest'ten schema 51 raw_sql dizisini çıkarır (test, uygulama SQL'iyle aynı kaynak). */
function loadFtsMigrationSql(): string[] {
  const manifestPath = resolve(
    __dirname, '../../../../../../../packages/database/src/schema-manifest/apps/temin360/manifest.ts'
  )
  const src = readFileSync(manifestPath, 'utf8')
  const block = src.match(/schema: 51[\s\S]*?raw_sql: \[([\s\S]*?)\]\s*\}/)
  if (!block) return []
  const out: string[] = []
  const re = /"((?:[^"\\]|\\.)*)"/g
  let m: RegExpExecArray | null
  while ((m = re.exec(block[1])) !== null) {
    out.push(m[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\'))
  }
  return out
}

describe('Global Search FTS5 entegrasyonu (schema v51)', () => {
  let db: BetterSqlite3.Database | null = null
  afterEach(() => { if (db) { db.close(); db = null } })

  function setup(): void {
    db = openMemorySqlite()
    db.exec(`
      CREATE TABLE DATA_TeminDosyasi (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temin_no TEXT, konu TEXT, birim TEXT, tur TEXT, is_deleted INTEGER DEFAULT 0
      );
    `)
    // Gerçek migration SQL'ini uygula
    for (const sql of loadFtsMigrationSql()) db.exec(sql)
  }

  it('FTS5 ile Türkçe karakter varyantlarını bulur ve orijinal metni korur', () => {
    setup()
    const d = db!
    d.prepare('INSERT INTO DATA_TeminDosyasi (temin_no, konu, birim, tur) VALUES (?, ?, ?, ?)')
      .run('2026/01', 'İstanbul Şube Kırtasiye Alımı', 'Fen İşleri', 'mal')
    d.prepare('INSERT INTO DATA_TeminDosyasi (temin_no, konu, birim, tur) VALUES (?, ?, ?, ?)')
      .run('2026/02', 'Isparta Çiçek Tedariki', 'Tarım', 'hizmet')

    const repo = new SearchRepository(d)

    const r1 = repo.search({ entity: 'dosya', query: 'istanbul kirtasiye' })
    expect(r1.total).toBe(1)
    expect(r1.items[0].title).toBe('İstanbul Şube Kırtasiye Alımı')
    expect(r1.items[0].code).toBe('2026/01')

    // I/ı ayrımı: normalize indeks sayesinde 'isparta' hem 'Isparta'yı bulur
    const r2 = repo.search({ entity: 'dosya', query: 'isparta' })
    expect(r2.total).toBe(1)
    expect(r2.items[0].title).toBe('Isparta Çiçek Tedariki')
  })

  it('UPDATE / soft delete / restore FTS5 indeksini tutarlı tutar', () => {
    setup()
    const d = db!
    d.prepare('INSERT INTO DATA_TeminDosyasi (temin_no, konu, birim, tur) VALUES (?, ?, ?, ?)')
      .run('2026/03', 'Görüş Danışmanlığı', '', 'danismanlik')
    const repo = new SearchRepository(d)

    expect(repo.search({ entity: 'dosya', query: 'gorus' }).total).toBe(1)

    d.prepare("UPDATE DATA_TeminDosyasi SET konu = ? WHERE temin_no = ?")
      .run('Yapım İşleri Raporu', '2026/03')
    expect(repo.search({ entity: 'dosya', query: 'gorus' }).total).toBe(0)
    expect(repo.search({ entity: 'dosya', query: 'yapim' }).total).toBe(1)

    d.prepare('UPDATE DATA_TeminDosyasi SET is_deleted = 1 WHERE temin_no = ?').run('2026/03')
    expect(repo.search({ entity: 'dosya', query: 'yapim' }).total).toBe(0)

    d.prepare('UPDATE DATA_TeminDosyasi SET is_deleted = 0 WHERE temin_no = ?').run('2026/03')
    expect(repo.search({ entity: 'dosya', query: 'yapim' }).total).toBe(1)
  })

  it('transaction rollback sonrası FTS5 indeksi ana tabloyla tutarlı kalır', () => {
    setup()
    const d = db!
    d.exec('BEGIN')
    d.prepare('INSERT INTO DATA_TeminDosyasi (temin_no, konu, birim, tur) VALUES (?, ?, ?, ?)')
      .run('ROLLBACK', 'ROLLBACK_TEST_KAYDI', '', 'mal')
    d.exec('ROLLBACK')
    const repo = new SearchRepository(d)
    expect(repo.search({ entity: 'dosya', query: 'rollback' }).total).toBe(0)
  })
})
