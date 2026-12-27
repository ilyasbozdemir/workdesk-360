// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Database from "better-sqlite3";
import { initializeDatabase } from "../../../../../database/src/index";
import type { Result, SqlExecutor, SqlStatement } from "@worksuite-360/core";
import {
  createDirectProcurementContainer,
  TOKENS,
  type DirectProcurementFacade,
  type DocumentInstanceService,
  type IProcurementFileRepository,
} from "../../..";

function createExecutor(db: Database.Database): SqlExecutor {
  return {
    async query<T>(sql: string, params: readonly unknown[] = []): Promise<T[]> {
      return db.prepare(sql).all(...(params as unknown[])) as T[];
    },
    async execute(
      sql: string,
      params: readonly unknown[] = [],
    ): Promise<{ changes?: number }> {
      const info = db.prepare(sql).run(...(params as unknown[]));
      return { changes: Number(info.changes ?? 0) };
    },
    async transaction(statements: readonly SqlStatement[]): Promise<void> {
      const tx = db.transaction((stmts: readonly SqlStatement[]) => {
        for (const s of stmts) {
          db.prepare(s.sql).run(...((s.params || []) as unknown[]));
        }
      });
      tx(statements);
    },
  };
}

function unwrap<T>(res: Result<T, any>): T {
  if (!res.success) {
    throw new Error(
      `Beklenmeyen hata sonucu: ${res.error?.code || ""} ${
        res.error?.message || ""
      }`,
    );
  }
  return res.data;
}

