// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import type { SqlExecutor, SqlStatement } from "@worksuite-360/core";
import { SqliteDossierFirmRepository } from "../SqliteDossierFirmRepository";
import { DossierFirmService } from "../../../../application/services/DossierFirmService";

const { DatabaseSync } = createRequire(import.meta.url)(
    "node:sqlite",
) as typeof import("node:sqlite");
type DatabaseSync = InstanceType<typeof DatabaseSync>;

const SCHEMA = `
  CREATE TABLE TANIM_Firma (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    firma_kodu TEXT,
    firma_tipi TEXT NOT NULL DEFAULT 'TUZEL',
    unvan TEXT NOT NULL,
    vergi_no TEXT,
    tc_kimlik_no TEXT,
    vergi_dairesi TEXT,
    ilgili_adi TEXT,
    telefon TEXT,
    email TEXT,
    adres TEXT,
    il TEXT,
    ilce TEXT,
    istigal_konusu TEXT,
    kara_liste INTEGER DEFAULT 0,
    kara_liste_neden TEXT,
    deneyim_skoru REAL DEFAULT 0,
    aktif_mi INTEGER DEFAULT 1
  );
  CREATE TABLE DATA_TeminDosyasi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    konu TEXT,
    firma_id INTEGER,
    is_deleted INTEGER DEFAULT 0
  );
  CREATE TABLE DATA_TeminKalem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    kalem_adi TEXT NOT NULL,
    miktar REAL DEFAULT 1,
    birim TEXT DEFAULT 'Adet'
  );
  CREATE TABLE TANIM_FirmaKisi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    firma_id INTEGER NOT NULL,
    ad_soyad TEXT NOT NULL,
    gorev TEXT,
    departman TEXT,
    kisi_rolu TEXT NOT NULL DEFAULT 'Yetkili',
    imza_yetkilisi_mi INTEGER NOT NULL DEFAULT 0,
    imza_sirkuleri_bitis_tarihi TEXT,
    birincil_mi INTEGER NOT NULL DEFAULT 0,
    telefon TEXT,
    dahili TEXT,
    cep_telefonu TEXT,
    email TEXT,
    notlar TEXT,
    aktif_mi INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE DATA_TeminFirma (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    firma_id INTEGER NOT NULL,
    ilgili_kisi_id INTEGER,
    unvan TEXT NOT NULL,
    ilgili_kisi TEXT,
    telefon TEXT,
    email TEXT,
    teklif_durumu TEXT NOT NULL DEFAULT 'Davet Edildi',
    teklif_toplami_kurus INTEGER,
    para_birimi TEXT NOT NULL DEFAULT 'TRY',
    kur REAL DEFAULT 1,
    teklif_toplami_try_kurus INTEGER,
    kdv_dahil_mi INTEGER NOT NULL DEFAULT 0,
    iskonto_orani REAL DEFAULT 0,
    davet_tarihi TEXT,
    davet_yontemi TEXT,
    cevap_tarihi TEXT,
    teklif_tarihi TEXT,
    teklif_gecerlilik_tarihi TEXT,
    teklif_belgesi_yolu TEXT,
    teslim_suresi TEXT,
    teknik_uygunluk TEXT NOT NULL DEFAULT 'Değerlendirilmedi',
    teknik_uygunluk_notu TEXT,
    siralama INTEGER,
    kazanma_nedeni TEXT,
    red_nedeni TEXT,
    notlar TEXT,
    yasaklilik_durumu TEXT NOT NULL DEFAULT 'Sorgulanmadı',
    yasaklilik_sorgu_tarihi TEXT,
    yasaklilik_sorgulayan_id INTEGER,
    yasaklilik_kaynagi TEXT,
    yasaklilik_belgesi TEXT,
    yasaklilik_belge_gecerlilik TEXT,
    aktif_mi INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE DATA_TeminKalemTeklif (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    temin_kalem_id INTEGER NOT NULL,
    temin_firma_id INTEGER NOT NULL,
    birim_fiyat REAL DEFAULT 0,
    kdv_tutari REAL DEFAULT 0,
    teklif_verildi_mi INTEGER DEFAULT 1
  );
`;

