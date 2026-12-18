import { describe, expect, it, vi } from "vitest";
import Database from "better-sqlite3";
import { initializeDatabase } from "../../database/src/index";
import {
  BetterSqliteExecutor,
  CloneDossierUseCase,
  CompliancePolicyService,
  createDirectProcurementContainer,
  createProcurementIpcClient,
  DirectProcurementFacade,
  DocumentTemplateManagerService,
  IPC_PROCUREMENT_CHANNELS,
  OpenFileUseCase,
  registerAllProcurementIpcHandlers,
  RequirementItem,
  RequirementService,
  SqliteDossierCloneRepository,
  SqliteProcurementFileRepository,
  SqliteRequirementRepository,
  TOKENS,
} from "../src";

function createRealDb(): Database.Database {
  const db = new Database(":memory:");
  db.pragma("foreign_keys = ON");
  initializeDatabase(db, "Test İdaresi", "1.0.0-rc.96", "temin360-desktop");
  return db;
}

describe("Mimari Tutarlılık, DI, Repository ve Gerçek SQLite Entegrasyon Testleri", () => {
  it("DI konteyneri eksik tokenlar dahil tüm servis ve use-case bağımlılıklarını çözümler", () => {
    const db = createRealDb();
    const executor = new BetterSqliteExecutor(db as never);
    const container = createDirectProcurementContainer(executor);

    expect(container.has(TOKENS.OpenFileUseCase)).toBe(true);
    expect(container.has(TOKENS.DossierCloneRepository)).toBe(true);
    expect(container.has(TOKENS.CloneDossierUseCase)).toBe(true);
    expect(container.has(TOKENS.DocumentTemplateManagerService)).toBe(true);

    expect(container.resolve(TOKENS.OpenFileUseCase)).toBeInstanceOf(OpenFileUseCase);
    expect(container.resolve(TOKENS.DossierCloneRepository)).toBeInstanceOf(
      SqliteDossierCloneRepository,
    );
    expect(container.resolve(TOKENS.CloneDossierUseCase)).toBeInstanceOf(CloneDossierUseCase);
    expect(container.resolve(TOKENS.DocumentTemplateManagerService)).toBeInstanceOf(
      DocumentTemplateManagerService,
    );
    expect(container.resolve(TOKENS.DirectProcurementFacade)).toBeInstanceOf(
      DirectProcurementFacade,
    );
    db.close();
  });

  it("CompliancePolicyService domain/kik/limits.ts kaynaklı güncel 2026 limitlerini kullanır", () => {
    const compliance = new CompliancePolicyService();
    const metro = compliance.checkMd22dLimit(900000, true, 2026);
    expect(metro.success).toBe(true);
    if (metro.success) {
      expect(metro.data.currentLimit).toBe(1021827);
      expect(metro.data.isWithinLimit).toBe(true);
    }

    const other = compliance.checkMd22dLimit(350000, false, 2026);
    expect(other.success).toBe(true);
    if (other.success) {
      expect(other.data.currentLimit).toBe(340391);
      expect(other.data.isWithinLimit).toBe(false);
    }
  });

  it("SqliteRequirementRepository gerçek DATA_IhtiyacRaporu ve Kalem şemasında CRUD, item ve onay durumunu kalıcı olarak günceller", async () => {
    const db = createRealDb();
    const executor = new BetterSqliteExecutor(db as never);
    const repo = new SqliteRequirementRepository(executor);
    const service = new RequirementService(repo);

    const birimId = Number(
      db.prepare(`INSERT INTO TANIM_Birim (birim_adi, ad) VALUES ('Destek Hizmetleri', 'Destek Hizmetleri')`).run()
        .lastInsertRowid,
    );

    const created = await service.createReport({
      reportNumber: "IR-2026/099",
      title: "Toner İhtiyaç Raporu",
      justification: "Birim yazıcıları için acil ihtiyaç",
      unitId: birimId,
      unitName: "Destek Hizmetleri",
      estimatedBudget: 15000,
    });
    expect(created.success).toBe(true);
    if (!created.success) return;
    const reportId = created.data.id;

    // Kalem ekle -> RequirementService -> repo.update -> DATA_IhtiyacRaporuKalem
    const addRes = await service.addItemToReport({
      reportId,
      sequenceNumber: 1,
      itemName: "Siyah Lazer Toner",
      itemType: "Mal",
      unit: "Adet",
      quantity: 10,
      vatRate: 20,
      estimatedUnitPrice: 1200,
    });
    expect(addRes.success).toBe(true);

    // Raporu onayla -> RequirementService -> repo.update -> durum = 'onaylandi', onay_tarihi dolu
    const approveRes = await service.approveReport(reportId);
    expect(approveRes.success).toBe(true);

    const reloaded = await repo.getById(reportId);
    expect(reloaded.success).toBe(true);
    if (reloaded.success) {
      expect(reloaded.data.status).toBe("onaylandi");
      expect(reloaded.data.items.length).toBe(1);
      expect(reloaded.data.items[0]!.itemName).toBe("Siyah Lazer Toner");
      expect(reloaded.data.items[0]!.quantity).toBe(10);
    }

    const byUnit = await repo.findByUnitId(birimId);
    expect(byUnit.some((r) => r.id === reportId && r.items.length === 1)).toBe(true);

    // Re-save entity with additional item works only on draft; test direct repo item update via fresh draft
    const draftRes = await service.createReport({
      reportNumber: "IR-2026/100",
      title: "Kırtasiye Raporu",
      unitId: birimId,
    });
    expect(draftRes.success).toBe(true);
    if (draftRes.success) {
      draftRes.data.addItem(
        new RequirementItem({
          id: 1,
          reportId: draftRes.data.id,
          sequenceNumber: 1,
          itemName: "A4 Fotokopi Kağıdı",
          itemType: "Mal",
          unit: "Koli",
          quantity: 5,
        }),
      );
      const updRes = await repo.update(draftRes.data.id, draftRes.data);
      expect(updRes.success).toBe(true);
      if (updRes.success) {
        expect(updRes.data.items[0]!.itemName).toBe("A4 Fotokopi Kağıdı");
      }
    }

    db.close();
  });

  it("SqliteProcurementFileRepository aşama meta verilerini günceller ve null temizliğini destekler", async () => {
    const db = createRealDb();
    const executor = new BetterSqliteExecutor(db as never);
    const repo = new SqliteProcurementFileRepository(executor);

    const created = await repo.create({
      procurementNumber: "2026/501",
      subject: "Bilgisayar Alımı",
      procurementType: "mal",
      budgetYear: 2026,
    } as any);
    expect(created.success).toBe(true);
    if (!created.success) return;

    const id = created.data.id;
    const upd1 = await repo.update(id, {
      calculationBasis: "Ortalama fiyat esasına göre",
      estimatedCost: 85000,
      priceResearchApprovalStatus: "onaylandi",
      priceResearchApprovalDate: "2026-12-17T10:00:00.000Z",
      archiveLocation: "Arşiv Dolabı 2",
      archiveFolderNo: "K-14",
      archiveShelfNo: "R-3",
      archiveChecklist: JSON.stringify([{ id: "1", label: "Onay Belgesi", checked: true }]),
      isClosed: true,
      requiresContract: true,
      templatePreferences: { sonucOnayEkler: ["Fatura"] },
    } as any);
    expect(upd1.success).toBe(true);
    if (upd1.success) {
      expect(upd1.data.properties.calculationBasis).toBe("Ortalama fiyat esasına göre");
      expect(upd1.data.estimatedCost).toBe(85000);
      expect(upd1.data.priceResearchApprovalStatus).toBe("onaylandi");
      expect(upd1.data.archiveLocation).toBe("Arşiv Dolabı 2");
      expect(upd1.data.archiveFolderNo).toBe("K-14");
      expect(upd1.data.isClosed).toBe(true);
      expect(upd1.data.properties.requiresContract).toBe(true);
      expect(upd1.data.templatePreferences).toEqual({ sonucOnayEkler: ["Fatura"] });
    }

    // Explicit null temizliği (onay tarihi taslağa dönüş)
    const upd2 = await repo.update(id, {
      priceResearchApprovalStatus: "taslak",
      priceResearchApprovalDate: null,
      isClosed: false,
    } as any);
    expect(upd2.success).toBe(true);
    if (upd2.success) {
      expect(upd2.data.priceResearchApprovalStatus).toBe("taslak");
      expect(upd2.data.priceResearchApprovalDate).toBeUndefined();
      expect(upd2.data.isClosed).toBe(false);
    }

    db.close();
  });

  it("CloneDossierUseCase ve SqliteDossierCloneRepository IPC + Facade üzerinden uçtan uca atomik klonlama yapar", async () => {
    const db = createRealDb();
    const executor = new BetterSqliteExecutor(db as never);
    const container = createDirectProcurementContainer(executor);
    const service = container.service;
    const facade = container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade);

    const srcFileId = Number(
      db
        .prepare(
          `INSERT INTO DATA_TeminDosyasi (
            temin_no, butce_yili, konu, tur, status, is_locked, yaklasik_maliyet,
            sablon_tercihleri, starred_docs
          ) VALUES ('2026/10', 2026, 'Sunucu Bakım Alımı', 'hizmet', 'Tamamlandı', 1, 145000, '{"a":1}', '["Kapak"]')`,
        )
        .run().lastInsertRowid,
    );

    db.prepare(
      `INSERT INTO DATA_TeminKalem (temin_dosya_id, kalem_adi, birim, miktar, kdv_orani, tipi)
       VALUES (?, 'Sunucu Bakımı', 'Ay', 12, 20, 'Hizmet')`,
    ).run(srcFileId);

    const firmaId = Number(
      db.prepare(`INSERT INTO TANIM_Firma (unvan) VALUES ('Alfa Bilişim A.Ş.')`).run().lastInsertRowid,
    );
    db.prepare(
      `INSERT INTO DATA_TeminFirma (temin_dosya_id, firma_id, unvan, teklif_toplami_kurus, teklif_durumu, aktif_mi)
       VALUES (?, ?, 'Alfa Bilişim A.Ş.', 12000000, 'Kazandı', 1)`,
    ).run(srcFileId, firmaId);

    const handlers = new Map<string, (...args: any[]) => any>();
    registerAllProcurementIpcHandlers(
      {
        handle: (channel, listener) => {
          handlers.set(channel, listener);
        },
      },
      { service, facade },
    );

    const client = createProcurementIpcClient({
      invoke: async (channel, ...args) => {
        const fn = handlers.get(channel);
        if (!fn) throw new Error(`Missing handler: ${channel}`);
        return fn({}, ...args);
      },
    });

    const nextNoRes = await client.getNextFileNumber({ targetYear: 2026 });
    expect(nextNoRes.success).toBe(true);
    if (nextNoRes.success) expect(nextNoRes.data).toBe("2026/11");

    const countsRes = await client.getFileCounts(srcFileId);
    expect(countsRes.success).toBe(true);
    if (countsRes.success) {
      expect(countsRes.data).toEqual({ itemCount: 1, firmCount: 1, commissionCount: 0 });
    }

    const cloneRes = await client.cloneFile({
      sourceDossierId: srcFileId,
      options: { cloneItems: true, cloneFirms: true, cloneCommissions: false },
    });
    if (!cloneRes.success) {
      throw new Error(`cloneFile failed: ${JSON.stringify(cloneRes.error)}`);
    }
    expect(cloneRes.success).toBe(true);

    expect(cloneRes.data.success).toBe(true);
    expect(cloneRes.data.newId).toBeGreaterThan(0);
    expect(cloneRes.data.nextTeminNo).toBe("2026/11");
    expect(cloneRes.data.clonedItemCount).toBe(1);
    expect(cloneRes.data.clonedFirmCount).toBe(1);

    const clonedRow = db
      .prepare(`SELECT * FROM DATA_TeminDosyasi WHERE id = ?`)
      .get(cloneRes.data.newId) as any;
    expect(clonedRow.temin_no).toBe("2026/11");
    expect(clonedRow.status).toBe("devam_ediyor");
    expect(clonedRow.is_locked).toBe(0);
    expect(clonedRow.yaklasik_maliyet).toBe(0);
    expect(clonedRow.sablon_tercihleri).toBeNull();
    expect(clonedRow.starred_docs).toBeNull();

    const clonedFirmRow = db
      .prepare(`SELECT * FROM DATA_TeminFirma WHERE temin_dosya_id = ?`)
      .get(cloneRes.data.newId) as any;
    expect(clonedFirmRow.teklif_durumu).toBe("Davet Edildi");
    expect(clonedFirmRow.teklif_toplami_kurus).toBeNull();

    expect(IPC_PROCUREMENT_CHANNELS.CLONE_FILE).toBe("procurement:files:clone");
    db.close();
  });
});
