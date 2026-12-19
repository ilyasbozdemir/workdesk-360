import { afterEach, describe, expect, it } from "vitest";
import BetterSqlite3 from "better-sqlite3";
import {
  matchesTurkishSearch,
  normalizeTurkishSearchText,
} from "../turkishSearchNormalizer";
import { SearchRepository } from "../SearchRepository";

function openMemorySqlite(): BetterSqlite3.Database {
  try {
    return new BetterSqlite3(":memory:");
  } catch (err: any) {
    if (!String(err?.message || "").includes("NODE_MODULE_VERSION")) {
      throw err;
    }
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DatabaseSync } = require("node:sqlite");
    const syncDb = new DatabaseSync(":memory:");
    const adapter: any = {
      exec: (sql: string) => {
        syncDb.exec(sql);
        return adapter;
      },
      prepare: (sql: string) => {
        const stmt = syncDb.prepare(sql);
        return {
          all: (...p: any[]) => stmt.all(...p),
          get: (...p: any[]) => stmt.get(...p),
          run: (...p: any[]) => stmt.run(...p),
        };
      },
      close: () => {
        syncDb.close();
        return adapter;
      },
    };
    return adapter as BetterSqlite3.Database;
  }
}

describe("Türkçe Büyük/Küçük Harf Duyarsız Arama (#105)", () => {
  let db: BetterSqlite3.Database | null = null;

  afterEach(() => {
    if (db) {
      db.close();
      db = null;
    }
  });

  it("Türkçe karakter varyantlarını (isik/IŞIK/ışık, istanbul/İSTANBUL, sut/SÜT) normalize eder", () => {
    expect(normalizeTurkishSearchText("IŞIK")).toBe("isik");
    expect(normalizeTurkishSearchText("ışık")).toBe("isik");
    expect(normalizeTurkishSearchText("isik")).toBe("isik");

    expect(normalizeTurkishSearchText("İSTANBUL")).toBe("istanbul");
    expect(normalizeTurkishSearchText("istanbul")).toBe("istanbul");

    expect(normalizeTurkishSearchText("SÜT")).toBe("sut");
    expect(normalizeTurkishSearchText("süt")).toBe("sut");

    // Çok kelimeli sıra bağımsız eşleşme
    expect(matchesTurkishSearch(["Işık Süt Ürünleri A.Ş."], "sut isik")).toBe(
      true,
    );
    // % ve _ karakterleri SQL jokeri gibi davranmamalı
    expect(matchesTurkishSearch(["Normal Firma"], "%")).toBe(false);
    expect(matchesTurkishSearch(["%100 İndirim"], "%100")).toBe(true);
  });

  it("SearchRepository firma, malzeme, personel ve dosya aramalarında orijinal metni koruyarak çalışır", () => {
    db = openMemorySqlite();
    db.exec(`
      CREATE TABLE TANIM_Firma (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        unvan TEXT NOT NULL,
        firma_kodu TEXT,
        vergi_no TEXT,
        ilgili_adi TEXT,
        telefon TEXT,
        aktif_mi INTEGER DEFAULT 1
      );
      CREATE TABLE TANIM_Kalem (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        kalem_adi TEXT NOT NULL,
        ozelligi TEXT,
        birim TEXT,
        tasinir_kodu TEXT,
        kategori TEXT,
        poz_no TEXT,
        hizmet_kodu TEXT,
        aktif_mi INTEGER DEFAULT 1
      );
      CREATE TABLE TANIM_Personel (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ad_soyad TEXT NOT NULL,
        unvan TEXT,
        gorev TEXT,
        birim TEXT,
        sicil_no TEXT,
        aktif_mi INTEGER DEFAULT 1
      );
      CREATE TABLE DATA_TeminDosyasi (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        temin_no TEXT,
        konu TEXT NOT NULL,
        birim TEXT,
        tur TEXT,
        is_deleted INTEGER DEFAULT 0
      );
    `);

    db.prepare(
      "INSERT INTO TANIM_Firma (unvan, vergi_no, ilgili_adi) VALUES (?, ?, ?)",
    ).run(
      "IŞIK İNŞAAT A.Ş.",
      "1111111111",
      "İsmail Çelik",
    );
    db.prepare(
      "INSERT INTO TANIM_Firma (unvan, vergi_no, ilgili_adi) VALUES (?, ?, ?)",
    ).run(
      "İstanbul Süt Ürünleri Ltd.",
      "2222222222",
      "Şükran Aydın",
    );
    db.prepare(
      "INSERT INTO TANIM_Kalem (kalem_adi, ozelligi, birim) VALUES (?, ?, ?)",
    ).run(
      "SÜT TOZU 25 KG",
      "Gıda ürünü",
      "Çuval",
    );
    db.prepare("INSERT INTO TANIM_Personel (ad_soyad, unvan) VALUES (?, ?)")
      .run(
        "Mert DEMİR",
        "Memur",
      );
    db.prepare("INSERT INTO DATA_TeminDosyasi (temin_no, konu) VALUES (?, ?)")
      .run(
        "2026/01",
        "İSTANBUL ŞUBE KIRTASİYE ALIMI",
      );

    const repo = new SearchRepository(db);

    // Firma: küçük harfli ASCII sorgu ile büyük Türkçe kayıt bulunmalı, orijinal metin korunmalı
    const firmaRes = repo.search({ entity: "firma", query: "isik insaat" });
    expect(firmaRes.total).toBe(1);
    expect(firmaRes.items[0].title).toBe("IŞIK İNŞAAT A.Ş.");
    expect((firmaRes.items[0] as any).arama_metni).toBeUndefined();

    // Malzeme: sut -> SÜT TOZU 25 KG
    const malzemeRes = repo.search({ entity: "malzeme", query: "sut" });
    expect(malzemeRes.total).toBe(1);
    expect(malzemeRes.items[0].title).toBe("SÜT TOZU 25 KG");

    // Personel: caliskan -> Mert DEMİR
    const personelRes = repo.search({ entity: "personel", query: "caliskan" });
    expect(personelRes.total).toBe(1);
    expect(personelRes.items[0].title).toBe("Mert DEMİR");

    // Dosya: istanbul kirtasiye -> İSTANBUL ŞUBE KIRTASİYE ALIMI
    const dosyaRes = repo.search({
      entity: "dosya",
      query: "kirtasiye istanbul",
    });
    expect(dosyaRes.total).toBe(1);
    expect(dosyaRes.items[0].title).toBe("İSTANBUL ŞUBE KIRTASİYE ALIMI");
  });
});