class NodeSqliteExecutor implements SqlExecutor {
    constructor(private readonly db: DatabaseSync) {}

    async query<T = Record<string, unknown>>(
        sql: string,
        params: readonly unknown[] = [],
    ): Promise<T[]> {
        return this.db.prepare(sql).all(...(params as any[])) as T[];
    }

    async transaction(statements: readonly SqlStatement[]): Promise<void> {
        this.db.exec("BEGIN");
        try {
            for (const stmt of statements) {
                this.db.prepare(stmt.sql).run(...((stmt.params ?? []) as any[]));
            }
            this.db.exec("COMMIT");
        } catch (err) {
            this.db.exec("ROLLBACK");
            throw err;
        }
    }
}

describe("SqliteDossierFirmRepository + DossierFirmService (SQLite Integration)", () => {
    let db: DatabaseSync;
    let service: DossierFirmService;
    let dosyaId: number;
    let kalem1Id: number;
    let kalem2Id: number;

    beforeEach(() => {
        db = new DatabaseSync(":memory:");
        db.exec(SCHEMA);
        const exec = new NodeSqliteExecutor(db);
        const repo = new SqliteDossierFirmRepository(exec);
        service = new DossierFirmService(repo);

        // Dynamically generated IDs (zero hardcoded IDs)
        dosyaId = Number(
            db
                .prepare("INSERT INTO DATA_TeminDosyasi (konu) VALUES (?)")
                .run("Laboratuvar Sarf Malzemesi Alımı").lastInsertRowid,
        );
        kalem1Id = Number(
            db
                .prepare(
                    "INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, miktar, birim) VALUES (?, ?, ?, ?)",
                )
                .run(dosyaId, "Nitril Eldiven", 50, "Kutu").lastInsertRowid,
        );
        kalem2Id = Number(
            db
                .prepare(
                    "INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, miktar, birim) VALUES (?, ?, ?, ?)",
                )
                .run(dosyaId, "Deney Tüpü", 100, "Adet").lastInsertRowid,
        );
    });

    it("creates pool firms, links to dossier, updates status/document, and lists with offer counts", async () => {
        const resA = await service.createAndInviteFirm(dosyaId, {
            unvan: "Anadolu Medikal Ltd.",
            vergi_no: "5556667778",
            telefon: "0312 111 22 33",
            email: "info@anadolum.example",
            sehir: "Ankara",
        });
        expect(resA.success).toBe(true);
        if (!resA.success || !resA.data.dossierFirm) return;

        const teminFirmaId = resA.data.dossierFirm.temin_firma_id;
        expect(resA.data.createdPoolFirm).toBe(true);
        expect(resA.data.dossierFirm.unvan).toBe("Anadolu Medikal Ltd.");

        // Record a bid for this firm
        db.prepare(
            "INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat) VALUES (?, ?, ?, ?)",
        ).run(dosyaId, kalem1Id, teminFirmaId, 240.5);

        // Update prohibition status & document
        const upd = await service.updateDossierFirm(dosyaId, teminFirmaId, {
            yasaklilik_durumu: "Temiz",
            yasaklilik_belgesi: "attachments/ekap_temiz.pdf",
            teklif_durumu: "Teklif Verdi",
        });
        expect(upd.success).toBe(true);
        if (!upd.success) return;
        expect(upd.data.yasaklilik_durumu).toBe("Temiz");
        expect(upd.data.yasaklilik_belgesi).toBe("attachments/ekap_temiz.pdf");
        expect(upd.data.teklif_durumu).toBe("Teklif Verdi");
        expect(upd.data.offer_count).toBe(1);

        // Clear document with null
        const cleared = await service.updateDossierFirm(dosyaId, teminFirmaId, {
            yasaklilik_belgesi: null,
        });
        expect(cleared.success).toBe(true);
        if (cleared.success) {
            expect(cleared.data.yasaklilik_belgesi).toBeNull();
        }
    });

    it("atomically removes a firm and its offers while preserving other firms' offers and pool record", async () => {
        const firmA = await service.createAndInviteFirm(dosyaId, {
            unvan: "Alfa Tedarik Ltd.",
            vergi_no: "1002003004",
        });
        const firmB = await service.createAndInviteFirm(dosyaId, {
            unvan: "Beta Tedarik A.Ş.",
            vergi_no: "4003002001",
        });
        if (
            !firmA.success ||
            !firmB.success ||
            !firmA.data.dossierFirm ||
            !firmB.data.dossierFirm
        ) {
            throw new Error("Firm setup failed");
        }

        const linkA = firmA.data.dossierFirm.temin_firma_id;
        const linkB = firmB.data.dossierFirm.temin_firma_id;

        // Add bids for both firms
        db.prepare(
            "INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat) VALUES (?, ?, ?, ?)",
        ).run(dosyaId, kalem1Id, linkA, 150);
        db.prepare(
            "INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat) VALUES (?, ?, ?, ?)",
        ).run(dosyaId, kalem2Id, linkA, 12);
        db.prepare(
            "INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat) VALUES (?, ?, ?, ?)",
        ).run(dosyaId, kalem1Id, linkB, 145);
        db.prepare(
            "INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat) VALUES (?, ?, ?, ?)",
        ).run(dosyaId, kalem2Id, linkB, 11.5);

        // Mark Firm A as winner on dossier
        db.prepare("UPDATE DATA_TeminDosyasi SET firma_id = ? WHERE id = ?").run(
            firmA.data.poolFirm.id,
            dosyaId,
        );

        // Remove Firm A from dossier
        const removal = await service.removeDossierFirm(dosyaId, linkA);
        expect(removal.success).toBe(true);
        if (!removal.success) return;

        expect(removal.data.deletedOfferCount).toBe(2);
        expect(removal.data.winnerCleared).toBe(true);
        expect(removal.data.firms).toHaveLength(1);
        expect(removal.data.firms[0].temin_firma_id).toBe(linkB);
        expect(removal.data.firms[0].offer_count).toBe(2);

        // Verify Firm B's offers are 100% preserved in SQLite
        const remainingOffers = db
            .prepare(
                "SELECT temin_firma_id, birim_fiyat FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ? ORDER BY id ASC",
            )
            .all(dosyaId) as Array<{ temin_firma_id: number; birim_fiyat: number }>;
        expect(remainingOffers).toHaveLength(2);
        expect(remainingOffers.every((o) => o.temin_firma_id === linkB)).toBe(true);

        // Verify winner pointer was reset on dossier
        const dosya = db
            .prepare("SELECT firma_id FROM DATA_TeminDosyasi WHERE id = ?")
            .get(dosyaId) as { firma_id: number | null };
        expect(dosya.firma_id).toBeNull();

        // Verify Firm A still exists in TANIM_Firma pool
        const poolList = await service.listPoolFirms();
        expect(poolList.success).toBe(true);
        if (poolList.success) {
            expect(poolList.data.some((p) => p.id === firmA.data.poolFirm.id)).toBe(true);
        }
    });

    it("bulk-invites pool firms without creating duplicate DATA_TeminFirma rows", async () => {
        const p1 = Number(
            db
                .prepare("INSERT INTO TANIM_Firma (firma_kodu, unvan, aktif_mi) VALUES ('0001', 'Havuz 1', 1)")
                .run().lastInsertRowid,
        );
        const p2 = Number(
            db
                .prepare("INSERT INTO TANIM_Firma (firma_kodu, unvan, aktif_mi) VALUES ('0002', 'Havuz 2', 1)")
                .run().lastInsertRowid,
        );

        const res1 = await service.invitePoolFirms(dosyaId, [p1, p2]);
        expect(res1.success).toBe(true);
        if (res1.success) {
            expect(res1.data.added).toHaveLength(2);
            expect(res1.data.firms).toHaveLength(2);
        }

        // Re-inviting p1 skips it cleanly
        const res2 = await service.invitePoolFirms(dosyaId, [p1]);
        expect(res2.success).toBe(true);
        if (res2.success) {
            expect(res2.data.added).toHaveLength(0);
            expect(res2.data.skippedFirmaIds).toEqual([p1]);
            expect(res2.data.firms).toHaveLength(2);
        }
    });
});
