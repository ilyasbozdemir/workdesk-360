import type Database from "better-sqlite3";
import { Kysely, SqliteDialect, type Transaction } from "kysely";
import type { KyselyDatabase } from "./schema";

export interface CreateKyselyOptions {
  /**
   * When false (default), calling `kysely.destroy()` will NOT close the underlying
   * `better-sqlite3` instance owned by Electron main process.
   */
  closeOnDestroy?: boolean;
}

/**
 * Wraps an existing `better-sqlite3` Database instance in a typed Kysely client.
 * Preserves existing WAL/PRAGMA settings and single-connection lifecycle.
 */
export function createKyselyClient(
  sqliteDb: Database.Database,
  options?: CreateKyselyOptions,
): Kysely<KyselyDatabase> {
  const closeOnDestroy = options?.closeOnDestroy ?? false;

  const databaseProxy = closeOnDestroy
    ? sqliteDb
    : (new Proxy(sqliteDb, {
        get(target, prop, receiver) {
          if (prop === "close") {
            return () => target;
          }
          const value = Reflect.get(target, prop, receiver);
          return typeof value === "function" ? value.bind(target) : value;
        },
      }) as Database.Database);

  return new Kysely<KyselyDatabase>({
    dialect: new SqliteDialect({
      database: databaseProxy,
    }),
  });
}

/**
 * Runs an operation inside a typed Kysely SQLite transaction.
 */
export async function withKyselyTransaction<T>(
  db: Kysely<KyselyDatabase>,
  callback: (trx: Transaction<KyselyDatabase>) => Promise<T>,
): Promise<T> {
  return db.transaction().execute(callback);
}
