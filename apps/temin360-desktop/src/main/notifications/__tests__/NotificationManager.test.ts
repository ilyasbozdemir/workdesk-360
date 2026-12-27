import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import Database from 'better-sqlite3'
import { collectWorkspaceFindings, syncFindingsToDb } from '../NotificationManager'

function createTestDb(): Database.Database {
  const db = new Database(':memory:')
  db.exec(`
    CREATE TABLE DATA_TeminDosyasi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_no TEXT,
      konu TEXT,
      status TEXT DEFAULT 'aktif',
      durum_asama_id INTEGER DEFAULT 1,
      yaklasik_maliyet REAL DEFAULT 0,
      firma_id INTEGER,
      teslim_tarihi TEXT,
      son_teklif_verme_tarihi TEXT,
      fatura_tarihi TEXT,
      ekap_no TEXT,
      is_ekap_sent INTEGER DEFAULT 0,
      kayit_kaynagi TEXT DEFAULT 'yeni',
      is_locked INTEGER DEFAULT 0,
      lock_reason TEXT,
      is_deleted INTEGER DEFAULT 0,
      updated_at TEXT
    );
    CREATE TABLE DATA_TeminKalem (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_dosya_id INTEGER NOT NULL,
      is_deleted INTEGER DEFAULT 0
    );
    CREATE TABLE DATA_TeminFirma (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_dosya_id INTEGER NOT NULL
    );
    CREATE TABLE WORKFLOW_Notification (
      id TEXT PRIMARY KEY,
      task_id TEXT,
      dosya_id INTEGER NOT NULL,
      user_id TEXT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL,
      channel TEXT DEFAULT 'IN_APP',
      read_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)
  return db
}

describe('NotificationManager', () => {
  let db: Database.Database

  beforeEach(() => {
    db = createTestDb()
  })

  afterEach(() => {
    db.close()
  })

  it('eksik alanları, geciken teslim tarihini ve bekleyen dosyayı tespit eder', () => {
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (temin_no, konu, status, durum_asama_id, yaklasik_maliyet, firma_id, teslim_tarihi, updated_at)
       VALUES ('2026/DT-1', 'Kırtasiye Alımı', 'aktif', 2, 0, NULL, '2026-12-20', '2026-12-10')`
    ).run()

    const { findings, scannedDossiers } = collectWorkspaceFindings(db, {
      todayIso: '2026-12-27T10:00:00Z',
      staleDaysThreshold: 7,
      upcomingDaysThreshold: 3
    })

    expect(scannedDossiers).toBe(1)
    const codes = findings.map((f) => f.ruleCode)
    expect(codes).toContain('missing_amount')
    expect(codes).toContain('missing_winner')
    expect(codes).toContain('missing_items')
    expect(codes).toContain('missing_firms')
    expect(codes).toContain('overdue_delivery')
    expect(codes).toContain('stale_dossier')
  })

  it('tamamlanmış veya silinmiş dosyaları uyarmaz', () => {
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (temin_no, konu, status, durum_asama_id, yaklasik_maliyet, is_ekap_sent, is_deleted)
       VALUES ('2026/DT-DONE', 'Tamamlanan Dosya', 'tamamlandi', 5, 0, 1, 0)`
    ).run()
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (temin_no, konu, status, durum_asama_id, yaklasik_maliyet, is_deleted)
       VALUES ('2026/DT-DEL', 'Silinen Dosya', 'aktif', 1, 0, 1)`
    ).run()

    const { findings, scannedDossiers } = collectWorkspaceFindings(db, {
      todayIso: '2026-12-27T10:00:00Z'
    })

    expect(scannedDossiers).toBe(1)
    expect(findings).toHaveLength(0)
  })

  it('duplicate bildirim üretmez ve çözülen uyarıyı otomatik okundu yapar', () => {
    const info = db
      .prepare(
        `INSERT INTO DATA_TeminDosyasi (temin_no, konu, status, durum_asama_id, yaklasik_maliyet, firma_id, ekap_no, updated_at)
         VALUES ('2026/DT-2', 'Temizlik Hizmeti', 'aktif', 2, 0, 10, '2026/99999', '2026-12-27')`
      )
      .run()
    const dosyaId = Number(info.lastInsertRowid)
    db.prepare(`INSERT INTO DATA_TeminKalem (temin_dosya_id) VALUES (?)`).run(dosyaId)
    db.prepare(`INSERT INTO DATA_TeminFirma (temin_dosya_id) VALUES (?)`).run(dosyaId)

    const firstScan = collectWorkspaceFindings(db, { todayIso: '2026-12-27T10:00:00Z' })
    expect(firstScan.findings.map((f) => f.ruleCode)).toEqual(['missing_amount'])

    const sync1 = syncFindingsToDb(db, firstScan.findings)
    expect(sync1.created).toHaveLength(1)
    expect(sync1.resolvedCount).toBe(0)

    // Tekrar tarandığında aynı bildirim yeniden eklenmez
    const sync2 = syncFindingsToDb(db, firstScan.findings)
    expect(sync2.created).toHaveLength(0)
    expect(sync2.resolvedCount).toBe(0)

    // Sorun giderildiğinde otomatik olarak okundu işaretlenir
    db.prepare(`UPDATE DATA_TeminDosyasi SET yaklasik_maliyet = 50000 WHERE id = ?`).run(dosyaId)
    const afterFix = collectWorkspaceFindings(db, { todayIso: '2026-12-27T10:00:00Z' })
    expect(afterFix.findings).toHaveLength(0)

    const sync3 = syncFindingsToDb(db, afterFix.findings)
    expect(sync3.resolvedCount).toBe(1)

    const row = db
      .prepare(`SELECT read_at FROM WORKFLOW_Notification WHERE id = ?`)
      .get(`scan:missing_amount:${dosyaId}`) as { read_at: string | null }
    expect(row.read_at).not.toBeNull()
  })

  it('EKAP DTN ve bildirim sorumluluğunu tespit eder, eski aktarım/kilitli dosyaları muaf tutar', () => {
    // 1. Yeni aktif dosya — DTN yok
    const info1 = db
      .prepare(
        `INSERT INTO DATA_TeminDosyasi (temin_no, konu, status, durum_asama_id, yaklasik_maliyet, firma_id, ekap_no, is_ekap_sent, kayit_kaynagi, is_locked, updated_at)
         VALUES ('2026/DT-NEW', 'Yeni Alım', 'aktif', 2, 15000, 1, '', 0, 'yeni', 0, '2026-12-27')`
      )
      .run()
    const newId = Number(info1.lastInsertRowid)
    db.prepare(`INSERT INTO DATA_TeminKalem (temin_dosya_id) VALUES (?)`).run(newId)
    db.prepare(`INSERT INTO DATA_TeminFirma (temin_dosya_id) VALUES (?)`).run(newId)

    // 2. Tamamlanmış yeni dosya — EKAP bildirimi yapılmamış
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (temin_no, konu, status, durum_asama_id, yaklasik_maliyet, firma_id, ekap_no, is_ekap_sent, kayit_kaynagi, is_locked, updated_at)
       VALUES ('2026/DT-DONE-EKAP', 'Biten Alım', 'tamamlandi', 5, 25000, 1, '2026/12345', 0, 'yeni', 0, '2026-12-27')`
    ).run()

    // 3. Eski sistemden aktarılmış dosya — MUAF
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (temin_no, konu, status, durum_asama_id, yaklasik_maliyet, firma_id, ekap_no, is_ekap_sent, kayit_kaynagi, is_locked, lock_reason, updated_at)
       VALUES ('2024/DT-OLD', 'Eski Dosya', 'aktif', 3, 0, NULL, '', 0, 'eski_sistem', 1, 'eski_aktarim_imzali', '2024-05-01')`
    ).run()

    const { findings } = collectWorkspaceFindings(db, { todayIso: '2026-12-27T10:00:00Z' })

    const newRules = findings.filter((f) => f.dosyaId === newId).map((f) => f.ruleCode)
    expect(newRules).toContain('missing_ekap_dtn')

    const doneNotify = findings.filter((f) => f.title.includes('2026/DT-DONE-EKAP'))
    expect(doneNotify).toHaveLength(1)
    expect(doneNotify[0].ruleCode).toBe('missing_ekap_notification')
    expect(doneNotify[0].type).toBe('error')

    const oldFindings = findings.filter((f) => f.title.includes('2024/DT-OLD'))
    expect(oldFindings).toHaveLength(0)
  })

  it('önceki dönemden kapatılmayan dosyalar için her ayın 10\'u (hafta sonu kaydırmalı) uyarısı üretir', () => {
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (temin_no, konu, status, durum_asama_id, yaklasik_maliyet, firma_id, ekap_no, is_ekap_sent, kayit_kaynagi, is_locked, updated_at)
       VALUES ('2026/DT-PRIOR', 'Önceki Ay Açık Dosya', 'aktif', 2, 12000, 1, '2026/55555', 0, 'yeni', 0, '2026-09-25')`
    ).run()

    // 2026-10-10 Cumartesi -> takip eden ilk resmi iş günü 2026-10-12 Pazartesi
    const { findings } = collectWorkspaceFindings(db, {
      todayIso: '2026-10-13T09:00:00Z'
    })

    const monthly = findings.filter((f) => f.ruleCode === 'unclosed_monthly_deadline')
    expect(monthly).toHaveLength(1)
    expect(monthly[0].type).toBe('error')
    expect(monthly[0].message).toContain('12.10.2026')
    expect(monthly[0].message).toContain('Cumartesi')
  })
})
