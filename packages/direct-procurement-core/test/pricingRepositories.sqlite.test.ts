import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { SqlExecutor, SqlStatement } from "@worksuite-360/core";
import { SqliteMarketResearchRepository } from "../src/infrastructure/database/SqliteMarketResearchRepository";
import { SqliteHomeRepository } from "../src/infrastructure/database/SqliteHomeRepository";
import { SqliteReportsRepository } from "../src/infrastructure/database/SqliteReportsRepository";

function createExecutor(db: Database.Database): SqlExecutor {
  return {
    async query<T = Record<string, unknown>>(
      sql: string,
      params: readonly unknown[] = [],
    ): Promise<T[]> {
      return db.prepare(sql).all(...params) as T[];
    },
    async execute(sql: string, params: readonly unknown[] = []) {
      const info = db.prepare(sql).run(...params);
      return { changes: info.changes };
    },
    async transaction(statements: readonly SqlStatement[]) {
      const runTx = db.transaction((stmts: readonly SqlStatement[]) => {
        for (const s of stmts) {
          db.prepare(s.sql).run(...(s.params ?? []));
        }
      });
      runTx(statements);
    },
  };
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE TANIM_Birim (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      birim_adi TEXT NOT NULL
    );
    CREATE TABLE TANIM_Firma (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      unvan TEXT NOT NULL,
      vergi_no TEXT
    );
    CREATE TABLE TANIM_ButceOdenek (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      birim_adi TEXT,
      kurumsal_kod TEXT,
      butce_kodu TEXT NOT NULL,
      butce_kalemi TEXT,
      butce_turu TEXT,
      butce_yili INTEGER NOT NULL,
      yillik_odenek REAL DEFAULT 0,
      aciklama TEXT
    );
    CREATE TABLE DATA_TeminDosyasi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_no TEXT,
      konu TEXT,
      birim_id INTEGER,
      birim TEXT,
      tur TEXT DEFAULT 'mal',
      butce_yili TEXT,
      tarih TEXT,
      dosya_acilis_tarihi TEXT,
      odenek_kalemi TEXT,
      odenek_tertibi TEXT,
      yaklasik_maliyet REAL DEFAULT 0,
      net_odenen REAL,
      firma_id INTEGER,
      is_deleted INTEGER DEFAULT 0
    );
    CREATE TABLE DATA_TeminKalem (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_dosya_id INTEGER NOT NULL,
      dosya_id INTEGER,
      kalem_adi TEXT NOT NULL,
      miktar REAL,
      birim_fiyat REAL DEFAULT 0
    );
    CREATE TABLE DATA_TeminFirma (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_dosya_id INTEGER NOT NULL,
      dosya_id INTEGER,
      firma_id INTEGER,
      unvan TEXT NOT NULL,
      teklif_durumu TEXT DEFAULT 'Davet Edildi',
      teklif_toplami_kurus INTEGER,
      teklif_toplami_try_kurus INTEGER,
      para_birimi TEXT DEFAULT 'TRY',
      kur REAL DEFAULT 1,
      aktif_mi INTEGER DEFAULT 1
    );
    CREATE TABLE DATA_TeminKalemTeklif (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      temin_dosya_id INTEGER NOT NULL,
      temin_kalem_id INTEGER NOT NULL,
      temin_firma_id INTEGER NOT NULL,
      birim_fiyat REAL DEFAULT 0
    );
  `);
}

describe("P1 Doğrulama: Gerçek SQLite Repository Entegrasyon Testleri", () => {
  let db: Database.Database;
  let executor: SqlExecutor;

  beforeEach(() => {
    db = new Database(":memory:");
    initSchema(db);
    executor = createExecutor(db);
  });

  afterEach(() => {
    db.close();
  });

  it("TRY, dövizli (USD x 35), geçersiz kur, eşit teklif ve boş miktar senaryolarını SqliteMarketResearchRepository ve SqliteHomeRepository üzerinde doğrular", async () => {
    db.prepare(`INSERT INTO TANIM_Birim (id, birim_adi) VALUES (1, 'Bilgi İşlem')`).run();
    db.prepare(`INSERT INTO TANIM_Firma (id, unvan, vergi_no) VALUES (10, 'Firma TRY', '111'), (20, 'Firma USD', '222'), (30, 'Firma Geçersiz Kur', '333')`).run();

    // Dosya 1: Dövizli (100 USD x 35 = 3500 TL) + TRY (2000 TL) + Geçersiz kur (USD, kur=0, try_kurus=NULL)
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, birim_id, butce_yili, tarih, odenek_kalemi, yaklasik_maliyet, firma_id)
       VALUES (1, '2027/1', 'Sunucu Alımı', 1, '2027', '2027-01-01', '03.2.1.01', 2750, 10)`
    ).run();
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, para_birimi, kur, teklif_toplami_kurus, teklif_toplami_try_kurus)
       VALUES
         (1, 10, 'Firma TRY', 'Kazandı', 'TRY', 1, 200000, 200000),
         (1, 20, 'Firma USD', 'Teklif Verdi', 'USD', 35, 10000, 350000),
         (1, 30, 'Firma Geçersiz Kur', 'Teklif Verdi', 'USD', 0, 5000, NULL)`
    ).run();
    // Ham kalem teklifi (geçersiz kur 50 USD): eski SQL SUM olsaydı 50 TL'yi en düşük sanırdı!
    db.prepare(`INSERT INTO DATA_TeminKalem (id, temin_dosya_id, kalem_adi, miktar, birim_fiyat) VALUES (1, 1, 'Sunucu', 1, 9999)`).run();
    db.prepare(`INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat) VALUES (1, 1, 3, 50)`).run();

    // Dosya 2: Eşit teklifler (1000 TL ve 1000 TL) + boş miktar (NULL / 0)
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, birim_id, butce_yili, tarih, odenek_kalemi, yaklasik_maliyet)
       VALUES (2, '2027/2', 'Kırtasiye', 1, '2027', '2027-01-02', '03.2.1.01', 1000)`
    ).run();
    db.prepare(
      `INSERT INTO DATA_TeminKalem (id, temin_dosya_id, kalem_adi, miktar, birim_fiyat)
       VALUES (2, 2, 'Kalem Boş', NULL, 0), (3, 2, 'Kalem Sıfır', 0, 0)`
    ).run();
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, para_birimi, kur, teklif_toplami_kurus, teklif_toplami_try_kurus)
       VALUES
         (2, 10, 'Eşit A', 'Teklif Verdi', 'TRY', 1, 100000, 100000),
         (2, 20, 'Eşit B', 'Teklif Verdi', 'TRY', 1, 100000, 100000)`
    ).run();

    const pfaRepo = new SqliteMarketResearchRepository(executor);
    const homeRepo = new SqliteHomeRepository(executor);

    const pfaRows = await pfaRepo.pfaList();
    const homeRows = await homeRepo.listPriceResearchTable();

    for (const rows of [pfaRows, homeRows]) {
      const d1 = rows.find((r: any) => r.id === 1);
      const d2 = rows.find((r: any) => r.id === 2);

      // Dosya 1: TRY (2.000 TL) kazanır; geçersiz kurlu USD (50 USD) ve 100 USD (3.500 TL) en düşük OLAMAZ
      expect(d1.en_dusuk_teklif).toBe(2000);
      expect(d1.kazanan_firma).toBe("Firma TRY");
      expect(d1.yaklasik_maliyet).toBe(2750);
      expect(d1.toplam_teklif_sayisi).toBe(3);

      // Dosya 2: Eşit teklifler (1.000 TL), 2 geçerli teklif
      expect(d2.en_dusuk_teklif).toBe(1000);
      expect(d2.gecerli_teklif_sayisi).toBe(2);
      expect(d2.yaklasik_maliyet).toBe(1000);
    }
  });

  it("SqliteReportsRepository.raporlarButceOdenekBundle kazananın TRY kuruş tutarını ve yoksa yaklaşık maliyeti kullanır", async () => {
    db.prepare(
      `INSERT INTO TANIM_ButceOdenek (birim_adi, butce_kodu, butce_kalemi, butce_yili, yillik_odenek)
       VALUES ('Bilgi İşlem', '03.2.1.01', 'Tüketim', 2027, 50000)`
    ).run();

    // Dosya 1: Kazanan firma 2.000 TL (kalemdeki eski birim_fiyat=9999 KULLANILMAMALI!)
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, butce_yili, tarih, odenek_kalemi, yaklasik_maliyet)
       VALUES (1, '2027/1', 'Sunucu', '2027', '2027-01-01', '03.2.1.01', 2750)`
    ).run();
    db.prepare(`INSERT INTO DATA_TeminKalem (temin_dosya_id, dosya_id, kalem_adi, miktar, birim_fiyat) VALUES (1, 1, 'Sunucu', 1, 9999)`).run();
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, para_birimi, kur, teklif_toplami_kurus, teklif_toplami_try_kurus)
       VALUES (1, 10, 'Firma TRY', 'Kazandı', 'TRY', 1, 200000, 200000)`
    ).run();

    // Dosya 2: Kazanan yok -> yaklaşık maliyet (1.500 TL) esas alınır
    db.prepare(
      `INSERT INTO DATA_TeminDosyasi (id, temin_no, konu, butce_yili, tarih, odenek_kalemi, yaklasik_maliyet)
       VALUES (2, '2027/2', 'Kırtasiye', '2027', '2027-01-02', '03.2.1.01', 1500)`
    ).run();
    db.prepare(`INSERT INTO DATA_TeminKalem (temin_dosya_id, dosya_id, kalem_adi, miktar, birim_fiyat) VALUES (2, 2, 'Kağıt', 10, 500)`).run();

    const reportsRepo = new SqliteReportsRepository(executor);
    const bundle = await reportsRepo.raporlarButceOdenekBundle({ yil: "2027" });

    expect(bundle.harcamalar).toHaveLength(1);
    expect(bundle.harcamalar[0].kod).toBe("03.2.1.01");
    // 2.000 (kazanan TRY kuruş) + 1.500 (yaklaşık maliyet) = 3.500 TL (eski SQL: 9999 + 5000 = 14999)
    expect(bundle.harcamalar[0].toplam).toBe(3500);
  });
});
