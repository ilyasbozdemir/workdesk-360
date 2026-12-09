import type { Kysely, Transaction } from "kysely";
import { createDb, type DbConfig } from "./connection";
import type { DbDriver } from "./dialect";
import {
  type MigrateOptions,
  migrateToLatest,
  type MigrateToLatestResult,
} from "./migrate";
import type {
  GatewayDatabase,
  InsertRow,
  SelectRow,
  TableName,
  UpdateRow,
} from "./types";

/**
 * Çoklu DB uyumluluğu notu:
 * Mevcut v1–v50 tablolarında (TANIM_Kurum, DATA_TeminDosyasi, faturalar vb.) birincil anahtarlar
 * `INTEGER PRIMARY KEY AUTOINCREMENT` kullanmaktadır. Yeni tablo tasarımlarında uygulama tarafında
 * `crypto.randomUUID()` ile ID üretilmesi önerilir; mevcut tablolar için insert sonrası `select`
 * yöntemi kullanılmıştır (`RETURNING` bağımlılığı yoktur).
 */
export const AUTOINCREMENT_LEGACY_TABLES = [
  "TANIM_Kurum",
  "TANIM_Birim",
  "TANIM_Personel",
  "TANIM_Firma",
  "DATA_TeminDosyasi",
  "DATA_TeminKalem",
  "DATA_TeminFirma",
  "faturalar",
] as const;

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface KyselyTableRepository<T extends TableName> {
  list: (pagination?: PaginationParams) => Promise<SelectRow<T>[]>;
  getById: (id: number | string) => Promise<SelectRow<T> | undefined>;
  create: (input: InsertRow<T>) => Promise<SelectRow<T>>;
  updateById: (
    id: number | string,
    patch: UpdateRow<T>,
  ) => Promise<SelectRow<T> | undefined>;
  deleteById: (id: number | string) => Promise<void>;
}

export interface DatabaseGateway {
  db: Kysely<GatewayDatabase>;
  driver: DbDriver;
  migrationResult: MigrateToLatestResult;
  transaction: <T>(
    fn: (trx: Transaction<GatewayDatabase>) => Promise<T>,
  ) => Promise<T>;
  close: () => Promise<void>;
  /**
   * Mevcut `@worksuite-360/core` `IRepository` sözleşmesiyle uyumlu generic Kysely tablo adaptörü.
   * Yeni ve mevcut repository'ler bu adaptörü veya doğrudan `gateway.db` istemcisini kullanır.
   */
  table: <T extends TableName>(
    tableName: T,
    defaultOrder?: "asc" | "desc",
  ) => KyselyTableRepository<T>;
}

/**
 * Dialect'ten bağımsız generic Kysely repository adaptörü:
 * - `RETURNING` kullanmaz (insert sonrası `select` ile okur)
 * - Sayfalamada MSSQL uyumu için `orderBy` zorunlu uygular
 */
export function createKyselyRepository<T extends TableName>(
  db: Kysely<GatewayDatabase>,
  tableName: T,
  defaultOrder: "asc" | "desc" = "asc",
): KyselyTableRepository<T> {
  return {
    async list(pagination?: PaginationParams): Promise<SelectRow<T>[]> {
      let q = db
        .selectFrom(tableName as any)
        .selectAll()
        .orderBy("id" as any, defaultOrder);
      if (pagination?.limit !== undefined) q = q.limit(pagination.limit);
      if (pagination?.offset !== undefined) q = q.offset(pagination.offset);
      return (await q.execute()) as SelectRow<T>[];
    },
    async getById(id: number | string): Promise<SelectRow<T> | undefined> {
      return (await db
        .selectFrom(tableName as any)
        .selectAll()
        .where("id" as any, "=", id)
        .executeTakeFirst()) as SelectRow<T> | undefined;
    },
    async create(input: InsertRow<T>): Promise<SelectRow<T>> {
      await db.insertInto(tableName as any).values(input as any).execute();
      return (await db
        .selectFrom(tableName as any)
        .selectAll()
        .orderBy("id" as any, "desc")
        .limit(1)
        .executeTakeFirstOrThrow()) as SelectRow<T>;
    },
    async updateById(
      id: number | string,
      patch: UpdateRow<T>,
    ): Promise<SelectRow<T> | undefined> {
      await db
        .updateTable(tableName as any)
        .set(patch as any)
        .where("id" as any, "=", id)
        .execute();
      return this.getById(id);
    },
    async deleteById(id: number | string): Promise<void> {
      await db
        .deleteFrom(tableName as any)
        .where("id" as any, "=", id)
        .execute();
    },
  };
}

/**
 * Tek giriş noktası: bağlantıyı açar, şemayı son sürüme taşır ve dialect bağımsız gateway'i döner.
 */
export async function createGateway(
  cfg: DbConfig,
  migrateOptions: MigrateOptions = {},
): Promise<DatabaseGateway> {
  const handle = await createDb(cfg);
  try {
    const migrationResult = await migrateToLatest(
      handle.db,
      handle.driver,
      migrateOptions,
    );
    return {
      db: handle.db,
      driver: handle.driver,
      migrationResult,
      transaction: <T>(fn: (trx: Transaction<GatewayDatabase>) => Promise<T>) =>
        handle.db.transaction().execute(fn),
      close: handle.close,
      table: <T extends TableName>(
        tableName: T,
        defaultOrder: "asc" | "desc" = "asc",
      ) => createKyselyRepository(handle.db, tableName, defaultOrder),
    };
  } catch (err) {
    await handle.close().catch(() => undefined);
    throw err;
  }
}
