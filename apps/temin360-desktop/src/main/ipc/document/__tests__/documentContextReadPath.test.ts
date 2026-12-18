// @vitest-environment node
import { describe, it, expect, beforeEach } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { resolveDocumentPayload } from '../documentContextResolver'

function createTestDb(): any {
  const rawDb = new DatabaseSync(':memory:')
  const db: any = {
    exec: (sql: string) => rawDb.exec(sql),
    prepare: (sql: string) => {
      const stmt = rawDb.prepare(sql)
      return {
        run: (...args: any[]) => stmt.run(...args),
        get: (...args: any[]) => stmt.get(...args),
        all: (...args: any[]) => stmt.all(...args)
      }
    }
  }
  db.exec(`
    CREATE TABLE TANIM_Kurum (
      id INTEGER PRIMARY KEY, ad TEXT, kurum_adi TEXT, ust_kurum_adi TEXT,
      kurum_anteti TEXT, logo_sol TEXT, logo_sag TEXT, is_active INTEGER DEFAULT 1,
      detsis_kodu TEXT
    );
    CREATE TABLE TANIM_Birim (
      id INTEGER PRIMARY KEY, ad TEXT, birim_adi TEXT, kisa_ad TEXT, sunum_makami TEXT,
      antet_ek_satir TEXT, ihtiyac_yeri_eki TEXT, harcama_yetkilisi_id INTEGER,
      harcama_yetkilisi_unvan TEXT, gerceklestirme_gorevlisi_id INTEGER,
      gerceklestirme_gorevlisi_unvan TEXT, ilgili_personel_id INTEGER,
      aktif_mi INTEGER DEFAULT 1, harcama_kodu TEXT, muhasebe_kodu TEXT, detsis_kodu TEXT
    );
    CREATE TABLE TANIM_Personel (
      id INTEGER PRIMARY KEY, ad_soyad TEXT, unvan TEXT, gorev TEXT, telefon TEXT,
      eposta TEXT, birim TEXT, birim_id INTEGER, sicil_no TEXT, aktif_mi INTEGER DEFAULT 1
    );
    CREATE TABLE TANIM_Firma (
      id INTEGER PRIMARY KEY, unvan TEXT, ilgili_adi TEXT, telefon TEXT, email TEXT,
      adres TEXT, vergi_no TEXT, vergi_dairesi TEXT, aktif_mi INTEGER DEFAULT 1
    );
    CREATE TABLE TANIM_Sablon (
      id INTEGER PRIMARY KEY, kod TEXT, ad TEXT, dosya_adi TEXT, route_path TEXT,
      kategori TEXT, html_icerik TEXT, aktif_mi INTEGER DEFAULT 1, parent_id INTEGER
    );
    CREATE TABLE TANIM_Placeholder (id INTEGER PRIMARY KEY, key TEXT, label TEXT);
    CREATE TABLE DATA_TeminDosyasi (
      id INTEGER PRIMARY KEY, temin_no TEXT, konu TEXT, isin_aciklamasi TEXT,
      dosya_acilis_tarihi TEXT, tarih TEXT, created_at TEXT, birim_id INTEGER,
      firma_id INTEGER, onay_personel_id INTEGER, hazirlayan_personel_id INTEGER,
      butce_yili TEXT, evrak_sayisi TEXT, karar_no TEXT, fatura_no TEXT,
      fatura_tarihi TEXT, irsaliye_no TEXT, irsaliye_tarihi TEXT, tutanak_no TEXT,
      tutanak_tarihi TEXT, yaklasik_maliyet REAL, is_deleted INTEGER DEFAULT 0,
      tur TEXT
    );
    CREATE TABLE DATA_TeminKalem (
      id INTEGER PRIMARY KEY, temin_dosya_id INTEGER, kalem_adi TEXT, aciklama TEXT,
      birim TEXT, miktar REAL, tasinir_kodu TEXT, kdv_orani REAL
    );
    CREATE TABLE DATA_TeminFirma (
      id INTEGER PRIMARY KEY, temin_dosya_id INTEGER, firma_id INTEGER, unvan TEXT,
      ilgili_kisi TEXT, telefon TEXT, email TEXT
    );
    CREATE TABLE DATA_TeminKalemTeklif (
      id INTEGER PRIMARY KEY, temin_dosya_id INTEGER, temin_kalem_id INTEGER,
      temin_firma_id INTEGER, birim_fiyat REAL
    );
    CREATE TABLE DATA_TeminKomisyon (
      id INTEGER PRIMARY KEY, temin_dosya_id INTEGER, komisyon_id INTEGER,
      personel_id INTEGER, ad_soyad TEXT, unvan TEXT, gorev TEXT, rol TEXT
    );
    CREATE TABLE TANIM_Komisyon (id INTEGER PRIMARY KEY, kod TEXT, ad TEXT);
    CREATE TABLE DATA_TeminBelgeSnapshot (
      id INTEGER PRIMARY KEY, dosya_id INTEGER, sablon_kodu TEXT, sablon_id INTEGER,
      veri_json TEXT, updated_at TEXT, is_deleted INTEGER DEFAULT 0
    );
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
  `)
  return db
}

