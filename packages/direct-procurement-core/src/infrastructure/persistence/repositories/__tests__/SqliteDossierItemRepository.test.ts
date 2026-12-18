// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import type { SqlExecutor, SqlStatement } from "@worksuite-360/core";
import {
  createDirectProcurementContainer,
  createProcurementIpcClient,
  IPC_PROCUREMENT_CHANNELS,
  registerAllProcurementIpcHandlers,
  TOKENS,
  type IpcMainLike,
  type IpcRendererLike,
} from "../../../../dependency-injection";
import type { DirectProcurementFacade } from "../../../../application/services/DirectProcurementFacade";
import type { DossierItemService } from "../../../../application/services/DossierItemService";

const { DatabaseSync } = createRequire(import.meta.url)(
  "node:sqlite",
) as typeof import("node:sqlite");
type DatabaseSync = InstanceType<typeof DatabaseSync>;

const SCHEMA = `
  CREATE TABLE DATA_TeminDosyasi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    konu TEXT,
    is_deleted INTEGER DEFAULT 0
  );
  CREATE TABLE TANIM_OlcuBirimi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT NOT NULL,
    aktif_mi INTEGER DEFAULT 1
  );
  CREATE TABLE TANIM_Kalem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kalem_adi TEXT NOT NULL,
    tipi TEXT DEFAULT 'Mal',
    birim TEXT DEFAULT 'Adet',
    kdv_orani REAL DEFAULT 20,
    tasinir_kodu TEXT,
    okas_kodu TEXT,
    ozelligi TEXT,
    aktif_mi INTEGER DEFAULT 1,
    barkod_id TEXT
  );
  CREATE TABLE TANIM_Sablon (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT,
    dosya_adi TEXT
  );
  CREATE TABLE DATA_TeminBelgeSnapshot (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dosya_id INTEGER,
    sablon_id INTEGER,
    sablon_kodu TEXT,
    is_deleted INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE DATA_TeminKalem (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    sira_no INTEGER,
    tasinir_kodu TEXT,
    okas_kodu TEXT,
    kalem_adi TEXT NOT NULL,
    tipi TEXT NOT NULL DEFAULT 'Mal',
    birim TEXT DEFAULT 'Adet',
    miktar REAL NOT NULL DEFAULT 1,
    kdv_orani REAL DEFAULT 20,
    aciklama TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE DATA_TeminKalemTeklif (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    temin_dosya_id INTEGER NOT NULL,
    temin_kalem_id INTEGER NOT NULL,
    temin_firma_id INTEGER NOT NULL,
    birim_fiyat REAL NOT NULL DEFAULT 0
  );
  CREATE TABLE SYS_AuditLog (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    message TEXT,
    level TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`;

