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
    type IProcurementFileRepository,
} from "../src";

function createCountingExecutor(getDb: () => Database.Database) {
    let queryCount = 0;
    const executor: SqlExecutor = {
        async query<T = any>(sql: string, params: readonly unknown[] = []): Promise<T[]> {
            queryCount += 1;
            return getDb().prepare(sql).all(...(params as any[])) as T[];
        },
        async execute(sql: string, params: readonly unknown[] = []): Promise<{ changes?: number }> {
            queryCount += 1;
            const info = getDb().prepare(sql).run(...(params as any[]));
            return { changes: Number(info.changes ?? 0) };
        },
        async transaction(statements: readonly SqlStatement[]): Promise<void> {
            const db = getDb();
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

describe("P2.2-C Real SQLite (initializeDatabase): Dosya Repository, Komisyon, Cache & Workspace İzolasyonu", () => {
    let dbA: Database.Database;
    let dbB: Database.Database;
    let activeDb: Database.Database;
    let activeWorkspaceId: string;
    let counter: ReturnType<typeof createCountingExecutor>;
    let facade: DirectProcurementFacade;
    let contextService: DocumentContextService;
    let fileRepo: IProcurementFileRepository;

    beforeEach(() => {
        dbA = new Database(":memory:");
        dbB = new Database(":memory:");
        initializeDatabase(dbA as any, "temin360");
        initializeDatabase(dbB as any, "temin360");
        activeDb = dbA;
        activeWorkspaceId = "ws#A";

        counter = createCountingExecutor(() => activeDb);
        const container = createDirectProcurementContainer(counter.executor, {
            getWorkspaceIdentity: () => activeWorkspaceId,
        });
        facade = container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade);
        contextService = container.resolve<DocumentContextService>(TOKENS.DocumentContextService);
        fileRepo = container.resolve<IProcurementFileRepository>(TOKENS.ProcurementFileRepository);

        // Workspace A seed
        dbA.prepare(
            `UPDATE TANIM_Kurum
             SET kurum_adi = 'Test Belediye Başkanlığı',
                 kurum_anteti = '["T.C.","TEST BELEDİYE BAŞKANLIĞI"]',
                 il = 'Ankara', ilce = 'Çankaya', detsis_kodu = '96904102'
             WHERE id = 1`,
        ).run();
        dbA.prepare(
            `INSERT INTO TANIM_Birim (id, ad, birim_adi, antet_ek_satir, sunum_makami, aktif_mi)
             VALUES (1, 'Fen İşleri Müdürlüğü', 'Fen İşleri Müdürlüğü', 'Fen İşleri Müdürlüğü', 'BAŞKANLIK MAKAMINA', 1)`,
        ).run();
        dbA.prepare(
            `INSERT INTO TANIM_Personel (id, ad_soyad, unvan, birim, birim_id, aktif_mi)
             VALUES (1, 'Mehmet Demir', 'İnşaat Mühendisi', 'Fen İşleri Müdürlüğü', 1, 1),
                    (2, 'Ayşe Kaya', 'Tekniker', 'Fen İşleri Müdürlüğü', 1, 1),
                    (3, 'Ali Yılmaz', 'Şube Müdürü', 'Fen İşleri Müdürlüğü', 1, 1)`,
        ).run();
        dbA.prepare(
            `INSERT OR IGNORE INTO TANIM_Komisyon (id, ad)
             VALUES (101, 'Piyasa Fiyat Araştırma Komisyonu'),
                    (102, 'Yaklaşık Maliyet Komisyonu'),
                    (103, 'Muayene ve Kabul Komisyonu')`,
        ).run();

        // Workspace B seed (farklı kurum)
        dbB.prepare(
            `UPDATE TANIM_Kurum
             SET kurum_adi = 'İkinci Kurum Müdürlüğü',
                 kurum_anteti = '["T.C.","İKİNCİ KURUM MÜDÜRLÜĞÜ"]'
             WHERE id = 1`,
        ).run();
    });

    afterEach(() => {
        dbA.close();
        dbB.close();
    });

    it("Dosya CRUD + findByNumber/findByYear/findActiveFiles kanonik alanları (sunulacak_makam, is_locked, lock_reason, description) eksiksiz döner", async () => {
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

        const updated = await facade.updateFile(id, {
            subject: "İş İstasyonu Bilgisayar Alımı",
            description: "32GB RAM, 1TB NVMe teknik şartnameli",
            estimatedCost: 145000,
            presentedAuthority: "BELEDİYE BAŞKANLIĞINA",
        });
        expect(updated.success).toBe(true);

        const byNumber = await fileRepo.findByNumber("2026/10");
        expect(byNumber).not.toBeNull();
        expect(byNumber?.presentedAuthority).toBe("BELEDİYE BAŞKANLIĞINA");
        expect(byNumber?.description).toBe("32GB RAM, 1TB NVMe teknik şartnameli");
        expect(byNumber?.isLocked).toBe(false);

        const byYear = await fileRepo.findByYear(2026);
        expect(byYear).toHaveLength(1);
        expect(byYear[0].presentedAuthority).toBe("BELEDİYE BAŞKANLIĞINA");

        const active = await fileRepo.findActiveFiles();
        expect(active).toHaveLength(1);
        expect(active[0].presentedAuthority).toBe("BELEDİYE BAŞKANLIĞINA");

        // Kilitle ve lock alanlarının findByNumber ile okunduğunu doğrula
        await facade.completeAndLockFile(id, "Mevzuat denetimi tamamlandı");
        const lockedFound = await fileRepo.findByNumber("2026/10");
        expect(lockedFound?.isLocked).toBe(true);
        expect(lockedFound?.lockReason).toBe("Mevzuat denetimi tamamlandı");
    });

    it("Gerçek DATA_TeminKomisyon şemasıyla Fiyat Araştırma, Yaklaşık Maliyet ve Muayene Kabul komisyonlarını eksiksiz yükler", async () => {
        const d1Res = await facade.createFile({
            subject: "Komisyonlu Alım Dosyası",
            procurementType: "mal",
            procurementNumber: "2026/1",
            budgetYear: 2026,
            unitId: 1,
            unitName: "Fen İşleri Müdürlüğü",
        });
        expect(d1Res.success).toBe(true);
        if (!d1Res.success) return;
        const d1Id = d1Res.data.id;

        // Fiziksel DATA_TeminKomisyon kolonlarıyla (gorev, rol, komisyon_turu, belgede_goster) kayıt ekle
        dbA.prepare(
            `INSERT INTO DATA_TeminKomisyon (temin_dosya_id, komisyon_id, personel_id, ad_soyad, unvan, gorev, rol, komisyon_turu, belgede_goster)
             VALUES (?, 101, 1, 'Mehmet Demir', 'İnşaat Mühendisi', 'Başkan', 'Asil', 'Piyasa Fiyat Araştırma Komisyonu', 1),
                    (?, 102, 2, 'Ayşe Kaya', 'Tekniker', 'Üye', 'Asil', 'Yaklaşık Maliyet Komisyonu', 1),
                    (?, 103, 3, 'Ali Yılmaz', 'Şube Müdürü', 'Başkan', 'Asil', 'Muayene ve Kabul Komisyonu', 1),
                    (?, 101, 2, 'Gizli Üye', 'Memur', 'Üye', 'Yedek', 'Piyasa Fiyat Araştırma Komisyonu', 0)`,
        ).run(d1Id, d1Id, d1Id, d1Id);

        const ctxRes = await facade.getDocumentContext(d1Id);
        expect(ctxRes.success).toBe(true);
        if (!ctxRes.success) return;
        const ctx = ctxRes.data;

        expect(ctx.commissions.all).toHaveLength(3);
        expect(ctx.commissions.fiyatArastirma).toHaveLength(1);
        expect(ctx.commissions.fiyatArastirma[0].adSoyad).toBe("Mehmet Demir");
        expect(ctx.commissions.fiyatArastirma[0].gorevi).toBe("Başkan");
        expect(ctx.commissions.yaklasikMaliyet).toHaveLength(1);
        expect(ctx.commissions.yaklasikMaliyet[0].adSoyad).toBe("Ayşe Kaya");
        expect(ctx.commissions.muayeneKabul).toHaveLength(1);
        expect(ctx.commissions.muayeneKabul[0].adSoyad).toBe("Ali Yılmaz");
        // TANIM_Kurum.kurum_anteti JSON okunmuş olmalı
        expect(ctx.templateBaseData.antetSatirlari).toEqual(["T.C.", "TEST BELEDİYE BAŞKANLIĞI"]);
    });

    it("Kalem/firma mutasyonlarında cache invalidation çalışır, başarısız mutasyon cache'i silmez, workspace değişiminde çapraz sızıntı olmaz", async () => {
        const dRes = await facade.createFile({
            subject: "Workspace A Dosyası",
            procurementType: "mal",
            budgetYear: 2026,
        });
        expect(dRes.success).toBe(true);
        if (!dRes.success) return;
        const dossierId = dRes.data.id;

        // 1. Cache ısıt
        const c1 = await contextService.getDocumentContext(dossierId);
        expect(c1.success).toBe(true);
        counter.resetQueryCount();
        const c2 = await contextService.getDocumentContext(dossierId);
        expect(c2.success).toBe(true);
        expect(counter.getQueryCount()).toBe(0);

        // 2. Başarısız mutasyon cache'i bozmamalı
        const badUpdate = await facade.updateFile(999999, { subject: "Yok" });
        expect(badUpdate.success).toBe(false);
        counter.resetQueryCount();
        await contextService.getDocumentContext(dossierId);
        expect(counter.getQueryCount()).toBe(0);

        // 3. Başarılı kalem ekleme cache'i geçersiz kılmalı
        const insItem = await facade.insertDossierItem({
            dosyaId: dossierId,
            kalemAdi: "Yeni Kalem",
            tipi: "Mal",
            birim: "Adet",
            miktar: 5,
            kdvOrani: 20,
            autoAddToLibrary: false,
        });
        expect(insItem.success).toBe(true);
        counter.resetQueryCount();
        const afterItem = await contextService.getDocumentContext(dossierId);
        expect(afterItem.success).toBe(true);
        expect(counter.getQueryCount()).toBeGreaterThan(0);
        if (afterItem.success) {
            expect(afterItem.data.items).toHaveLength(1);
        }

        // 4. Başarılı firma daveti cache'i geçersiz kılmalı
        const firmRes = await facade.createAndInviteFirm(dossierId, {
            unvan: "Yeni İstekli A.Ş.",
            vergi_no: "1234567890",
        });
        expect(firmRes.success).toBe(true);
        counter.resetQueryCount();
        const afterFirm = await contextService.getDocumentContext(dossierId);
        expect(afterFirm.success).toBe(true);
        expect(counter.getQueryCount()).toBeGreaterThan(0);
        if (afterFirm.success) {
            expect(afterFirm.data.firms).toHaveLength(1);
        }

        // 5. Workspace B'ye geç (AYNI dossierId = 1 ile farklı .temin veritabanı!)
        activeDb = dbB;
        activeWorkspaceId = "ws#B";
        const dBRes = await facade.createFile({
            subject: "Workspace B Farklı Dosyası",
            procurementType: "hizmet",
            budgetYear: 2026,
        });
        expect(dBRes.success).toBe(true);
        if (!dBRes.success) return;
        expect(dBRes.data.id).toBe(dossierId); // Aynı ID = 1!

        const ctxB = await contextService.getDocumentContext(dossierId);
        expect(ctxB.success).toBe(true);
        if (ctxB.success) {
            expect(ctxB.data.file.subject).toBe("Workspace B Farklı Dosyası");
            expect(ctxB.data.institution.kurumAdi).toBe("İkinci Kurum Müdürlüğü");
            expect(ctxB.data.items).toHaveLength(0);
            expect(ctxB.data.firms).toHaveLength(0);
        }
    });

    it("Negatif transaction hatasında rollback gerçekleşir ve kısmi veri kalmaz", async () => {
        const dRes = await facade.createFile({
            subject: "Rollback Test Dosyası",
            procurementType: "mal",
            budgetYear: 2026,
        });
        expect(dRes.success).toBe(true);
        if (!dRes.success) return;
        const dossierId = dRes.data.id;

        await expect(
            counter.executor.transaction([
                {
                    sql: `INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, tipi, birim, miktar, kdv_orani)
                          VALUES (?, 'Geri Alınacak Kalem', 'Mal', 'Adet', 1, 20)`,
                    params: [dossierId],
                },
                {
                    sql: `INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi) VALUES (?, NULL)`, // NOT NULL ihlali
                    params: [dossierId],
                },
            ]),
        ).rejects.toThrow();

        const rows = dbA
            .prepare(`SELECT * FROM DATA_TeminKalem WHERE temin_dosya_id = ?`)
            .all(dossierId);
        expect(rows).toHaveLength(0);
    });
});