describe('D — documentContextResolver read-path sözleşmesi', () => {
  let db: any

  beforeEach(() => {
    db = createTestDb()
    db.prepare(
      "INSERT INTO TANIM_Kurum (id, kurum_adi, kurum_anteti, is_active, detsis_kodu) VALUES (1, 'Test Belediyesi', '[\"T.C.\",\"TEST BELEDİYESİ\"]', 1, '96904102')"
    ).run()
  })

  it('mevcut B formatı / kullanıcı evrak sayısını ezmez ve DB satırını güncellemez', () => {
    const preserved = 'Z-96904102-934.01-2026/42'
    db.prepare(
      "INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, birim_id, butce_yili, evrak_sayisi, dosya_acilis_tarihi, tur) VALUES (1, '2026/42', 'Test', 1, 2026, ?, '2026-03-15', 'mal')"
    ).run(preserved)

    const res = resolveDocumentPayload(db, { dosyaId: 1 })

    expect(res.success).toBe(true)
    expect(res.data.resolvedContext.evrakSayisi).toBe(preserved)
    const stored = db.prepare('SELECT evrak_sayisi FROM DATA_TeminDosyasi WHERE id = 1').get() as any
    expect(stored.evrak_sayisi).toBe(preserved)
  })

  it('serbest metin kullanıcı evrak sayısını korur ve DB yazmaz', () => {
    db.prepare(
      "INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, birim_id, butce_yili, evrak_sayisi, dosya_acilis_tarihi, tur) VALUES (1, '2026/43', 'Test', 1, 2026, 'Özel No 77', '2026-03-15', 'mal')"
    ).run()

    const res = resolveDocumentPayload(db, { dosyaId: 1 })

    expect(res.success).toBe(true)
    expect(res.data.resolvedContext.evrakSayisi).toBe('Özel No 77')
    const stored = db.prepare('SELECT evrak_sayisi FROM DATA_TeminDosyasi WHERE id = 1').get() as any
    expect(stored.evrak_sayisi).toBe('Özel No 77')
  })

  it('eski otomatik yyyy/n kopyasında üretilen sayı döner ama read-path DB satırına yazmaz', () => {
    db.prepare(
      "INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, birim_id, butce_yili, evrak_sayisi, dosya_acilis_tarihi, tur) VALUES (1, '2026/42', 'Test', 1, 2026, '2026/42', '2026-03-15', 'mal')"
    ).run()

    const res = resolveDocumentPayload(db, { dosyaId: 1 })

    expect(res.success).toBe(true)
    expect(String(res.data.resolvedContext.evrakSayisi)).toContain('96904102-934.01-')
    expect(String(res.data.resolvedContext.evrakSayisi)).not.toBe('2026/42')
    const stored = db.prepare('SELECT evrak_sayisi FROM DATA_TeminDosyasi WHERE id = 1').get() as any
    expect(stored.evrak_sayisi).toBe('2026/42')
  })
})
