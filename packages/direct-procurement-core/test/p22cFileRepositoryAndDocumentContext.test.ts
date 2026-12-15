// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import { initializeDatabase } from "../../database/src/index";
import type { SqlExecutor, SqlStatement } from "@worksuite-360/core";
import {
    createDirectProcurementContainer,
    TOKENS,
    type DirectProcurementFacade,
    type DocumentContextService,
} from "../src";

function createCountingExecutor(db: Database.Database) {
    let queryCount = 0;
    const executor: SqlExecutor = {
        async query<T = any>(sql: string, params: readonly unknown[] = []): Promise<T[]> {
            queryCount += 1;
            return db.prepare(sql).all(...(params as any[])) as T[];
        },
        async execute(sql: string, params: readonly unknown[] = []): Promise<{ changes?: number }> {
            queryCount += 1;
            const info = db.prepare(sql).run(...(params as any[]));
            return { changes: Number(info.changes ?? 0) };
        },
        async transaction(statements: readonly SqlStatement[]): Promise<void> {
            const tx = db.transaction((stmts: readonly SqlStatement[]) => {
                for (const s of stmts) {
                    queryCount += 1;
                    db.prepare(s.sql).run(...((s.params ?? []) as any[]));
                }
            });
            tx(statements);
        },
    };
    return {
        executor,
        getQueryCount: () => queryCount,
        resetQueryCount: () => {
            queryCount = 0;
        },
    };
}

