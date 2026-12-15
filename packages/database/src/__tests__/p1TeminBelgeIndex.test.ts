import { describe, it, expect } from 'vitest'
import Database from 'better-sqlite3'
import { initializeDatabase, runMigrations } from '../index'

describe('P1 SQLite İndeks Optimizasyonu: DATA_TeminBelge.temin_dosya_id', () => {
  it('mevcut verili v51 veritabanında migration öncesi SCAN, v52 migration sonrası idx_teminbelge_dosya_id INDEX SEARCH kullanır ve idempotenttir', () => {
    const db = new Database(':memory:')

    // 1. Eski (.temin v51) şemasını simüle et: DATA_TeminBelge tablosu indekssiz oluşturulur
    db.exec(`
      CREATE TABLE DATA_TeminDosyasi (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temin_no TEXT,
        konu TEXT
      );
      CREATE TABLE DATA_TeminBelge (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temin_dosya_id INTEGER NOT NULL,
        belge_adi TEXT NOT NULL,
        durum TEXT DEFAULT 'hazirlaniyor'
      );
    `)

    // Gerçekçi miktarda örnek veri ekle (20 dosya x 10 belge = 200 satır)
    const insertDosya = db.prepare('INSERT INTO DATA_TeminDosyasi (temin_no, konu) VALUES (?, ?)')
    const insertBelge = db.prepare(
      'INSERT INTO DATA_TeminBelge (temin_dosya_id, belge_adi, durum) VALUES (?, ?, ?)'
    )
    for (let d = 1; d <= 20; d++) {
      insertDosya.run(`2026/${d}`, `Dosya ${d}`)
      for (let b = 1; b <= 10; b++) {
        insertBelge.run(d, `Belge ${b}`, 'tamamlandi')
      }
    }

    // 2. Migration ÖNCESİ EXPLAIN QUERY PLAN -> Full table SCAN olmalı
    const planBefore = db
      .prepare('EXPLAIN QUERY PLAN SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ?')
      .all(12) as Array<{ detail: string }>
    const beforeDetail = planBefore.map((r) => r.detail).join(' | ')
    expect(beforeDetail).toMatch(/SCAN\s+DATA_TeminBelge/i)

    // 3. v51 -> v52 migration'ı çalıştır (ve idempotency için 2. kez tekrar çalıştır)
    runMigrations(db, 51, 52, { appId: 'temin360-desktop' })
    runMigrations(db, 51, 52, { appId: 'temin360-desktop' })

    // 4. Migration SONRASI EXPLAIN QUERY PLAN -> INDEX SEARCH olmalı
    const planAfter = db
      .prepare('EXPLAIN QUERY PLAN SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ?')
      .all(12) as Array<{ detail: string }>
    const afterDetail = planAfter.map((r) => r.detail).join(' | ')
    expect(afterDetail).toMatch(/SEARCH\s+DATA_TeminBelge\s+USING\s+INDEX\s+idx_teminbelge_dosya_id/i)

    // 5. Mevcut veriler eksiksiz korunmalı ve duplicate indeks olmamalı
    const rowsFor12 = db
      .prepare('SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ?')
      .all(12)
    expect(rowsFor12).toHaveLength(10)

    const indexes = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'DATA_TeminBelge'")
      .all() as Array<{ name: string }>
    expect(indexes.filter((i) => i.name === 'idx_teminbelge_dosya_id')).toHaveLength(1)

    db.close()
  })

  it('yeni oluşturulan .temin veritabanında (initializeDatabase) idx_teminbelge_dosya_id otomatik olarak kuruludur', () => {
    const db = new Database(':memory:')
    initializeDatabase(db, 'Test Kurumu', 'temin360-desktop')

    const plan = db
      .prepare('EXPLAIN QUERY PLAN SELECT * FROM DATA_TeminBelge WHERE temin_dosya_id = ?')
      .all(1) as Array<{ detail: string }>
    const detail = plan.map((r) => r.detail).join(' | ')
    expect(detail).toMatch(/SEARCH\s+DATA_TeminBelge\s+USING\s+INDEX\s+idx_teminbelge_dosya_id/i)

    db.close()
  })
})
