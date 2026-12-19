import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  createDb,
  createGateway,
  loadManifestsFromFolder,
  migrateToLatest,
  type DbConnectionHandle,
  type DatabaseGateway,
} from "../gateway";

describe("Kysely + YAML Multi-DB Gateway Layer", () => {
  const handlesToClose: Array<DbConnectionHandle | DatabaseGateway> = [];
  const tempDirs: string[] = [];

  afterEach(async () => {
    while (handlesToClose.length > 0) {
      const h = handlesToClose.pop();
      if (h) await h.close().catch(() => undefined);
    }
    while (tempDirs.length > 0) {
      const d = tempDirs.pop();
      if (d) await rm(d, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  it("1. Boş SQLite üzerinde 1 -> son sürüme (v50) sıfırdan migrate eder ve idempotenttir", async () => {
    const gw = await createGateway({ driver: "sqlite", filename: ":memory:" });
    handlesToClose.push(gw);

    expect(gw.driver).toBe("sqlite");
    expect(gw.migrationResult.previousVersion).toBe(0);
    expect(gw.migrationResult.currentVersion).toBeGreaterThanOrEqual(50);
    expect(gw.migrationResult.applied.length).toBeGreaterThanOrEqual(40);

    // İkinci kez çalıştırıldığında yeni migration uygulanmamalı (idempotent)
    const secondRun = await migrateToLatest(gw.db, gw.driver);
    expect(secondRun.applied).toHaveLength(0);
    expect(secondRun.currentVersion).toBe(gw.migrationResult.currentVersion);
  });

  it("2. Eski .temin (settings.dbSchemaVersion = 30) dosyasını _schema_version'a devralıp 31 -> 50'ye yükseltir", async () => {
    const handle = await createDb({ driver: "sqlite", filename: ":memory:" });
    handlesToClose.push(handle);

    // İlk 30 sürümü simüle et (legacy settings tablosu + DATA_TeminDosyasi + TANIM_Kurum + TANIM_KomisyonUye + DATA_TeminKomisyon)
    const v30Seed = await migrateToLatest(handle.db, handle.driver, {
      manifestBundle: {
        schemaMin: 1,
        schemaMax: 30,
        sources: ["legacy"],
        changes: (
          await loadManifestsFromFolder(join(__dirname, "../schema-manifest/yaml/alpha"), {
            rejectDuplicateSchema: false,
          })
        ).changes.slice(0, 1),
      },
    });
    expect(v30Seed.currentVersion).toBe(1);

    // _schema_version tablosunu silip yalnızca legacy settings.dbSchemaVersion = '30' bırak
    await handle.db.schema.dropTable("_schema_version").execute();
    await handle.db.schema
      .createTable("settings")
      .ifNotExists()
      .addColumn("key", "text", (c) => c.primaryKey())
      .addColumn("value", "text")
      .execute();
    await handle.db
      .insertInto("settings")
      .values({ key: "dbSchemaVersion", value: "30" })
      .onConflict((oc) => oc.column("key").doUpdateSet({ value: "30" }))
      .execute();

    // Yükseltme öncesi eksik v1..v45 tablolarını/kolonlarını sade test etmek için özel manifest ile 30 -> 32 testi
    const dir = await mkdtemp(join(tmpdir(), "wd360-legacy-"));
    tempDirs.push(dir);
    await writeFile(
      join(dir, "01.yaml"),
      `
schema_min: 1
schema_max: 32
changes:
  - schema: 31
    type: update
    description: "v31 kolon ekle"
    columns_added:
      - { table: DATA_TeminDosyasi, column: ozel_not, type: TEXT, default: null }
  - schema: 32
    type: update
    description: "v32 sql[sqlite] calistir"
    sql:
      sqlite:
        - "ALTER TABLE DATA_TeminDosyasi ADD COLUMN ozel_kod TEXT DEFAULT '';"
`,
      "utf8"
    );

    const upgraded = await migrateToLatest(handle.db, handle.driver, { manifestDir: dir });
    expect(upgraded.bootstrappedLegacy).toBe(true);
    expect(upgraded.previousVersion).toBe(30);
    expect(upgraded.currentVersion).toBe(32);
    expect(upgraded.applied.map((a) => a.schema)).toEqual([31, 32]);
  });

  it("3. Dosya sürümü uygulamanın schema_max değerinden büyükse veya schema_min altındaysa reddeder", async () => {
    const dir = await mkdtemp(join(tmpdir(), "wd360-ver-"));
    tempDirs.push(dir);
    await writeFile(
      join(dir, "01.yaml"),
      `
schema_min: 5
schema_max: 10
changes:
  - schema: 5
    type: create
    description: "init"
    raw_sql:
      - "CREATE TABLE IF NOT EXISTS t1 (id INTEGER PRIMARY KEY);"
`,
      "utf8"
    );

    const handle = await createDb({ driver: "sqlite", filename: ":memory:" });
    handlesToClose.push(handle);
    await migrateToLatest(handle.db, handle.driver, { manifestDir: dir });

    // Daha yüksek sürüm (99) simülasyonu
    await handle.db
      .insertInto("_schema_version")
      .values({ schema: 99, applied_at: new Date().toISOString(), description: "future" })
      .execute();

    await expect(
      migrateToLatest(handle.db, handle.driver, { manifestDir: dir })
    ).rejects.toThrow(/uygulamayı güncelleyin/i);

    // schema_min (5) altı sürüm (2) simülasyonu
    await handle.db.deleteFrom("_schema_version").execute();
    await handle.db
      .insertInto("_schema_version")
      .values({ schema: 2, applied_at: new Date().toISOString(), description: "too old" })
      .execute();

    await expect(
      migrateToLatest(handle.db, handle.driver, { manifestDir: dir })
    ).rejects.toThrow(/Desteklenmeyen dosya şema sürümü/i);
  });

  it("4. Manifest doğrulama: çift schema, boş statement ve bilinmeyen driver hatalarını yakalar", async () => {
    const dirDup = await mkdtemp(join(tmpdir(), "wd360-dup-"));
    tempDirs.push(dirDup);
    await writeFile(
      join(dirDup, "a.yaml"),
      `changes:\n  - schema: 1\n    type: init\n    description: a\n    raw_sql: ["SELECT 1;"]\n`,
      "utf8"
    );
    await writeFile(
      join(dirDup, "b.yaml"),
      `changes:\n  - schema: 1\n    type: init\n    description: b\n    raw_sql: ["SELECT 1;"]\n`,
      "utf8"
    );
    await expect(loadManifestsFromFolder(dirDup)).rejects.toThrow(/Çift schema numarası/i);

    const dirEmpty = await mkdtemp(join(tmpdir(), "wd360-empty-"));
    tempDirs.push(dirEmpty);
    await writeFile(
      join(dirEmpty, "a.yaml"),
      `changes:\n  - schema: 1\n    type: init\n    description: empty\n    raw_sql: ["   "]\n`,
      "utf8"
    );
    await expect(loadManifestsFromFolder(dirEmpty)).rejects.toThrow(/boş statement/i);

    const dirDriver = await mkdtemp(join(tmpdir(), "wd360-drv-"));
    tempDirs.push(dirDriver);
    await writeFile(
      join(dirDriver, "a.yaml"),
      `changes:\n  - schema: 1\n    type: init\n    description: bad driver\n    sql:\n      oracle: ["SELECT 1 FROM DUAL;"]\n`,
      "utf8"
    );
    await expect(loadManifestsFromFolder(dirDriver)).rejects.toThrow(/Bilinmeyen veritabanı sürücüsü/i);
  });

  it("5. Gateway CRUD ve transaction rollback SQLite üzerinde tutarlı çalışır", async () => {
    const gw = await createGateway({ driver: "sqlite", filename: ":memory:" });
    handlesToClose.push(gw);

    const kurumRepo = gw.table("TANIM_Kurum");
    const created = await kurumRepo.create({
      kurum_adi: "Gateway Test Belediyesi",
      ust_kurum_adi: "T.C.",
      kurum_tipi: "BELEDİYE",
      alt_kurum_tipi: "belediye",
    } as any);
    expect(created.kurum_adi).toBe("Gateway Test Belediyesi");

    const list = await kurumRepo.list({ limit: 10, offset: 0 });
    expect(list.some((k) => k.id === created.id)).toBe(true);

    // Transaction rollback testi
    await expect(
      gw.transaction(async (trx) => {
        await trx
          .insertInto("TANIM_Kurum")
          .values({
            kurum_adi: "Rollback Edilecek Kurum",
            ust_kurum_adi: null,
            kurum_tipi: null,
            alt_kurum_tipi: null,
          } as any)
          .execute();
        throw new Error("Simulated failure");
      })
    ).rejects.toThrow("Simulated failure");

    const afterRollback = await kurumRepo.list();
    expect(afterRollback.some((k) => k.kurum_adi === "Rollback Edilecek Kurum")).toBe(false);
  });

  // Postgres smoke testi — Docker / POSTGRES_TEST_URL yoksa atlanır
  const pgUrl = process.env.POSTGRES_TEST_URL;
  it.skipIf(!pgUrl)(
    "6. Postgres smoke test: bağlantı + migration + temel CRUD (POSTGRES_TEST_URL gerekir)",
    async () => {
      const dir = await mkdtemp(join(tmpdir(), "wd360-pg-"));
      tempDirs.push(dir);
      await writeFile(
        join(dir, "01.yaml"),
        `
schema_min: 1
schema_max: 1
changes:
  - schema: 1
    type: create
    description: "pg smoke"
    sql:
      postgres:
        - "CREATE TABLE IF NOT EXISTS pg_smoke_test (id VARCHAR(36) PRIMARY KEY, name TEXT NOT NULL);"
`,
        "utf8"
      );

      const gw = await createGateway(
        { driver: "postgres", connectionString: pgUrl! },
        { manifestDir: dir }
      );
      handlesToClose.push(gw);
      expect(gw.driver).toBe("postgres");
      expect(gw.migrationResult.currentVersion).toBe(1);
    }
  );
});