describe("P2.2-C Real SQLite (initializeDatabase): Dosya Repository & DocumentContextService", () => {
    let db: Database.Database;
    let counter: ReturnType<typeof createCountingExecutor>;
    let facade: DirectProcurementFacade;
    let contextService: DocumentContextService;

    beforeEach(() => {
        db = new Database(":memory:");
        initializeDatabase(db as any, "temin360");
        counter = createCountingExecutor(db);
        const container = createDirectProcurementContainer(counter.executor);
        facade = container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade);
        contextService = container.resolve<DocumentContextService>(TOKENS.DocumentContextService);

        // Kurum & Birim & Personel seed
        db.prepare(
            `INSERT INTO TANIM_Kurum (kurum_adi, il, ilce, detsis_kodu) VALUES ('Test Belediye Başkanlığı', 'Ankara', 'Çankaya', '96904102')`,
        ).run();
        db.prepare(
            `INSERT INTO TANIM_Birim (id, ad, birim_adi, antet_ek_satir, sunum_makami, aktif_mi)
             VALUES (1, 'Fen İşleri Müdürlüğü', 'Fen İşleri Müdürlüğü', 'Fen İşleri Müdürlüğü', 'BAŞKANLIK MAKAMINA', 1)`,
        ).run();
        db.prepare(
            `INSERT INTO TANIM_Personel (id, ad_soyad, unvan, birim, birim_id, aktif_mi)
             VALUES (1, 'Mehmet Demir', 'Mühendis', 'Fen İşleri Müdürlüğü', 1, 1),
                    (2, 'Ayşe Kaya', 'Tekniker', 'Fen İşleri Müdürlüğü', 1, 1)`,
        ).run();
    });

    afterEach(() => {
        db.close();
    });

    it("Dosya CRUD (create, getById, open, update, list, invalid/not-found) gerçek şemada çalışır", async () => {
        // Create
        const created = await facade.createFile({
            subject: "Masaüstü Bilgisayar Alımı",
            procurementType: "mal",
            procurementNumber: "2026/10",
            documentNumber: "96904102-934.02-0010",
            budgetYear: 2026,
            unitId: 1,
            unitName: "Fen İşleri Müdürlüğü",
            estimatedCost: 120000,
        });
        expect(created.success).toBe(true);
        if (!created.success) return;
        const id = created.data.id;
        expect(id).toBeGreaterThan(0);
        expect(created.data.subject).toBe("Masaüstü Bilgisayar Alımı");

        // Open
        const opened = await facade.openFileById(id);
        expect(opened.success).toBe(true);
        if (opened.success) {
            expect(opened.data.file.id).toBe(id);
            expect(opened.data.detail.subject).toBe("Masaüstü Bilgisayar Alımı");
        }

        // Update
        const updated = await facade.updateFile(id, {
            subject: "İş İstasyonu Bilgisayar Alımı",
            estimatedCost: 145000,
            presentedAuthority: "BELEDİYE BAŞKANLIĞINA",
        });
        expect(updated.success).toBe(true);
        if (updated.success) {
            expect(updated.data.subject).toBe("İş İstasyonu Bilgisayar Alımı");
            expect(updated.data.estimatedCost).toBe(145000);
        }

        // List with filter
        const byNumber = await facade.listFiles({ procurementNumber: "2026/10" });
        expect(byNumber.success).toBe(true);
        if (byNumber.success) {
            expect(byNumber.data).toHaveLength(1);
            expect(byNumber.data[0].id).toBe(id);
        }

        // Non-existent & invalid IDs
        const notFound = await facade.openFileById(999999);
        expect(notFound.success).toBe(false);
        const invalid = await facade.openFileById(0);
        expect(invalid.success).toBe(false);
    });

    it("DocumentContext tüm ilişkili verileri yükler, dosya izolasyonunu korur ve eksik veride hata vermez", async () => {
        const d1Res = await facade.createFile({
            subject: "Dosya 1 — Kırtasiye Alımı",
            procurementType: "mal",
            procurementNumber: "2026/1",
            budgetYear: 2026,
            unitId: 1,
            unitName: "Fen İşleri Müdürlüğü",
        });
        const d2Res = await facade.createFile({
            subject: "Dosya 2 — Boş Dosya",
            procurementType: "hizmet",
            procurementNumber: "2026/2",
            budgetYear: 2026,
        });
        expect(d1Res.success && d2Res.success).toBe(true);
        if (!d1Res.success || !d2Res.success) return;
        const d1Id = d1Res.data.id;
        const d2Id = d2Res.data.id;

        // Dosya 1 için kalem, firma, teklif ve komisyon ekle
        const k1 = db
            .prepare(
                `INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani)
                 VALUES (?, 1, 'A4 Kağıt', 'Mal', 'Paket', 100, 20)`,
            )
            .run(d1Id).lastInsertRowid;

        const f1Pool = db
            .prepare(`INSERT INTO TANIM_Firma (firma_tipi, unvan, vergi_no, aktif_mi) VALUES ('TUZEL', 'Alfa Kırtasiye A.Ş.', '1111111111', 1)`)
            .run().lastInsertRowid;
        const f2Pool = db
            .prepare(`INSERT INTO TANIM_Firma (firma_tipi, unvan, vergi_no, aktif_mi) VALUES ('TUZEL', 'Beta Ofis Ltd.', '2222222222', 1)`)
            .run().lastInsertRowid;

        const tf1 = db
            .prepare(
                `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
                 VALUES (?, ?, 'Alfa Kırtasiye A.Ş.', 'Kazandı', 1500000, 1)`,
            )
            .run(d1Id, f1Pool).lastInsertRowid;
        const tf2 = db
            .prepare(
                `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, teklif_toplami_kurus, aktif_mi)
                 VALUES (?, ?, 'Beta Ofis Ltd.', 'Teklif Verdi', 1700000, 1)`,
            )
            .run(d1Id, f2Pool).lastInsertRowid;

        db.prepare(
            `INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat)
             VALUES (?, ?, ?, 150), (?, ?, ?, 170)`,
        ).run(d1Id, k1, tf1, d1Id, k1, tf2);

        const ctx1Res = await facade.getDocumentContext(d1Id);
        expect(ctx1Res.success).toBe(true);
        if (!ctx1Res.success) return;
        const ctx1 = ctx1Res.data;

        expect(ctx1.dossierId).toBe(d1Id);
        expect(ctx1.institution.kurumAdi).toBe("Test Belediye Başkanlığı");
        expect(ctx1.unit?.ad).toBe("Fen İşleri Müdürlüğü");
        expect(ctx1.items).toHaveLength(1);
        expect(ctx1.items[0].enDusukFiyat).toBe(150);
        expect(ctx1.items[0].ortalamaFiyat).toBe(160);
        expect(ctx1.items[0].enUygunFirmaAdi).toBe("Alfa Kırtasiye A.Ş.");
        expect(ctx1.firms).toHaveLength(2);
        expect(ctx1.pricing.kazananFirmaAdi).toBe("Alfa Kırtasiye A.Ş.");
        expect(ctx1.pricing.enUygunTeklifToplami).toBe(15000);
        expect(ctx1.pricing.yaklasikMaliyet).toBe(16000);

        // Dosya 2 izolasyon + eksik ilişkili veri testi
        const ctx2Res = await facade.getDocumentContext(d2Id);
        expect(ctx2Res.success).toBe(true);
        if (!ctx2Res.success) return;
        expect(ctx2Res.data.dossierId).toBe(d2Id);
        expect(ctx2Res.data.items).toHaveLength(0);
        expect(ctx2Res.data.firms).toHaveLength(0);
        expect(ctx2Res.data.bids).toHaveLength(0);
        expect(ctx2Res.data.pricing.kazananFirmaAdi).toBeNull();
    });

    it("N+1 sorgu üretmez (15 kalem x 3 firma sabit toplu sorgu sayısı) ve dosya bazlı önbellek invalidation çalışır", async () => {
        const dRes = await facade.createFile({
            subject: "Toplu Kalem Performans Testi",
            procurementType: "mal",
            budgetYear: 2026,
        });
        expect(dRes.success).toBe(true);
        if (!dRes.success) return;
        const dossierId = dRes.data.id;

        const firmIds: number[] = [];
        for (let f = 1; f <= 3; f++) {
            const pId = db
                .prepare(`INSERT INTO TANIM_Firma (firma_tipi, unvan, vergi_no, aktif_mi) VALUES ('TUZEL', ?, ?, 1)`)
                .run(`Firma ${f}`, `100000000${f}`).lastInsertRowid;
            const tfId = db
                .prepare(
                    `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_durumu, aktif_mi)
                     VALUES (?, ?, ?, 'Teklif Verdi', 1)`,
                )
                .run(dossierId, pId, `Firma ${f}`).lastInsertRowid;
            firmIds.push(Number(tfId));
        }

        for (let i = 1; i <= 15; i++) {
            const kId = db
                .prepare(
                    `INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, tipi, birim, miktar, kdv_orani)
                     VALUES (?, ?, ?, 'Mal', 'Adet', 2, 20)`,
                )
                .run(dossierId, i, `Kalem ${i}`).lastInsertRowid;
            for (let fIdx = 0; fIdx < firmIds.length; fIdx++) {
                db.prepare(
                    `INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat)
                     VALUES (?, ?, ?, ?)`,
                ).run(dossierId, kId, firmIds[fIdx], 100 + fIdx * 10);
            }
        }

        counter.resetQueryCount();
        const first = await contextService.getDocumentContext(dossierId);
        const firstQueries = counter.getQueryCount();
        expect(first.success).toBe(true);
        if (first.success) {
            expect(first.data.items).toHaveLength(15);
            expect(first.data.bids).toHaveLength(45);
        }
        // 15 kalem x 3 firma = 45 teklif olmasına rağmen toplam SQL sorgusu sabit (<= 14, N+1 yok!)
        expect(firstQueries).toBeLessThanOrEqual(14);

        // İkinci çağrı önbellekten 0 SQL sorgusu ile dönmeli
        counter.resetQueryCount();
        const second = await contextService.getDocumentContext(dossierId);
        expect(second.success).toBe(true);
        expect(counter.getQueryCount()).toBe(0);

        // Dosya güncellendiğinde önbellek otomatik geçersiz kılınmalı
        await facade.updateFile(dossierId, { subject: "Güncellenmiş Konu" });
        counter.resetQueryCount();
        const afterUpdate = await contextService.getDocumentContext(dossierId);
        expect(afterUpdate.success).toBe(true);
        if (afterUpdate.success) {
            expect(afterUpdate.data.file.subject).toBe("Güncellenmiş Konu");
        }
        expect(counter.getQueryCount()).toBeGreaterThan(0);
    });
});
