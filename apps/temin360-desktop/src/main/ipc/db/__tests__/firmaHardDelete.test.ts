// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { hardDeleteFirmaAtomic } from '../firmaHardDelete'

function createSchema(db: DatabaseSync): void {
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec(`
    CREATE TABLE TANIM_Firma (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      unvan TEXT NOT NULL,
      aktif_mi INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE DATA_TeminDosyasi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      firma_id INTEGER,
      is_deleted INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE DATA_TeminFirma (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_dosya_id INTEGER NOT NULL,
      firma_id INTEGER NOT NULL,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE RESTRICT
    );
    CREATE TABLE DATA_IhaleFirma (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ihale_dosya_id INTEGER NOT NULL,
      firma_id INTEGER NOT NULL
    );
    CREATE TABLE faturalar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      firma_id INTEGER,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE SET NULL
    );
    CREATE TABLE TANIM_FirmaKisi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      firma_id INTEGER NOT NULL,
      ad_soyad TEXT NOT NULL,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE CASCADE
    );
  `)
}

describe('hardDeleteFirmaAtomic (Gerçek SQLite Transaction & Veri Bütünlüğü)', () => {
  let db: DatabaseSync

  beforeEach(() => {
    db = new DatabaseSync(':memory:')
    createSchema(db)
    db.exec(`
      INSERT INTO TANIM_Firma (id, unvan, aktif_mi) VALUES
        (1, 'Teklifli Firma Ltd.', 1),
        (2, 'Aktif Kazanan Firma A.Ş.', 1),
        (3, 'Silinmiş Dosya Kazananı Ltd.', 1),
        (4, 'İhale Firması A.Ş.', 1),
        (5, 'Faturalı Firma Ltd.', 1),
        (6, 'İlişkisiz Firma Ltd.', 1);
      INSERT INTO DATA_TeminDosyasi (id, firma_id, is_deleted) VALUES
        (10, 2, 0),
        (11, 3, 1);
      INSERT INTO DATA_TeminFirma (id, temin_dosya_id, firma_id) VALUES (20, 10, 1);
      INSERT INTO DATA_IhaleFirma (id, ihale_dosya_id, firma_id) VALUES (30, 100, 4);
      INSERT INTO faturalar (id, firma_id) VALUES (40, 5);
      INSERT INTO TANIM_FirmaKisi (id, firma_id, ad_soyad) VALUES (50, 6, 'Ali Veli');
    `)
  })

  it('normal ilişkili firmaları (DATA_TeminFirma, aktif DATA_TeminDosyasi, DATA_IhaleFirma, faturalar) silmez', () => {
    const onMutation = vi.fn()
    const onSave = vi.fn()

    for (const id of [1, 2, 4, 5]) {
      const res = hardDeleteFirmaAtomic(db, id, { onMutation, onSave })
      expect(res.success).toBe(false)
      expect(res.code).toBe('LINKED_RECORDS')
      const stillExists = db.prepare('SELECT id FROM TANIM_Firma WHERE id = ?').get(id)
      expect(stillExists).toBeTruthy()
    }

    // İlişkili kayıtların hiçbiri silinmemiş veya NULL yapılmamış olmalı
    expect((db.prepare('SELECT firma_id FROM faturalar WHERE id = 40').get() as any).firma_id).toBe(5)
    expect((db.prepare('SELECT firma_id FROM DATA_IhaleFirma WHERE id = 30').get() as any).firma_id).toBe(4)
    expect((db.prepare('SELECT firma_id FROM DATA_TeminDosyasi WHERE id = 10').get() as any).firma_id).toBe(2)
    expect(onMutation).not.toHaveBeenCalled()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('silinmiş durumdaki dosyayla (DATA_TeminDosyasi.is_deleted = 1) ilişkili firma silinemez', () => {
    const res = hardDeleteFirmaAtomic(db, 3)
    expect(res.success).toBe(false)
    expect(res.code).toBe('LINKED_RECORDS')
    expect(res.counts?.kazanilanDosyaSayisi).toBe(1)
    expect(res.error).toMatch(/1 temin dosyası kazanan firma kaydı/)

    const firmaStillExists = db.prepare('SELECT id FROM TANIM_Firma WHERE id = 3').get()
    expect(firmaStillExists).toBeTruthy()
    const deletedDosya = db.prepare('SELECT firma_id, is_deleted FROM DATA_TeminDosyasi WHERE id = 11').get() as any
    expect(deletedDosya).toEqual({ firma_id: 3, is_deleted: 1 })
  })

  it('transaction sırasında hata oluşursa ROLLBACK gerçekleşir, firma ve alt kayıtlar korunur', () => {
    // TANIM_Firma silinmeden hemen önce hata fırlatan trigger ile transaction içi arıza simülasyonu
    db.exec(`
      CREATE TRIGGER trg_fail_firma_delete
      BEFORE DELETE ON TANIM_Firma
      BEGIN
        SELECT RAISE(ABORT, 'Simüle edilmiş silme hatası');
      END;
    `)
    const onMutation = vi.fn()
    const onSave = vi.fn()

    const res = hardDeleteFirmaAtomic(db, 6, { onMutation, onSave })
    expect(res.success).toBe(false)
    expect(res.code).toBe('DB_ERROR')
    expect(res.error).toContain('Simüle edilmiş silme hatası')

    // Rollback sonrası firma ve alt kişi kaydı sağlam olmalı; transaction açık kalmamış olmalı
    expect(db.prepare('SELECT id FROM TANIM_Firma WHERE id = 6').get()).toBeTruthy()
    expect(db.prepare('SELECT id FROM TANIM_FirmaKisi WHERE id = 50').get()).toBeTruthy()
    expect(onMutation).not.toHaveBeenCalled()
    expect(onSave).not.toHaveBeenCalled()

    // Rollback temiz yapıldığı için yeni transaction başlatılabilmeli
    expect(() => db.exec('BEGIN IMMEDIATE; ROLLBACK;')).not.toThrow()
  })

  it('eşzamanlı ilişki eklenmesi durumunda (ön kontrol sonrası DATA_IhaleFirma/faturalar eklense bile) yetim kayıt oluşmaz', () => {
    // 1) UI ön kontrolü anında firma #6 ilişkisiz görünür.
    // 2) Kullanıcı onaylarken başka bir işlem firma #6 için DATA_IhaleFirma ve fatura kaydı ekler.
    db.exec('INSERT INTO DATA_IhaleFirma (ihale_dosya_id, firma_id) VALUES (999, 6);')
    db.exec('INSERT INTO faturalar (firma_id) VALUES (6);')

    // 3) Atomik silme kendi transaction'ı içinde tekrar kontrol eder ve reddeder.
    const res = hardDeleteFirmaAtomic(db, 6)
    expect(res.success).toBe(false)
    expect(res.code).toBe('LINKED_RECORDS')
    expect(res.counts?.ihaleKayitSayisi).toBe(1)
    expect(res.counts?.faturaSayisi).toBe(1)

    // Firma silinmedi, faturalar.firma_id NULL olmadı, DATA_IhaleFirma yetim kalmadı
    expect(db.prepare('SELECT id FROM TANIM_Firma WHERE id = 6').get()).toBeTruthy()
    const faturaRow = db.prepare('SELECT firma_id FROM faturalar WHERE firma_id = 6').get() as any
    expect(faturaRow?.firma_id).toBe(6)
    const ihaleRow = db.prepare('SELECT firma_id FROM DATA_IhaleFirma WHERE firma_id = 6').get() as any
    expect(ihaleRow?.firma_id).toBe(6)
  })

  it('ilişkisiz firma güvenli şekilde silinebilir ve onMutation/onSave çağrılır', () => {
    const onMutation = vi.fn()
    const onSave = vi.fn()

    const res = hardDeleteFirmaAtomic(db, 6, { onMutation, onSave })
    expect(res.success).toBe(true)
    expect(res.changes).toBe(1)
    expect(db.prepare('SELECT id FROM TANIM_Firma WHERE id = 6').get()).toBeUndefined()
    // Alt profil tablosu FK CASCADE ile temizlenir
    expect(db.prepare('SELECT id FROM TANIM_FirmaKisi WHERE firma_id = 6').get()).toBeUndefined()
    expect(onMutation).toHaveBeenCalledWith('TANIM_Firma', 'delete', 1)
    expect(onSave).toHaveBeenCalledTimes(1)
  })
})
