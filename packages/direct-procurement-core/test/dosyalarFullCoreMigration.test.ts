// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import { initializeDatabase } from "../../database/src/index";
import type { SqlExecutor, SqlStatement } from "@worksuite-360/core";
import {
    createDirectProcurementContainer,
    createProcurementIpcClient,
    registerAllProcurementIpcHandlers,
    TOKENS,
    type DirectProcurementFacade,
    type DirectProcurementService,
    type IpcMainLike,
    type IpcRendererLike,
} from "../src";

function createSqliteExecutor(db: Database.Database): SqlExecutor {
    return {
        async query<T = any>(sql: string, params: readonly unknown[] = []): Promise<T[]> {
            return db.prepare(sql).all(...(params as any[])) as T[];
        },
        async execute(sql: string, params: readonly unknown[] = []): Promise<{ changes?: number }> {
            const info = db.prepare(sql).run(...(params as any[]));
            return { changes: Number(info.changes ?? 0) };
        },
        async transaction(statements: readonly SqlStatement[]): Promise<void> {
            const tx = db.transaction((stmts: readonly SqlStatement[]) => {
                for (const s of stmts) {
                    db.prepare(s.sql).run(...((s.params ?? []) as any[]));
                }
            });
            tx(statements);
        },
    };
}

function createInMemoryIpcBridge() {
    const handlers = new Map<string, (event: unknown, ...args: any[]) => Promise<any> | any>();
    const ipcMain: IpcMainLike = {
        handle(channel, listener) {
            handlers.set(channel, listener);
        },
        removeHandler(channel) {
            handlers.delete(channel);
        },
    };
    const ipcRenderer: IpcRendererLike = {
        async invoke(channel, ...args) {
            const handler = handlers.get(channel);
            if (!handler) {
                throw new Error(`No IPC handler registered for channel: ${channel}`);
            }
            return await handler({}, ...args);
        },
    };
    return { ipcMain, ipcRenderer };
}