function createExecutor(db: DatabaseSync): SqlExecutor {
  return {
    async query<T = any>(sql: string, params: readonly unknown[] = []): Promise<T[]> {
      return db.prepare(sql).all(...(params as any[])) as T[];
    },
    async execute(sql: string, params: readonly unknown[] = []): Promise<{ changes?: number }> {
      const info = db.prepare(sql).run(...(params as any[]));
      return { changes: Number(info.changes ?? 0) };
    },
    async transaction(statements: readonly SqlStatement[]): Promise<void> {
      db.exec("BEGIN");
      try {
        for (const s of statements) {
          db.prepare(s.sql).run(...((s.params ?? []) as any[]));
        }
        db.exec("COMMIT");
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },
  };
}

describe("P2.2-B DossierItemService Main DI + IPC Bridge", () => {
  let db: DatabaseSync;
  let client: ReturnType<typeof createProcurementIpcClient>;
  let handlers: Map<string, (event: unknown, ...args: any[]) => Promise<any>>;

  beforeEach(() => {
    db = new DatabaseSync(":memory:");
    db.exec(SCHEMA);
    db.prepare(`INSERT INTO DATA_TeminDosyasi (id, konu) VALUES (1, 'Dosya 1'), (2, 'Dosya 2')`).run();
    db.prepare(`INSERT INTO TANIM_OlcuBirimi (ad, aktif_mi) VALUES ('Adet', 1), ('Kg', 1)`).run();

    const container = createDirectProcurementContainer(createExecutor(db));
    expect(container.has(TOKENS.DossierItemRepository)).toBe(true);
    expect(container.has(TOKENS.DossierItemService)).toBe(true);
    expect(container.resolve<DossierItemService>(TOKENS.DossierItemService)).toBeDefined();

    handlers = new Map();
    const ipcMain: IpcMainLike = {
      handle(channel, listener) {
        handlers.set(channel, listener);
      },
    };
    const ipcRenderer: IpcRendererLike = {
      async invoke(channel, ...args) {
        const listener = handlers.get(channel);
        if (!listener) throw new Error(`Handler not registered: ${channel}`);
        return listener({}, ...args);
      },
    };

    registerAllProcurementIpcHandlers(ipcMain, {
      service: container.service,
      facade: container.resolve<DirectProcurementFacade>(TOKENS.DirectProcurementFacade),
    });

    client = createProcurementIpcClient(ipcRenderer);
  });

  it("tüm procurement:items:* kanallarını Main IPC üzerine kaydeder", () => {
    expect(handlers.has(IPC_PROCUREMENT_CHANNELS.FETCH_DOSSIER_ITEM_BUNDLE)).toBe(true);
    expect(handlers.has(IPC_PROCUREMENT_CHANNELS.INSERT_DOSSIER_ITEM)).toBe(true);
    expect(handlers.has(IPC_PROCUREMENT_CHANNELS.UPDATE_DOSSIER_ITEM)).toBe(true);
    expect(handlers.has(IPC_PROCUREMENT_CHANNELS.DELETE_DOSSIER_ITEM)).toBe(true);
    expect(handlers.has(IPC_PROCUREMENT_CHANNELS.REORDER_DOSSIER_ITEMS)).toBe(true);
    expect(handlers.has(IPC_PROCUREMENT_CHANNELS.BATCH_INSERT_DOSSIER_ITEMS)).toBe(true);
    expect(handlers.has(IPC_PROCUREMENT_CHANNELS.DUPLICATE_DOSSIER_ITEMS)).toBe(true);
    expect(handlers.has(IPC_PROCUREMENT_CHANNELS.SYNC_DOSSIER_ITEMS_TO_LIBRARY)).toBe(true);
  });

  it("ekleme, güncelleme, sıralama, kopyalama, silme (teklif cascade) ve kütüphane senkronizasyonunu uçtan uca yürütür", async () => {
    const ins1 = await client.insertDossierItem({
      dosyaId: 1,
      kalemAdi: "A4 Fotokopi Kağıdı",
      tipi: "Mal",
      birim: "Adet",
      miktar: 50,
      kdvOrani: 20,
      autoAddToLibrary: true,
    });
    expect(ins1).toEqual({ success: true, data: true });

    const ins2 = await client.insertDossierItem({
      dosyaId: 1,
      kalemAdi: "Siyah Toner",
      tipi: "Mal",
      birim: "Adet",
      miktar: 5,
      kdvOrani: 20,
      autoAddToLibrary: false,
    });
    expect(ins2).toEqual({ success: true, data: true });

    // Bundle oku
    const bundleRes = await client.fetchDossierItemBundle(1);
    expect(bundleRes.success).toBe(true);
    if (!bundleRes.success) return;
    expect(bundleRes.data.items).toHaveLength(2);
    expect(bundleRes.data.units.map((u) => u.ad)).toEqual(["Adet", "Kg"]);
    expect(bundleRes.data.libraryItems).toHaveLength(1);

    const [item1, item2] = bundleRes.data.items;

    // Güncelle + dosya izolasyonu doğrula (yanlış dosyaId ile güncelleme 0 satır dönmeli)
    const wrongDosyaUpd = await client.updateDossierItem(2, item1.id, { miktar: 999 });
    expect(wrongDosyaUpd).toEqual({ success: true, data: false });

    const updRes = await client.updateDossierItem(1, item1.id, {
      kalem_adi: "A4 Kağıt 80gr",
      miktar: 75,
    });
    expect(updRes).toEqual({ success: true, data: true });

    // Sırala (item2 önce, item1 sonra)
    const reorderRes = await client.reorderDossierItems(1, [item2.id, item1.id]);
    expect(reorderRes).toEqual({ success: true, data: true });

    const afterReorder = await client.fetchDossierItemBundle(1);
    expect(afterReorder.success).toBe(true);
    if (afterReorder.success) {
      expect(afterReorder.data.items.map((i) => i.id)).toEqual([item2.id, item1.id]);
      expect(afterReorder.data.items.map((i) => i.sira_no)).toEqual([1, 2]);
      expect(afterReorder.data.items[1].kalem_adi).toBe("A4 Kağıt 80gr");
      expect(afterReorder.data.items[1].miktar).toBe(75);
    }

    // Teklif ekle ve silme işleminin teklifi de temizlediğini doğrula
    db.prepare(
      `INSERT INTO DATA_TeminKalemTeklif (temin_dosya_id, temin_kalem_id, temin_firma_id, birim_fiyat)
       VALUES (1, ?, 10, 125.5)`,
    ).run(item2.id);

    const delRes = await client.deleteDossierItem(1, item2.id);
    expect(delRes).toEqual({ success: true, data: true });

    const remainingQuotes = db
      .prepare(`SELECT COUNT(*) AS cnt FROM DATA_TeminKalemTeklif WHERE temin_kalem_id = ?`)
      .get(item2.id) as { cnt: number };
    expect(remainingQuotes.cnt).toBe(0);

    // Kopyalama
    const dupRes = await client.duplicateDossierItems(1, [
      { ...item1, kalem_adi: "A4 Kağıt 80gr", miktar: 75, kdv_orani: 20 },
    ]);
    expect(dupRes).toEqual({ success: true, data: true });

    // Kütüphane senkronizasyonu
    const syncRes = await client.syncAllDossierItemsToLibrary();
    expect(syncRes.success).toBe(true);
    if (syncRes.success) {
      expect(syncRes.data).toBeGreaterThanOrEqual(2);
    }
  });

  it("geçersiz dosyaId veya boş kalem adı gibi validasyon hatalarını standart IPC hata sözleşmesiyle döner", async () => {
    const badBundle = await client.fetchDossierItemBundle(0);
    expect(badBundle.success).toBe(false);
    if (!badBundle.success) {
      expect(badBundle.error.code).toBe("VALIDATION_ERROR");
    }

    const badInsert = await client.insertDossierItem({
      dosyaId: 1,
      kalemAdi: "   ",
      tipi: "Mal",
      birim: "Adet",
      miktar: 1,
      kdvOrani: 20,
      autoAddToLibrary: false,
    });
    expect(badInsert.success).toBe(false);
    if (!badInsert.success) {
      expect(badInsert.error.code).toBe("VALIDATION_ERROR");
    }
  });
});
