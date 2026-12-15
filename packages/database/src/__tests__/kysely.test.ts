import { describe, expect, it, afterEach } from "vitest";
import BetterSqlite3 from "better-sqlite3";
import { createKyselyClient, withKyselyTransaction } from "../kysely/client";

function openInMemorySqlite(): BetterSqlite3.Database {
  try {
    return new BetterSqlite3(":memory:");
  } catch (err: any) {
    if (!String(err?.message || "").includes("NODE_MODULE_VERSION")) {
      throw err;
    }
    // Fallback to Node 22 built-in node:sqlite when native addon is compiled for Electron ABI
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DatabaseSync } = require("node:sqlite");
    const syncDb = new DatabaseSync(":memory:");
    let isOpen = true;
    const adapter: any = {
      get open() {
        return isOpen;
      },
      exec(sql: string) {
        syncDb.exec(sql);
        return adapter;
      },
      prepare(sql: string) {
        const stmt = syncDb.prepare(sql);
        const upper = sql.trimStart().toUpperCase();
        const isReader = upper.startsWith("SELECT") || upper.startsWith("PRAGMA") || upper.includes("RETURNING");
        const flat = (params: any[]) => (params.length === 1 && Array.isArray(params[0]) ? params[0] : params);
        return {
          reader: isReader,
          all(...params: any[]) {
            return stmt.all(...flat(params));
          },
          get(...params: any[]) {
            return stmt.get(...flat(params));
          },
          run(...params: any[]) {
            return stmt.run(...flat(params));
          },
        };
      },
      close() {
        if (isOpen) {
          isOpen = false;
          syncDb.close();
        }
        return adapter;
      },
    };
    return adapter as BetterSqlite3.Database;
  }
}

describe("Kysely SQLite Access Layer (#103)", () => {
  let rawDb: BetterSqlite3.Database | null = null;

  afterEach(() => {
    if (rawDb) {
      rawDb.close();
      rawDb = null;
    }
  });

  function setupTestDb() {
    rawDb = openInMemorySqlite();
    rawDb.exec(`
      CREATE TABLE TANIM_Firma (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        firma_kodu TEXT,
        unvan TEXT NOT NULL,
        vergi_no TEXT,
        vergi_dairesi TEXT,
        ilgili_adi TEXT,
        telefon TEXT,
        email TEXT,
        adres TEXT,
        iban TEXT,
        varsayilan_fatura_seri TEXT,
        aktif_mi INTEGER DEFAULT 1
      );
    `);
    return {
      rawDb,
      db: createKyselyClient(rawDb),
    };
  }

  it("connects via existing better-sqlite3 instance and performs typed CRUD", async () => {
    const { db, rawDb: sqlite } = setupTestDb();

    const inserted = await db
      .insertInto("TANIM_Firma")
      .values({
        firma_kodu: "FRM-001",
        unvan: "Anadolu Yazılım A.Ş.",
        vergi_no: "1234567890",
        aktif_mi: 1,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    expect(inserted.id).toBeGreaterThan(0);
    expect(inserted.unvan).toBe("Anadolu Yazılım A.Ş.");

    const fetched = await db
      .selectFrom("TANIM_Firma")
      .select(["id", "unvan", "vergi_no"])
      .where("vergi_no", "=", "1234567890")
      .executeTakeFirst();

    expect(fetched?.unvan).toBe("Anadolu Yazılım A.Ş.");

    await db
      .updateTable("TANIM_Firma")
      .set({ telefon: "0312 000 00 00" })
      .where("id", "=", inserted.id)
      .execute();

    const rawRow = sqlite
      .prepare("SELECT telefon FROM TANIM_Firma WHERE id = ?")
      .get(inserted.id) as { telefon: string };
    expect(rawRow.telefon).toBe("0312 000 00 00");

    await db.deleteFrom("TANIM_Firma").where("id", "=", inserted.id).execute();
    const afterDelete = await db
      .selectFrom("TANIM_Firma")
      .select("id")
      .where("id", "=", inserted.id)
      .executeTakeFirst();
    expect(afterDelete).toBeUndefined();

    // destroy() with default closeOnDestroy=false leaves caller's rawDb open
    await db.destroy();
    expect(sqlite.open).toBe(true);
  });

  it("commits and rolls back transactions atomically", async () => {
    const { db } = setupTestDb();

    await withKyselyTransaction(db, async (trx) => {
      await trx
        .insertInto("TANIM_Firma")
        .values({ unvan: "Başarılı Firma", vergi_no: "1111111111", aktif_mi: 1 })
        .execute();
    });

    await expect(
      withKyselyTransaction(db, async (trx) => {
        await trx
          .insertInto("TANIM_Firma")
          .values({ unvan: "Geri Alınacak Firma", vergi_no: "2222222222", aktif_mi: 1 })
          .execute();
        throw new Error("Simulated rollback");
      }),
    ).rejects.toThrow("Simulated rollback");

    const rows = await db.selectFrom("TANIM_Firma").select(["unvan"]).execute();
    expect(rows.map((r) => r.unvan)).toEqual(["Başarılı Firma"]);
  });
});