describe("Dosyalar Step 2: Full Core Migration (Real SQLite + IPC)", () => {
    let db: Database.Database;
    let executor: SqlExecutor;
    let facade: DirectProcurementFacade;
    let service: DirectProcurementService;
    let ipcClient: ReturnType<typeof createProcurementIpcClient>;

    beforeEach(() => {
        db = new Database(":memory:");
        initializeDatabase(db as any, "temin360");
        executor = createSqliteExecutor(db);
        const container = createDirectProcurementContainer(executor, {
            getWorkspaceIdentity: () => "ws#step2",
        });
        facade = container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade);
        service = container.resolve<DirectProcurementService>(TOKENS.DirectProcurementService);

        const { ipcMain, ipcRenderer } = createInMemoryIpcBridge();
        registerAllProcurementIpcHandlers(ipcMain, { service, facade });
        ipcClient = createProcurementIpcClient(ipcRenderer);
    });

    afterEach(() => {
        db.close();
    });

    it("yeni dosya oluşturur ve tüm desteklenen DATA_TeminDosyasi kolonlarını doğru kaydeder", async () => {
        const created = await facade.createFile({
            subject: "Kapsamlı Kırtasiye Alımı",
            procurementType: "mal",
            procurementNumber: "2026/10",
            documentNumber: "EBYS-2026-99",
            openingDate: "2026-03-15",
            budgetYear: 2026,
            budgetType: "genel_butce",
            workDefinition: "Ofis tüketim malzemeleri",
            description: "Birim ihtiyacı için yıllık alım",
            additionalHeaderLine: "DESTEK HİZMETLERİ ŞUBE MÜDÜRLÜĞÜ",
            presentedAuthority: "Harcama Yetkilisi Makamına",
            placeOfNeed: "Merkez Bina",
            eBudget: "EB-01",
            functionalCode: "01.02.03",
            accountingUnit: "MB-01",
            spendingUnit: "HB-01",
            financingCode: "1",
            economicCode: "03.02.01",
            tenderType: "Doğrudan Temin",
            tenderMethod: "22/d",
            contractType: "birim_fiyat",
            hasSubcontractor: true,
            allowsPartialOffers: true,
            investmentProjectNumber: "YP-2026-01",
            projectName: "Kurumsal Yenileme",
            tags: ["#Acil", "#Kırtasiye"],
            hasAdvancePayment: false,
            isMultiYear: true,
            requiresContract: true,
            commissionSeedStatus: 1,
            workDescriptionItems: ["Kalem", "Kağıt"],
            estimatedCost: 42500.5,
            estimatedCostCalculation: "Ortalama",
            estimatedCostIncludesVat: true,
            vatRate: "20",
            calculationBasis: "Teklif Ortalaması",
            commissionOpinion: "Uygun görülmüştür",
            isMedicalDeviceProcurement: false,
            offerDeadline: "2026-03-20",
            deliveryDate: "2026-03-30",
            deliveryDays: 10,
            budgetCode: "BK-2026",
            procurementDate: "2026-03-22",
            notes: "Öncelikli teslim",
            repetitionNumber: 2,
            status: "in_progress",
            ekapNumber: "2026/123456",
            isEkapSent: true,
            orderedDocuments: ["doc1", "doc2"],
            starredDocuments: ["doc1"],
            skippedDocuments: ["doc3"],
            source: "yeni",
            transferGroupId: "grp-1",
            sourceRecordId: "src-99",
            isLocked: true,
            lockReason: "ekap_gonderildi",
        });

        expect(created.success).toBe(true);
        if (!created.success) return;

        const row = db
            .prepare("SELECT * FROM DATA_TeminDosyasi WHERE id = ?")
            .get(created.data.id) as Record<string, any>;

        expect(row.konu).toBe("Kapsamlı Kırtasiye Alımı");
        expect(row.temin_no).toBe("2026/10");
        expect(row.evrak_sayisi).toBe("EBYS-2026-99");
        expect(row.dosya_acilis_tarihi).toBe("2026-03-15");
        expect(row.isin_tanimi).toBe("Ofis tüketim malzemeleri");
        expect(row.isin_aciklamasi).toBe("Birim ihtiyacı için yıllık alım");
        expect(row.antet_ek_satir).toBe("DESTEK HİZMETLERİ ŞUBE MÜDÜRLÜĞÜ");
        expect(row.sunulacak_makam).toBe("Harcama Yetkilisi Makamına");
        expect(row.ihtiyac_yeri).toBe("Merkez Bina");
        expect(row.e_butce).toBe("EB-01");
        expect(row.fonksiyonel_kod).toBe("01.02.03");
        expect(row.muhasebe_birimi).toBe("MB-01");
        expect(row.harcama_birimi).toBe("HB-01");
        expect(row.finansman_kodu).toBe("1");
        expect(row.ekonomik_kod).toBe("03.02.01");
        expect(row.ihale_sekli).toBe("22/d");
        expect(row.alt_yuklenici_olacak_mi).toBe(1);
        expect(row.kismi_teklif_verilecek_mi).toBe(1);
        expect(row.yatirim_proje_no).toBe("YP-2026-01");
        expect(row.proje_adi).toBe("Kurumsal Yenileme");
        expect(row.tags).toBe(JSON.stringify(["#Acil", "#Kırtasiye"]));
        expect(row.avans_verilecek_mi).toBe(0);
        expect(row.yillara_yaygin).toBe(1);
        expect(row.sozlesme_yapilacak_mi).toBe(1);
        expect(row.komisyon_seed_edildi).toBe(1);
        expect(row.isin_aciklama_maddeleri).toBe(JSON.stringify(["Kalem", "Kağıt"]));
        expect(row.yaklasik_maliyet).toBe(42500.5);
        expect(row.yaklasik_maliyet_hesaplamasi).toBe("Ortalama");
        expect(row.yaklasik_maliyet_kdv_dahil_mi).toBe(1);
        expect(row.kdv).toBe("20");
        expect(row.hesaplama_esasi).toBe("Teklif Ortalaması");
        expect(row.komisyon_takdiri).toBe("Uygun görülmüştür");
        expect(row.tibbi_cihaz_alimi_mi).toBe(0);
        expect(row.son_teklif_verme_tarihi).toBe("2026-03-20");
        expect(row.teslim_tarihi).toBe("2026-03-30");
        expect(row.teslim_gun).toBe(10);
        expect(row.butce_kodu).toBe("BK-2026");
        expect(row.temin_tarihi).toBe("2026-03-22");
        expect(row.notlar).toBe("Öncelikli teslim");
        expect(row.tekrar_no).toBe(2);
        expect(row.ekap_no).toBe("2026/123456");
        expect(row.is_ekap_sent).toBe(1);
        expect(row.ordered_docs).toBe(JSON.stringify(["doc1", "doc2"]));
        expect(row.starred_docs).toBe(JSON.stringify(["doc1"]));
        expect(row.skipped_docs).toBe(JSON.stringify(["doc3"]));
        expect(row.aktarim_grubu_id).toBe("grp-1");
        expect(row.kaynak_kayit_id).toBe("src-99");
        expect(row.is_locked).toBe(1);
        expect(row.lock_reason).toBe("ekap_gonderildi");
    });

    it("kısmi güncelleme diğer alanları korur ve açık null değeri DB'ye NULL yazar", async () => {
        const created = await facade.createFile({
            subject: "İlk Konu",
            procurementType: "mal",
            procurementNumber: "2026/20",
            description: "İlk Açıklama",
            ekapNumber: "2026/EKAP-1",
            isEkapSent: true,
            estimatedCost: 1500,
            vatRate: "10",
            notes: "Önemli not",
            lockReason: "manuel_kilit",
            isLocked: false,
        });
        expect(created.success).toBe(true);
        if (!created.success) return;

        // Kısmi güncelleme: yalnızca maliyet ve status değişir
        const partial = await facade.updateFile(created.data.id, {
            estimatedCost: 2200,
            status: "completed",
        });
        expect(partial.success).toBe(true);
        if (!partial.success) return;

        let row = db
            .prepare("SELECT * FROM DATA_TeminDosyasi WHERE id = ?")
            .get(created.data.id) as Record<string, any>;
        expect(row.yaklasik_maliyet).toBe(2200);
        expect(row.status).toBe("completed");
        expect(row.isin_aciklamasi).toBe("İlk Açıklama");
        expect(row.notlar).toBe("Önemli not");
        expect(row.ekap_no).toBe("2026/EKAP-1");

        // Açık null değerleri temizlemeli, undefined değerlere dokunmamalı
        const cleared = await facade.updateFile(created.data.id, {
            ekapNumber: null,
            isEkapSent: false,
            description: null,
            lockReason: null,
            isLocked: false,
            notes: undefined,
        });
        expect(cleared.success).toBe(true);

        row = db
            .prepare("SELECT * FROM DATA_TeminDosyasi WHERE id = ?")
            .get(created.data.id) as Record<string, any>;
        expect(row.ekap_no).toBeNull();
        expect(row.is_ekap_sent).toBe(0);
        expect(row.isin_aciklamasi).toBeNull();
        expect(row.lock_reason).toBeNull();
        expect(row.is_locked).toBe(0);
        expect(row.notlar).toBe("Önemli not");
    });

    it("dosya numarası çakışmasını çözer ve eşzamanlı oluşturmada farklı numaralar üretir", async () => {
        const first = await facade.createFile({
            subject: "Dosya 1",
            procurementType: "mal",
            procurementNumber: "2026/1",
            budgetYear: 2026,
            resolveNumberCollision: true,
        });
        expect(first.success).toBe(true);
        if (!first.success) return;
        expect(first.data.procurementNumber).toBe("2026/1");

        // Aynı numarayla (prefix'li ve prefix'siz) eşzamanlı oluşturma
        const [second, third] = await Promise.all([
            facade.createFile({
                subject: "Dosya 2",
                procurementType: "mal",
                procurementNumber: "2026/1",
                budgetYear: 2026,
                resolveNumberCollision: true,
            }),
            facade.createFile({
                subject: "Dosya 3",
                procurementType: "mal",
                procurementNumber: "1",
                budgetYear: 2026,
                resolveNumberCollision: true,
            }),
        ]);

        expect(second.success).toBe(true);
        expect(third.success).toBe(true);
        if (!second.success || !third.success) return;

        const numbers = [
            first.data.procurementNumber,
            second.data.procurementNumber,
            third.data.procurementNumber,
        ];
        expect(new Set(numbers).size).toBe(3);
        expect(numbers).toContain("2026/2");
        expect(numbers).toContain("2026/3");
    });

    it("olmayan dosya güncellemesi NOT_FOUND ve geçersiz DTO doğrulaması VALIDATION_ERROR döner", async () => {
        const notFound = await facade.updateFile(999999, { subject: "Olmayan" });
        expect(notFound.success).toBe(false);
        if (!notFound.success) {
            expect(notFound.error.code).toBe("NOT_FOUND");
        }

        const emptySubject = await facade.createFile({
            subject: "   ",
            procurementType: "mal",
        });
        expect(emptySubject.success).toBe(false);
        if (!emptySubject.success) {
            expect(emptySubject.error.code).toBe("VALIDATION_ERROR");
        }

        const negCost = await facade.createFile({
            subject: "Negatif Tutar",
            procurementType: "mal",
            estimatedCost: -10,
        });
        expect(negCost.success).toBe(false);
        if (!negCost.success) {
            expect(negCost.error.code).toBe("VALIDATION_ERROR");
        }

        const badId = await facade.updateFile(0, { subject: "Geçersiz ID" });
        expect(badId.success).toBe(false);
        if (!badId.success) {
            expect(badId.error.code).toBe("VALIDATION_ERROR");
        }
    });

    it("repository SQL hatalarını failure olarak döner ve transaction rollback uygular", async () => {
        const failingExecutor: SqlExecutor = {
            async query() {
                throw new Error("SIMULATED_QUERY_FAILURE");
            },
            async execute() {
                throw new Error("SIMULATED_EXECUTE_FAILURE");
            },
            async transaction() {
                throw new Error("SIMULATED_TX_FAILURE");
            },
        };
        const failContainer = createDirectProcurementContainer(failingExecutor);
        const failFacade = failContainer.resolve<DirectProcurementFacade>(
            TOKENS.DirectProcurementFacade,
        );

        const failCreate = await failFacade.createFile({
            subject: "Hata Testi",
            procurementType: "mal",
            resolveNumberCollision: false,
        });
        expect(failCreate.success).toBe(false);
        if (!failCreate.success) {
            expect(failCreate.error.code).toBe("DB_INSERT_ERROR");
        }

        // Gerçek SQLite üzerinde transaction rollback doğrulaması
        await expect(
            executor.transaction!([
                {
                    sql: "INSERT INTO DATA_TeminDosyasi (konu, tur, status, is_deleted) VALUES (?, 'mal', 'draft', 0)",
                    params: ["Rollback Öncesi Kayıt"],
                },
                {
                    sql: "INSERT INTO OLMAYAN_TABLO (id) VALUES (1)",
                    params: [],
                },
            ]),
        ).rejects.toThrow();

        const countRow = db
            .prepare("SELECT COUNT(*) as cnt FROM DATA_TeminDosyasi WHERE konu = ?")
            .get("Rollback Öncesi Kayıt") as { cnt: number };
        expect(countRow.cnt).toBe(0);
    });

    it("IPC üzerinden create/list/update/delete/hardDelete/bulk işlemlerini ve JOIN regresyonunu çalıştırır", async () => {
        db.prepare(
            "INSERT INTO TANIM_Birim (id, ad, birim_adi) VALUES (1, 'Destek Hizmetleri', 'Destek Hizmetleri')",
        ).run();
        db.prepare(
            "INSERT INTO TANIM_Proje (id, proje_kodu, proje_adi, renk) VALUES (1, 'PRJ-1', 'Modernizasyon', '#2563eb')",
        ).run();
        db.prepare("INSERT INTO TANIM_Personel (id, ad_soyad) VALUES (10, 'Ali Yılmaz')").run();
        db.prepare("INSERT INTO TANIM_Personel (id, ad_soyad) VALUES (11, 'Ayşe Demir')").run();

        const c1 = await ipcClient.createFile({
            subject: "IPC Dosya A",
            procurementType: "mal",
            procurementNumber: "2026/100",
            budgetYear: 2026,
            unitId: 1,
            projectId: 1,
            contactPersonId: 10,
            approvingPersonnelId: 11,
            estimatedCost: 5000,
        });
        expect(c1.success).toBe(true);
        if (!c1.success) return;

        const c2 = await ipcClient.createFile({
            subject: "IPC Dosya B",
            procurementType: "hizmet",
            procurementNumber: "2026/101",
            budgetYear: 2026,
            estimatedCost: 3000,
        });
        expect(c2.success).toBe(true);
        if (!c2.success) return;

        // Varsayılan liste + includeDeleted regresyonu ve JOIN doğrulaması
        const listRes = await ipcClient.listFiles({ includeDeleted: true });
        expect(listRes.success).toBe(true);
        if (!listRes.success) return;
        const foundA = listRes.data.find((f) => f.id === c1.data.id);
        expect(foundA).toBeDefined();
        expect(foundA?.unitName).toBe("Destek Hizmetleri");
        expect(foundA?.projectCode).toBe("PRJ-1");
        expect(foundA?.projectName).toBe("Modernizasyon");
        expect(foundA?.projectColor).toBe("#2563eb");
        expect(foundA?.contactPersonName).toBe("Ali Yılmaz");
        expect(foundA?.approvingPersonnelName).toBe("Ayşe Demir");

        // IPC hata senaryosu
        const badIpc = await ipcClient.createFile({
            subject: "",
            procurementType: "mal",
        });
        expect(badIpc.success).toBe(false);
        if (!badIpc.success) {
            expect(badIpc.error.code).toBe("VALIDATION_ERROR");
        }

        // Soft delete + includeDeleted görünürlüğü
        const delRes = await ipcClient.deleteFile(c2.data.id);
        expect(delRes.success).toBe(true);

        const activeOnly = await ipcClient.listFiles({ includeDeleted: false });
        expect(activeOnly.success).toBe(true);
        if (activeOnly.success) {
            expect(activeOnly.data.some((f) => f.id === c2.data.id)).toBe(false);
        }

        const withDeleted = await ipcClient.listFiles({ includeDeleted: true });
        expect(withDeleted.success).toBe(true);
        if (withDeleted.success) {
            const deletedItem = withDeleted.data.find((f) => f.id === c2.data.id);
            expect(deletedItem?.isDeleted).toBe(true);
        }

        // Bulk hard delete
        const bulkDel = await ipcClient.bulkHardDeleteFiles([c1.data.id, c2.data.id]);
        expect(bulkDel.success).toBe(true);

        const remaining = await ipcClient.listFiles({ includeDeleted: true });
        expect(remaining.success).toBe(true);
        if (remaining.success) {
            expect(remaining.data.length).toBe(0);
        }
    });
});
