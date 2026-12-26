import { describe, it, expect } from 'vitest'
import { createRequire } from 'node:module'
import {
  runV53FirmaExpansionMigration,
  ensureFirmaSchemaObjects,
  isValidTurkishIban,
  normalizeIban
} from '@dt/database'

const require = createRequire(import.meta.url)
const { DatabaseSync } = require('node:sqlite')

function createLegacyV52Db(): any {
  const db = new DatabaseSync(':memory:')
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE TANIM_Personel (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ad_soyad TEXT NOT NULL
    );
    CREATE TABLE DATA_TeminDosyasi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      konu TEXT NOT NULL
    );
    CREATE TABLE TANIM_Firma (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      eski_id TEXT,
      firma_kodu TEXT,
      unvan TEXT NOT NULL,
      ilgili_adi TEXT,
      uyrugu TEXT,
      istigal_konusu TEXT,
      adres TEXT,
      ilce TEXT,
      posta_kodu TEXT,
      il TEXT,
      telefon TEXT,
      faks TEXT,
      email TEXT,
      web_adresi TEXT,
      banka_adi TEXT,
      sube_kodu_adi TEXT,
      hesap_no TEXT,
      tc_kimlik_no TEXT,
      dogum_tarihi TEXT,
      vergi_dairesi TEXT,
      vergi_no TEXT,
      aktif_mi INTEGER NOT NULL DEFAULT 1,
      deneyim_skoru INTEGER DEFAULT 0,
      kalite_skoru INTEGER DEFAULT 0,
      odeme_disiplini INTEGER DEFAULT 1,
      kara_liste INTEGER DEFAULT 0,
      kara_liste_neden TEXT,
      son_iletisim_tarihi TEXT,
      sorumlu_personel_id INTEGER,
      iletisim_notlari TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE TANIM_FirmaIletisimNotu (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      firma_id INTEGER NOT NULL,
      not_metni TEXT NOT NULL,
      gorusen_kisi TEXT,
      iletisim_tarihi TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE CASCADE
    );
    CREATE TABLE DATA_TeminFirma (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_dosya_id INTEGER NOT NULL,
      dosya_id INTEGER,
      firma_id INTEGER NOT NULL,
      unvan TEXT NOT NULL,
      vergi_no TEXT,
      ilgili_kisi TEXT,
      telefon TEXT,
      email TEXT,
      davet_edildi_mi INTEGER DEFAULT 1,
      teklif_verdi_mi INTEGER DEFAULT 0,
      teklif_toplami REAL,
      kazandi_mi INTEGER DEFAULT 0,
      kazanan_mi INTEGER DEFAULT 0,
      teklif_durumu TEXT DEFAULT 'Davet Edildi',
      davet_tarihi DATE,
      teklif_tarihi DATE,
      teslim_suresi TEXT,
      para_birimi TEXT DEFAULT 'TRY',
      aktif_mi INTEGER DEFAULT 1,
      yasaklilik_durumu TEXT DEFAULT 'Sorgulanmadı',
      yasaklilik_belgesi TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(temin_dosya_id) REFERENCES DATA_TeminDosyasi(id) ON DELETE CASCADE,
      FOREIGN KEY(firma_id) REFERENCES TANIM_Firma(id) ON DELETE CASCADE
    );
  `)
  return db
}

describe('v53 Firma Expansion Migration & Constraints', () => {
  it('validates Turkish IBAN with mod-97', () => {
    expect(isValidTurkishIban('TR33 0006 1005 1978 6457 8413 26')).toBe(true)
    expect(normalizeIban('tr33 0006 1005 1978 6457 8413 26')).toBe('TR330006100519786457841326')
    expect(isValidTurkishIban('TR330006100519786457841327')).toBe(false)
    expect(isValidTurkishIban('DE89370400440532013000')).toBe(false)
    expect(isValidTurkishIban('TR123')).toBe(false)
  })

  it('migrates legacy v52 data losslessly and idempotently with full constraint integrity', () => {
    const db = createLegacyV52Db()

    db.prepare(`INSERT INTO TANIM_Personel (ad_soyad) VALUES ('Ahmet Memur')`).run()
    db.prepare(`INSERT INTO DATA_TeminDosyasi (konu) VALUES ('Kırtasiye Alımı')`).run()

    // Tüzel kişi (valid IBAN + valid JSON notes)
    db.prepare(`
      INSERT INTO TANIM_Firma (
        firma_kodu, unvan, ilgili_adi, telefon, email,
        banka_adi, sube_kodu_adi, hesap_no, vergi_no, iletisim_notlari
      ) VALUES (
        '0001', 'Alpha Ltd. Şti.', 'Mehmet Kaya', '02125550001', 'info@alpha.com',
        'Ziraat Bankası', 'Merkez', 'TR33 0006 1005 1978 6457 8413 26', '1234567890',
        '[{"tarih":"2026-01-10","not":"İlk görüşme yapıldı","kisi":"Ali"}]'
      )
    `).run()

    // Gerçek kişi (sadece TCKN, geçersiz IBAN, bozuk JSON notu)
    db.prepare(`
      INSERT INTO TANIM_Firma (
        firma_kodu, unvan, ilgili_adi, telefon, banka_adi, hesap_no, tc_kimlik_no, vergi_no, iletisim_notlari
      ) VALUES (
        '0002', 'Ayşe Demir Şahıs', 'Ayşe Demir', '05321112233', 'Halkbank', 'GECERSIZ-IBAN', '10000000146', '', '{broken-json'
      )
    `).run()

    // İki teklif: ikisi de yanlışlıkla kazandi_mi=1 (tek kazanan kuralı doğrulanmalı)
    db.prepare(`
      INSERT INTO DATA_TeminFirma (
        temin_dosya_id, dosya_id, firma_id, unvan, vergi_no,
        davet_edildi_mi, teklif_verdi_mi, teklif_toplami, kazandi_mi, kazanan_mi, teklif_durumu
      ) VALUES (1, 1, 1, 'Alpha Ltd. Şti.', '1234567890', 1, 1, 12345.67, 1, 1, 'Teklif Verdi')
    `).run()
    db.prepare(`
      INSERT INTO DATA_TeminFirma (
        temin_dosya_id, dosya_id, firma_id, unvan, vergi_no,
        davet_edildi_mi, teklif_verdi_mi, teklif_toplami, kazandi_mi, kazanan_mi, teklif_durumu
      ) VALUES (1, 1, 2, 'Ayşe Demir Şahıs', '', 1, 1, 15000.5, 1, 0, 'Teklif Verdi')
    `).run()

    db.exec('PRAGMA foreign_keys = OFF;')
    const res1 = runV53FirmaExpansionMigration(db)
    db.exec('PRAGMA foreign_keys = ON;')

    // Idempotency: ikinci kez çalıştırmak hata vermemeli ve veri çoğaltmamalı
    const res2 = runV53FirmaExpansionMigration(db)
    expect(res2.warnings).toHaveLength(0)

    // 1. Firma tipleri doğru tahmin edildi mi?
    const firms = db.prepare('SELECT id, firma_tipi, vergi_no, tc_kimlik_no FROM TANIM_Firma ORDER BY id').all() as any[]
    expect(firms[0].firma_tipi).toBe('TUZEL')
    expect(firms[1].firma_tipi).toBe('GERCEK')
    expect(firms[1].vergi_no).toBeNull() // boş string NULL oldu

    // 2. TANIM_FirmaKisi birincil kişiler açıldı mı?
    const contacts = db.prepare('SELECT firma_id, ad_soyad, birincil_mi FROM TANIM_FirmaKisi ORDER BY firma_id').all() as any[]
    expect(contacts).toHaveLength(2)
    expect(contacts[0]).toMatchObject({ firma_id: 1, ad_soyad: 'Mehmet Kaya', birincil_mi: 1 })
    expect(contacts[1]).toMatchObject({ firma_id: 2, ad_soyad: 'Ayşe Demir', birincil_mi: 1 })

    // 3. TANIM_FirmaBankaHesabi sadece geçerli IBAN'ı aktardı, geçersizi uyarıya yazdı
    const banks = db.prepare('SELECT firma_id, iban, varsayilan_mi FROM TANIM_FirmaBankaHesabi').all() as any[]
    expect(banks).toHaveLength(1)
    expect(banks[0]).toMatchObject({
      firma_id: 1,
      iban: 'TR330006100519786457841326',
      varsayilan_mi: 1
    })
    expect(res1.warnings.some((w) => w.tableName === 'TANIM_FirmaBankaHesabi')).toBe(true)

    // 4. JSON notları aktarıldı, bozuk JSON atlanıp loglandı
    const notes = db.prepare('SELECT firma_id, not_metni FROM TANIM_FirmaIletisimNotu').all() as any[]
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatchObject({ firma_id: 1, not_metni: 'İlk görüşme yapıldı' })
    expect(res1.warnings.some((w) => w.columnName === 'iletisim_notlari')).toBe(true)

    // 5. DATA_TeminFirma kuruş dönüşümü + tek kazanan + VIEW_TeminFirma_Uyumluluk
    const tfRows = db.prepare('SELECT * FROM VIEW_TeminFirma_Uyumluluk ORDER BY firma_id').all() as any[]
    expect(tfRows).toHaveLength(2)
    expect(tfRows[0].teklif_toplami_kurus).toBe(1234567)
    expect(tfRows[0].teklif_toplami).toBe(12345.67)
    expect(tfRows[0].vergi_no).toBe('1234567890')
    expect(tfRows[0].dosya_id).toBe(1)
    const winners = tfRows.filter((r) => r.teklif_durumu === 'Kazandı')
    expect(winners).toHaveLength(1)
    expect(winners[0].kazandi_mi).toBe(1)
    expect(winners[0].kazanan_mi).toBe(1)

    // 6. Kısıt testleri:
    // 6a. İkinci birincil kişi reddedilmeli
    expect(() => {
      db.prepare(`INSERT INTO TANIM_FirmaKisi (firma_id, ad_soyad, birincil_mi, aktif_mi) VALUES (1, 'İkinci Kişi', 1, 1)`).run()
    }).toThrow()

    // 6b. Aynı para biriminde ikinci varsayılan banka hesabı reddedilmeli, USD kabul edilmeli
    expect(() => {
      db.prepare(`
        INSERT INTO TANIM_FirmaBankaHesabi (firma_id, banka_adi, iban, para_birimi, varsayilan_mi, aktif_mi)
        VALUES (1, 'İş Bankası', 'TR320010009999901234567890', 'TRY', 1, 1)
      `).run()
    }).toThrow()
    expect(() => {
      db.prepare(`
        INSERT INTO TANIM_FirmaBankaHesabi (firma_id, banka_adi, iban, para_birimi, varsayilan_mi, aktif_mi)
        VALUES (1, 'İş Bankası', 'TR320010009999901234567890', 'USD', 1, 1)
      `).run()
    }).not.toThrow()

    // 6c. Aynı dosyada ikinci kazanan reddedilmeli
    const nonWinner = tfRows.find((r) => r.teklif_durumu !== 'Kazandı')
    expect(() => {
      db.prepare(`UPDATE DATA_TeminFirma SET teklif_durumu = 'Kazandı' WHERE id = ?`).run(nonWinner.id)
    }).toThrow()

    // 6d. ON DELETE RESTRICT: Temin kaydı olan firma silinemez
    expect(() => {
      db.prepare(`DELETE FROM TANIM_Firma WHERE id = 1`).run()
    }).toThrow()

    // 6e. Trigger: yeni iletişim notu eklenince TANIM_Firma.son_iletisim_tarihi güncellenmeli
    ensureFirmaSchemaObjects(db)
    db.prepare(`
      INSERT INTO TANIM_FirmaIletisimNotu (firma_id, iletisim_turu, not_metni, iletisim_tarihi)
      VALUES (1, 'Telefon', 'Fiyat teyidi alındı', '2026-05-15')
    `).run()
    const updatedFirm = db.prepare(`SELECT son_iletisim_tarihi FROM TANIM_Firma WHERE id = 1`).get() as any
    expect(updatedFirm.son_iletisim_tarihi).toBe('2026-05-15')

    // 6f. Foreign key check temiz olmalı
    const fkErrors = db.prepare('PRAGMA foreign_key_check;').all()
    expect(fkErrors).toHaveLength(0)

    db.close()
  })
})
