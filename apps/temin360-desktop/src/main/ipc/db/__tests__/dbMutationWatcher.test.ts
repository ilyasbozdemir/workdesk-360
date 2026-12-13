// @vitest-environment node
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import {
  capturePreMutationSnapshot,
  logPostMutation,
  getRecentDbMutations,
  clearRecentDbMutations
} from '../dbMutationWatcher'

describe('dbMutationWatcher', () => {
  let db: DatabaseSync

  beforeEach(() => {
    clearRecentDbMutations()
    db = new DatabaseSync(':memory:')
    db.exec(`
      CREATE TABLE TANIM_Personel (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ad_soyad TEXT NOT NULL,
        unvan TEXT
      );
      INSERT INTO TANIM_Personel (id, ad_soyad, unvan) VALUES (1, 'Ahmet Yılmaz', 'Fen İşleri Müdürü');
    `)
  })

  it('TANIM_Personel.unvan silindiğinde [DB-ALARM] üretir ve önceki unvanı kaydeder', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const sql = 'UPDATE TANIM_Personel SET unvan = ? WHERE id = ?'
    const params = ['', 1]

    const pre = capturePreMutationSnapshot(db, sql, params)
    const info = db.prepare(sql).run(...params)
    logPostMutation(db, 'db:run', sql, params, Number(info.changes), pre)

    const logs = getRecentDbMutations()
    expect(logs).toHaveLength(1)
    expect(logs[0].tableName).toBe('TANIM_Personel')
    expect(logs[0].alarm).toContain('TANIM_Personel.unvan SILINDI!')
    expect(logs[0].alarm).toContain('Fen İşleri Müdürü')
    expect(warnSpy).toHaveBeenCalledTimes(1)
    warnSpy.mockRestore()
  })

  it('Normal güncellemede [DB-WATCH] kaydı yazar', () => {
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {})
    const sql = 'UPDATE TANIM_Personel SET ad_soyad = ? WHERE id = ?'
    const params = ['Ahmet YILMAZ', 1]

    const pre = capturePreMutationSnapshot(db, sql, params)
    const info = db.prepare(sql).run(...params)
    logPostMutation(db, 'db:transaction', sql, params, Number(info.changes), pre)

    const logs = getRecentDbMutations()
    expect(logs).toHaveLength(1)
    expect(logs[0].alarm).toBeUndefined()
    expect(logs[0].changes).toBe(1)
    expect(infoSpy).toHaveBeenCalledTimes(1)
    infoSpy.mockRestore()
  })

  it('DATA_TeminKalemTeklif birim_fiyat sıfırlandığında [DB-ALARM] üretir', () => {
    db.exec(`
      CREATE TABLE DATA_TeminKalemTeklif (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temin_dosya_id INTEGER,
        birim_fiyat REAL
      );
      INSERT INTO DATA_TeminKalemTeklif (id, temin_dosya_id, birim_fiyat) VALUES (10, 1, 2500);
    `)
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const sql = 'UPDATE DATA_TeminKalemTeklif SET birim_fiyat = ? WHERE id = ?'
    const params = [0, 10]

    const pre = capturePreMutationSnapshot(db, sql, params)
    const info = db.prepare(sql).run(...params)
    logPostMutation(db, 'db:run', sql, params, Number(info.changes), pre)

    const logs = getRecentDbMutations()
    expect(logs).toHaveLength(1)
    expect(logs[0].alarm).toContain('DATA_TeminKalemTeklif FIYAT SIFIRLANDI/AZALDI!')
    expect(warnSpy).toHaveBeenCalledTimes(1)
    warnSpy.mockRestore()
  })
})
