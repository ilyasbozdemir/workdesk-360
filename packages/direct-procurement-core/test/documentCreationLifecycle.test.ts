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
    type DocumentInstanceService,
} from "../src";

function createExecutor(db: Database.Database): SqlExecutor {
    return {
        async query<T = unknown>(sql: string, params: readonly unknown[] = []): Promise<T[]> {
            return db.prepare(sql).all(...(params as unknown[])) as T[];
        },
        async execute(sql: string, params: readonly unknown[] = []): Promise<{ changes?: number }> {
            const info = db.prepare(sql).run(...(params as unknown[]));
            return { changes: Number(info.changes ?? 0) };
        },
        async transaction(statements: readonly SqlStatement[]): Promise<void> {
            const tx = db.transaction((stmts: readonly SqlStatement[]) => {
                for (const s of stmts) {
                    db.prepare(s.sql).run(...((s.params ?? []) as unknown[]));
                }
            });
            tx(statements);
        },
    };
}

describe("direct-procurement-core: Yeni dosya & belge oluşturma yaşam döngüsü (Real SQLite)", () => {
    let db: Database.Database;
    let facade: DirectProcurementFacade;
    let contextService: DocumentContextService;
    let docService: DocumentInstanceService;

    beforeEach(() => {
        db = new Database(":memory:");
        initializeDatabase(db as unknown as Parameters<typeof initializeDatabase>[0], "temin360");

        const container = createDirectProcurementContainer(createExecutor(db), {
            getWorkspaceIdentity: () => "ws#doc-test",
        });

        facade = container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade);
        contextService = container.resolve<DocumentContextService>(TOKENS.DocumentContextService);
        docService = container.resolve<DocumentInstanceService>(TOKENS.DocumentInstanceService);

        db.prepare(
            `UPDATE TANIM_Kurum
             SET kurum_adi = 'Örnek Belediye Başkanlığı',
                 kurum_anteti = '["T.C.","ÖRNEK BELEDİYE BAŞKANLIĞI"]',
                 il = 'Ankara', ilce = 'Çankaya', detsis_kodu = '96904102'
             WHERE id = 1`,
        ).run();
        db.prepare(
            `INSERT INTO TANIM_Birim (id, ad, birim_adi, antet_ek_satir, sunum_makami, aktif_mi)
             VALUES (1, 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'Destek Hizmetleri Müdürlüğü', 'BAŞKANLIK MAKAMINA', 1)`,
        ).run();
    });

    afterEach(() => {
        db.close();
    });

    async function createSampleFile(): Promise<number> {
        const res = await facade.createFile({
            subject: "A4 Fotokopi Kağıdı ve Kırtasiye Alımı",
            procurementType: "mal",
            procurementNumber: "2026/42",
            documentNumber: "96904102-934.02-0042",
            budgetYear: 2026,
            unitId: 1,
            unitName: "Destek Hizmetleri Müdürlüğü",
            estimatedCost: 48500,
        });
        expect(res.success).toBe(true);
        if (!res.success) {
            throw new Error(res.error.message);
        }
        return res.data.id;
    }

    it("yeni doğrudan temin dosyası oluşturup DocumentContext ile temel belgeleri üretir", async () => {
        const dosyaId = await createSampleFile();

        const ctxRes = await contextService.getDocumentContext(dosyaId, { forceRefresh: true });
        expect(ctxRes.success).toBe(true);
        if (!ctxRes.success) return;

        expect(ctxRes.data.dossierId).toBe(dosyaId);
        expect(ctxRes.data.file?.subject).toBe("A4 Fotokopi Kağıdı ve Kırtasiye Alımı");
        expect(ctxRes.data.institution?.kurumAdi).toBe("Örnek Belediye Başkanlığı");
        expect(ctxRes.data.unit?.ad).toBe("Destek Hizmetleri Müdürlüğü");

        const ihtiyacRes = await docService.createDocument({
            dosyaId,
            templateKey: "ihtiyac_listesi",
            title: "İhtiyaç Listesi",
            initialData: {
                konu: ctxRes.data.file?.subject,
                sayi: ctxRes.data.documentMeta?.evrakSayisi ?? "96904102-934.02-0042",
            },
        });
        expect(ihtiyacRes.success).toBe(true);
        if (!ihtiyacRes.success) return;

        expect(ihtiyacRes.data.dosyaId).toBe(dosyaId);
        expect(ihtiyacRes.data.documentId).toBeTruthy();
        expect(ihtiyacRes.data.version).toBe(1);
        expect(ihtiyacRes.data.isLocked).toBe(false);
        expect(ihtiyacRes.data.data.konu).toBe("A4 Fotokopi Kağıdı ve Kırtasiye Alımı");

        const listRes = await docService.listDocuments({ dosyaId });
        expect(listRes.success).toBe(true);
        if (!listRes.success) return;
        expect(listRes.data).toHaveLength(1);
        expect(listRes.data[0].documentId).toBe(ihtiyacRes.data.documentId);
    });

    it("createDocument aynı dosya/şablon/kapsam için idempotenttir; allowDuplicateCopy yeni UUID üretir", async () => {
        const dosyaId = await createSampleFile();

        const first = await docService.createDocument({
            dosyaId,
            templateKey: "onay_belgesi",
            title: "Onay Belgesi",
            initialData: { not: "ilk" },
        });
        const second = await docService.createDocument({
            dosyaId,
            templateKey: "onay_belgesi",
            title: "Onay Belgesi Tekrar",
            initialData: { not: "ikinci" },
        });
        const copy = await docService.createDocument({
            dosyaId,
            templateKey: "onay_belgesi",
            title: "Onay Belgesi Kopya",
            allowDuplicateCopy: true,
            initialData: { not: "kopya" },
        });

        expect(first.success && second.success && copy.success).toBe(true);
        if (!first.success || !second.success || !copy.success) return;

        expect(second.data.documentId).toBe(first.data.documentId);
        expect(second.data.data.not).toBe("ilk");
        expect(copy.data.documentId).not.toBe(first.data.documentId);
        expect(copy.data.data.not).toBe("kopya");
    });

    it("firma kapsamlı (firm scope) belgeler firmaId ekler ve birbirinden izole tutulur", async () => {
        const dosyaId = await createSampleFile();

        const f1 = await docService.openDocument({
            dosyaId,
            templateKey: "fiyat_arastirma_mektubu",
            scope: { scopeType: "firm", scopeId: 101 },
            initialData: { firmaAdi: "Alfa Kırtasiye Ltd." },
        });
        const f2 = await docService.openDocument({
            dosyaId,
            templateKey: "fiyat_arastirma_mektubu",
            scope: { scopeType: "firm", scopeId: 202 },
            initialData: { firmaAdi: "Beta Tedarik A.Ş." },
        });

        expect(f1.success && f2.success).toBe(true);
        if (!f1.success || !f2.success || !f1.data || !f2.data) return;

        expect(f1.data.documentId).not.toBe(f2.data.documentId);
        expect(f1.data.data.firmaId).toBe(101);
        expect(f2.data.data.firmaId).toBe(202);
    });

    it("geçersiz dosyaId, boş templateKey ve createIfMissing=false durumlarını doğru yönetir", async () => {
        const invalidDosya = await docService.createDocument({
            dosyaId: 0,
            templateKey: "ihtiyac_listesi",
        });
        expect(invalidDosya.success).toBe(false);
        if (!invalidDosya.success) {
            expect(invalidDosya.error.code).toBe("VALIDATION_ERROR");
        }

        const emptyKey = await docService.createDocument({
            dosyaId: 1,
            templateKey: "   ",
        });
        expect(emptyKey.success).toBe(false);
        if (!emptyKey.success) {
            expect(emptyKey.error.code).toBe("VALIDATION_ERROR");
        }

        const dosyaId = await createSampleFile();
        const missing = await docService.openDocument({
            dosyaId,
            templateKey: "olmayan_sablon",
            createIfMissing: false,
        });
        expect(missing.success).toBe(true);
        if (missing.success) {
            expect(missing.data).toBeNull();
        }
    });

    it("patch, refreshFromSources (manuel düzenlemeyi koruma) ve kilit/revizyon kurallarını uygular", async () => {
        const dosyaId = await createSampleFile();

        const created = await docService.createDocument({
            dosyaId,
            templateKey: "birim_fiyat_teklif_cetveli",
            initialData: { konu: "Eski Konu", aciklama: "Kullanıcı notu" },
        });
        expect(created.success).toBe(true);
        if (!created.success) return;

        const patched = await docService.patchDocument({
            documentId: created.data.documentId,
            patch: { aciklama: "Elle düzenlenen not" },
            expectedVersion: created.data.version,
        });
        expect(patched.success).toBe(true);
        if (!patched.success) return;
        expect(patched.data.version).toBe(2);

        const refreshed = await docService.refreshFromSources({
            documentId: created.data.documentId,
            freshData: { konu: "Yeni DB Konusu", aciklama: "DB Varsayılanı" },
            mergeFn: (existing, fresh) => ({
                ...fresh,
                aciklama: existing.aciklama,
            }),
        });
        expect(refreshed.success).toBe(true);
        if (!refreshed.success) return;
        expect(refreshed.data.data.konu).toBe("Yeni DB Konusu");
        expect(refreshed.data.data.aciklama).toBe("Elle düzenlenen not");

        const locked = await docService.lockDocument({
            documentId: created.data.documentId,
            reason: "İmza tamamlandı",
        });
        expect(locked.success).toBe(true);
        if (!locked.success) return;
        expect(locked.data.isLocked).toBe(true);

        const blockedReset = await docService.resetDocument({
            documentId: created.data.documentId,
        });
        expect(blockedReset.success).toBe(false);
        if (!blockedReset.success) {
            expect(blockedReset.error.code).toBe("DOCUMENT_LOCKED");
        }

        const blockedDelete = await docService.deleteDocument({
            documentId: created.data.documentId,
        });
        expect(blockedDelete.success).toBe(false);
        if (!blockedDelete.success) {
            expect(blockedDelete.error.code).toBe("DOCUMENT_LOCKED");
        }

        const blockedRefresh = await docService.refreshFromSources({
            documentId: created.data.documentId,
            freshData: { konu: "Ezilmemeli" },
        });
        expect(blockedRefresh.success).toBe(false);
        if (!blockedRefresh.success) {
            expect(blockedRefresh.error.code).toBe("DOCUMENT_LOCKED");
        }

        const unlocked = await docService.unlockDocument({
            documentId: created.data.documentId,
            reason: "Düzeltme talebi",
        });
        expect(unlocked.success).toBe(true);
        if (!unlocked.success) return;
        expect(unlocked.data.isLocked).toBe(false);

        const revisions = await docService.listRevisions(created.data.documentId);
        expect(revisions.success).toBe(true);
        if (revisions.success) {
            expect(revisions.data.length).toBeGreaterThanOrEqual(3);
        }

        const deleted = await docService.deleteDocument({
            documentId: created.data.documentId,
            reason: "Test temizliği",
        });
        expect(deleted.success).toBe(true);
        if (deleted.success) {
            expect(deleted.data).toBe(true);
        }
    });
});