describe("DocumentInstanceService — Merkezi Belge Yönetimi ve İzolasyon", () => {
  let db: Database.Database;
  let facade: DirectProcurementFacade;
  let service: DocumentInstanceService;
  let fileRepo: IProcurementFileRepository;
  let dosyaId: number;

  beforeEach(async () => {
    db = new Database(":memory:");
    initializeDatabase(
      db as unknown as Parameters<typeof initializeDatabase>[0],
      "temin360",
    );
    const container = createDirectProcurementContainer(createExecutor(db), {
      getWorkspaceIdentity: () => "ws#doc-instance-test",
    });
    facade = container.resolve<DirectProcurementFacade>(
      TOKENS.DirectProcurementFacade,
    );
    service = container.resolve<DocumentInstanceService>(
      TOKENS.DocumentInstanceService,
    );
    fileRepo = container.resolve<IProcurementFileRepository>(
      TOKENS.ProcurementFileRepository,
    );

    const createdFile = unwrap(
      await facade.createFile({
        subject: "Belge İzolasyon Test Dosyası",
        procurementType: "mal",
        procurementNumber: "2026/101",
        budgetYear: 2026,
      }),
    );
    dosyaId = createdFile.id;
    unwrap(
      await facade.updateFile(dosyaId, {
        presentedAuthority: "İHALE YETKİLİSİ MAKAMINA",
      }),
    );
  });

  afterEach(() => {
    db.close();
  });

  it("Kriter 1 & 3: Aynı dosyada genel, Firma A ve Firma B belgeleri bağımsız documentId ve JSON kayıtlarına sahiptir; birindeki değişiklik diğerini etkilemez", async () => {
    const generalDoc = unwrap(
      await service.createDocument({
        dosyaId,
        templateKey: "arastirma-mektubu",
        scope: { scopeType: "general" },
        initialData: {
          konulacakNot: "Genel belge notu",
          konu: "Genel Araştırma",
        },
      }),
    );

    const firmADoc = unwrap(
      await service.createDocument({
        dosyaId,
        templateKey: "arastirma-mektubu",
        scope: { scopeType: "firm", scopeId: 11 },
        initialData: {
          firmaId: 11,
          firmaUnvani: "Alfa Ltd.",
          sayinIlgili: "Sayın Alfa Ltd. Yetkilisi,",
        },
      }),
    );

    const firmBDoc = unwrap(
      await service.createDocument({
        dosyaId,
        templateKey: "arastirma-mektubu",
        scope: { scopeType: "firm", scopeId: 22 },
        initialData: {
          firmaId: 22,
          firmaUnvani: "Beta A.Ş.",
          sayinIlgili: "Sayın Beta A.Ş. Yetkilisi,",
        },
      }),
    );

    expect(
      new Set([generalDoc.documentId, firmADoc.documentId, firmBDoc.documentId])
        .size,
    ).toBe(3);

    // Firma A belgesinde değişiklik + sunulacakMakamAdi alanı olsa bile dosyanın sunulacak_makam sütununu ve diğer belgeleri ezmemeli
    const updatedFirmA = unwrap(
      await service.patchDocument({
        documentId: firmADoc.documentId,
        patch: {
          firmaUnvani: "Alfa Teknoloji A.Ş.",
          ilgi: "2026/10 sayılı yazınız",
          sunulacakMakamAdi: "FİRMA ÖZEL MAKAM DENEMESİ",
        },
        expectedVersion: firmADoc.version,
        revisionReason: "MANUAL_SAVE",
      }),
    );

    expect(updatedFirmA.version).toBe(firmADoc.version + 1);

    const reloadedGeneral = unwrap(
      await service.getDocument({ documentId: generalDoc.documentId }),
    );
    const reloadedFirmB = unwrap(
      await service.getDocument({ documentId: firmBDoc.documentId }),
    );
    const dossier = await fileRepo.findByNumber("2026/101");

    expect(reloadedGeneral?.data.firmaUnvani).toBeUndefined();
    expect(reloadedGeneral?.data.konulacakNot).toBe("Genel belge notu");
    expect(reloadedFirmB?.data.firmaUnvani).toBe("Beta A.Ş.");
    expect(reloadedFirmB?.data.ilgi).toBeUndefined();
    expect(dossier?.presentedAuthority).toBe("İHALE YETKİLİSİ MAKAMINA");
  });

  it("Kriter 2: Aynı firma ve şablondan iki bağımsız belge kopyası (allowDuplicateCopy) oluşturulabilir ve birbirinden izoledir", async () => {
    const first = unwrap(
      await service.createDocument({
        dosyaId,
        templateKey: "birim-fiyat-teklif-mektubu",
        scope: { scopeType: "firm", scopeId: 11 },
        initialData: { firmaId: 11, aciklama: "1. Tur Teklif" },
      }),
    );

    const copy1 = unwrap(
      await service.createDocument({
        dosyaId,
        templateKey: "birim-fiyat-teklif-mektubu",
        scope: { scopeType: "firm", scopeId: 11 },
        allowDuplicateCopy: true,
        initialData: { firmaId: 11, aciklama: "2. Tur Revize Teklif" },
      }),
    );

    expect(copy1.documentId).not.toBe(first.documentId);
    expect(copy1.scopeType).toBe("firm");
    expect(copy1.scopeId).toBe("11");
    expect(copy1.scopeKey).toContain("firma:11#copy:");

    unwrap(
      await service.patchDocument({
        documentId: copy1.documentId,
        patch: { aciklama: "Yalnızca kopya güncellendi" },
        expectedVersion: copy1.version,
      }),
    );

    const origAfter = unwrap(
      await service.getDocument({ documentId: first.documentId }),
    );
    const copyAfter = unwrap(
      await service.getDocument({ documentId: copy1.documentId }),
    );
    expect(origAfter?.data.aciklama).toBe("1. Tur Teklif");
    expect(copyAfter?.data.aciklama).toBe("Yalnızca kopya güncellendi");

    const listAll = unwrap(
      await service.listDocuments({ dosyaId, includeCopies: true }),
    );
    expect(listAll.map((d) => d.documentId)).toEqual(
      expect.arrayContaining([first.documentId, copy1.documentId]),
    );
  });

  it("Kriter 8: Eski expectedVersion ile kayıt DOCUMENT_VERSION_CONFLICT döner ve last-write-wins yapmaz", async () => {
    const created = unwrap(
      await service.createDocument({
        dosyaId,
        templateKey: "ihtiyac-listesi",
        initialData: { konu: "İlk Başlık", notlar: "İlk Not" },
      }),
    );
    expect(created.version).toBe(1);

    const v2 = unwrap(
      await service.patchDocument({
        documentId: created.documentId,
        patch: { notlar: "Güncel Ekran-1 Verisi" },
        expectedVersion: 1,
      }),
    );
    expect(v2.version).toBe(2);

    // Stale client still holds expectedVersion=1
    const conflictRes = await service.updateDocument({
      documentId: created.documentId,
      data: { konu: "Bayat Ekran-2 Üzerine Yazma", notlar: "Bayat" },
      expectedVersion: 1,
    });

    expect(conflictRes.success).toBe(false);
    if (!conflictRes.success) {
      expect(conflictRes.error.code).toBe("DOCUMENT_VERSION_CONFLICT");
    }

    const current = unwrap(
      await service.getDocument({ documentId: created.documentId }),
    );
    expect(current?.version).toBe(2);
    expect(current?.data.notlar).toBe("Güncel Ekran-1 Verisi");
  });

  it("Kriter 9: Kilitli belge hiçbir yazma yolundan (update, patch, save, reset, delete, commission sync) değiştirilemez ve PRE_UNLOCK revizyonu saklanır", async () => {
    const created = unwrap(
      await service.createDocument({
        dosyaId,
        templateKey: "dogrudan-temin-onay-belgesi",
        initialData: {
          harcamaYetkilisiAdi: "Ahmet Yılmaz",
          teklifTutari: "50.000 TL",
        },
      }),
    );

    const locked = unwrap(
      await service.lockDocument({
        documentId: created.documentId,
        expectedVersion: created.version,
      }),
    );
    expect(locked.isLocked).toBe(true);
    expect((locked.data.snapshot as { locked?: boolean }).locked).toBe(true);

    const updRes = await service.updateDocument({
      documentId: locked.documentId,
      data: { harcamaYetkilisiAdi: "Değişmemeli" },
    });
    expect(updRes.success).toBe(false);

    const patchRes = await service.patchDocument({
      documentId: locked.documentId,
      patch: { teklifTutari: "99.000 TL" },
      revisionReason: "COMMISSION_SYNC",
    });
    expect(patchRes.success).toBe(false);

    const saveRes = await service.saveDocument({
      dosyaId: 101,
      templateKey: "dogrudan-temin-onay-belgesi",
      data: { harcamaYetkilisiAdi: "Zorla Yazma" },
    });
    expect(saveRes.success).toBe(false);

    const resetRes = await service.resetDocument({
      documentId: locked.documentId,
    });
    expect(resetRes.success).toBe(false);

    const delRes = await service.deleteDocument({
      documentId: locked.documentId,
    });
    expect(delRes.success).toBe(false);

    const unlocked = unwrap(
      await service.unlockDocument({
        documentId: locked.documentId,
        expectedVersion: locked.version,
      }),
    );
    expect(unlocked.isLocked).toBe(false);
    expect((unlocked.data.snapshot as { locked?: boolean }).locked).toBe(false);

    const revisions = unwrap(await service.listRevisions(locked.documentId));
    expect(revisions.map((r) => r.changeReason)).toEqual(
      expect.arrayContaining(["CREATE", "LOCK", "PRE_UNLOCK"]),
    );
  });

  it("AUTOSAVE DATA_TeminBelgeRevizyon tablosunu şişirmez; anlamlı işlemlerde revizyon oluşturur ve kalıcı alanları kaybetmez", async () => {
    const created = unwrap(
      await service.createDocument({
        dosyaId,
        templateKey: "arastirma-mektubu",
        initialData: {
          routeOverrides: [{
            slotId: "komisyon",
            members: [{ adSoyad: "Ali" }],
          }],
          tableFontSize: 11,
          firstPageLimit: 18,
          olurYazisi: false,
          antetBirimGosterilsin: true,
          firmaId: 11,
          ilgi: "İlk ilgi",
          ekler: ["Teknik Şartname"],
        },
      }),
    );

    const autoSaved = unwrap(
      await service.patchDocument({
        documentId: created.documentId,
        patch: { ilgi: "Otomatik Kaydedilen İlgi" },
        expectedVersion: created.version,
        revisionReason: "AUTOSAVE",
      }),
    );

    const manualSaved = unwrap(
      await service.patchDocument({
        documentId: autoSaved.documentId,
        patch: { ilgi: "Manuel Onaylı İlgi" },
        expectedVersion: autoSaved.version,
        revisionReason: "MANUAL_SAVE",
      }),
    );

    const revisions = unwrap(await service.listRevisions(created.documentId));
    expect(revisions.some((r) => r.changeReason === "AUTOSAVE")).toBe(false);
    expect(revisions.map((r) => r.changeReason)).toEqual(
      expect.arrayContaining(["CREATE", "MANUAL_SAVE"]),
    );

    expect(manualSaved.data.routeOverrides).toEqual([
      { slotId: "komisyon", members: [{ adSoyad: "Ali" }] },
    ]);
    expect(manualSaved.data.tableFontSize).toBe(11);
    expect(manualSaved.data.firstPageLimit).toBe(18);
    expect(manualSaved.data.olurYazisi).toBe(false);
    expect(manualSaved.data.antetBirimGosterilsin).toBe(true);
    expect(manualSaved.data.ekler).toEqual(["Teknik Şartname"]);
  });
});
